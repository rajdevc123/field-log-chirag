'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  RESIDUE_INK,
  RESIDUE_MAX_POINTS,
  RESIDUE_MAX_STROKES,
  RESIDUE_RES,
  type ResidueMark,
  type ResidueStroke,
} from '@/lib/residue';

/**
 * Residue — the home page remembers.
 *
 * Every visitor can leave one small drawing (limited ink) for the next.
 * Marks pile up as sediment: each new one pushes the older ones a step
 * further into the dither until they wear away. Text on the page acts
 * like rock: ink doesn't settle on it.
 */

interface ResiduePadProps {
  /** CSS selector for text the marks should not cover. */
  obstacles?: string;
  /** id of the element the controls are rendered into. */
  barSlotId: string;
}

type Status = 'ready' | 'sending' | 'left' | 'slow' | 'error';

const INK = [37, 37, 38];
const TERRA = [178, 74, 44];
const GREY = [150, 148, 142]; // the living culture, kept apart from people's ink
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const AGE_STEP = 0.86; // how much one new mark fades every older one
const MIN_STEP = 3; // grid units between recorded points

function hash2(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smoothstep(x - xi), yf = smoothstep(y - yi), zf = smoothstep(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash2(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf
  );
}

function seedOf(id: string) {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}

function ago(t: number) {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return m === 1 ? 'a minute ago' : `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function ResiduePad({ obstacles, barSlotId }: ResiduePadProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const marksRef = useRef<ResidueMark[]>([]);
  const strokesRef = useRef<ResidueStroke[]>([]);
  const inkUsedRef = useRef(0);
  const drawingRef = useRef(false);
  const renderRef = useRef<() => void>(() => {});
  const measureRef = useRef<() => void>(() => {});
  const hoverRef = useRef<(x: number, y: number) => void>(() => {});
  const canDrawRef = useRef(false);

  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [inkLeft, setInkLeft] = useState(1);
  const [status, setStatus] = useState<Status>('ready');
  const [shared, setShared] = useState(true);
  const [lastT, setLastT] = useState<number | null>(null);

  const canDraw = status !== 'sending' && drawMode;
  canDrawRef.current = canDraw;

  useEffect(() => {
    setSlot(document.getElementById(barSlotId));
    const mq = window.matchMedia('(max-width: 899px), (pointer: coarse)');
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [barSlotId]);

  // Tell the home page's swipe-to-Projects gesture to stand down while drawing.
  useEffect(() => {
    const el = document.documentElement;
    if (drawMode) el.dataset.residueDrawing = '1';
    else delete el.dataset.residueDrawing;
    return () => {
      delete el.dataset.residueDrawing;
    };
  }, [drawMode]);

  // --- canvas: grid, obstacles, culture, rendering ------------------------
  useEffect(() => {
    const host = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!host || !canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, CELL = 5, GW = 0, GH = 0, N = 0;
    let O = new Uint8Array(0); // obstacles (text)
    let base = new Uint8Array(0); // settled sediment: 0 empty, 1 ink
    let frame = new Uint8Array(0); // per-frame colour: 0 empty, 1 ink, 2 terracotta
    let img: ImageData | null = null;
    const cellCache = new Map<string, Brush>();
    let reveal = reduced ? 1 : 0;
    let baseDirty = true;
    let strokeCells: Brush | null = null;
    let strokeKey = '';
    let raf = 0;
    let running = true;

    type Brush = { cells: Int32Array; w: Float32Array };
    let lichen = new Uint8Array(0); // the slow grey growth at the page edges

    const toCell = (v: number, size: number) => (v / RESIDUE_RES) * (size / CELL);

    // A round, culture-thick brush with a dithered rim.
    const BRUSH_R = 2.3;
    const stampInto = (acc: Map<number, number>, cx: number, cy: number, r: number) => {
      const R = r + 1;
      const x0 = Math.floor(cx - R), x1 = Math.ceil(cx + R);
      const y0 = Math.floor(cy - R), y1 = Math.ceil(cy + R);
      for (let y = y0; y <= y1; y++) {
        if (y < 0 || y >= GH) continue;
        for (let x = x0; x <= x1; x++) {
          if (x < 0 || x >= GW) continue;
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > R) continue;
          const w = d <= r ? 1 : 0.45 * (1 - (d - r));
          const i = y * GW + x;
          const prev = acc.get(i) ?? 0;
          if (w > prev) acc.set(i, w);
        }
      }
    };

    const rasterize = (strokes: ResidueStroke[], seed: number): Brush => {
      const acc = new Map<number, number>();
      let n = 0;
      const stamp = (cx: number, cy: number) => {
        // Slight swelling along the stroke, like a living vein.
        const wob = 0.85 + 0.3 * hash2((n++ / 6) | 0, seed, 3);
        stampInto(acc, cx, cy, BRUSH_R * wob);
      };
      for (const s of strokes) {
        let px = toCell(s[0], W), py = toCell(s[1], H);
        stamp(px, py);
        for (let k = 2; k < s.length; k += 2) {
          const nx = toCell(s[k], W), ny = toCell(s[k + 1], H);
          const steps = Math.max(1, Math.ceil(Math.hypot(nx - px, ny - py) * 1.5));
          for (let j = 1; j <= steps; j++) {
            const t = j / steps;
            stamp(px + (nx - px) * t, py + (ny - py) * t);
          }
          px = nx;
          py = ny;
        }
      }
      const cells = new Int32Array(acc.size);
      const w = new Float32Array(acc.size);
      let j = 0;
      acc.forEach((v, k) => {
        cells[j] = k;
        w[j++] = v;
      });
      return { cells, w };
    };

    const cellsOf = (m: ResidueMark) => {
      let c = cellCache.get(m.id);
      if (!c) {
        c = rasterize(m.s, seedOf(m.id));
        cellCache.set(m.id, c);
      }
      return c;
    };

    const buildObstacles = () => {
      O = new Uint8Array(N);
      if (!obstacles) return;
      const hr = host.getBoundingClientRect();
      const pad = 8;
      document.querySelectorAll(obstacles).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        const x0 = Math.max(0, Math.floor((r.left - hr.left - pad) / CELL));
        const x1 = Math.min(GW - 1, Math.ceil((r.right - hr.left + pad) / CELL));
        const y0 = Math.max(0, Math.floor((r.top - hr.top - pad) / CELL));
        const y1 = Math.min(GH - 1, Math.ceil((r.bottom - hr.top + pad) / CELL));
        for (let y = y0; y <= y1; y++) O.fill(1, y * GW + x0, y * GW + x1 + 1);
      });
    };

    const bayer = (i: number) => BAYER[(((i / GW) | 0) & 3) * 4 + ((i % GW) & 3)];

    // Sediment only changes when marks arrive, so it's drawn once into `base`.
    const renderBase = () => {
      base.fill(0);
      const marks = marksRef.current;
      let budget = Infinity;
      if (reveal < 1) {
        let total = 0;
        for (const m of marks) total += cellsOf(m).cells.length;
        budget = Math.floor(total * reveal);
      }
      // Oldest first, so the reveal plays the sediment back in the order it was laid down.
      for (let k = marks.length - 1; k >= 0 && budget > 0; k--) {
        const density = Math.pow(AGE_STEP, k);
        if (density < 0.08) continue;
        const { cells, w } = cellsOf(marks[k]);
        const n = Math.min(cells.length, budget);
        budget -= n;
        for (let j = 0; j < n; j++) {
          const i = cells[j];
          if (!O[i] && bayer(i) < density * w[j]) base[i] = 1;
        }
      }
      baseDirty = false;
    };

    // --- edge lichen: slow grey growth that creeps in from the margins ----
    const hover = { x: -1e4, y: -1e4 };
    const seed = (Math.random() * 1000) | 0;
    const BAND = 46; // cells from an edge where lichen may grow

    const computeLichen = (t: number) => {
      lichen.fill(0);
      const z = t * 0.0025;
      const visit = (x: number, y: number) => {
        const i = y * GW + x;
        if (O[i]) return;
        // Distance to the nearest edge; the right edge reaches a little further in.
        const e = Math.min(x * 1.3, y, (GW - 1 - x) * 0.8, GH - 1 - y);
        if (e > BAND) return;
        // Each stretch of edge advances and recedes on its own slow rhythm.
        const reach = 8 + 30 * noise3(x / 70, y / 70, seed + z * 0.6);
        const body = noise3(x / 16, y / 16, seed + 17) * 0.65 + noise3(x / 6, y / 6, seed + 40 + z) * 0.45;
        let v = body - e / reach;
        // It shies away from the pen.
        const dx = x - hover.x, dy = y - hover.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 196) v -= (1 - d2 / 196) * 0.6;
        if (v > 0.42 && bayer(i) < Math.min(1, (v - 0.42) * 4.5)) lichen[i] = 1;
      };
      for (let y = 0; y < GH; y++) {
        if (Math.min(y, GH - 1 - y) <= BAND) {
          for (let x = 0; x < GW; x++) visit(x, y);
        } else {
          for (let x = 0; x <= BAND && x < GW; x++) visit(x, y);
          for (let x = Math.max(BAND + 1, GW - 1 - Math.ceil(BAND / 0.8)); x < GW; x++) visit(x, y);
        }
      }
    };

    const init = () => {
      W = host.clientWidth;
      H = host.clientHeight;
      if (!W || !H) return;
      CELL = W < 900 ? 4 : 5;
      GW = Math.ceil(W / CELL);
      GH = Math.ceil(H / CELL);
      N = GW * GH;
      canvas.width = GW;
      canvas.height = GH;
      canvas.style.width = `${GW * CELL}px`;
      canvas.style.height = `${GH * CELL}px`;
      img = ctx.createImageData(GW, GH);
      base = new Uint8Array(N);
      frame = new Uint8Array(N);
      cellCache.clear();
      strokeKey = '';
      lichen = new Uint8Array(N);
      buildObstacles();
      baseDirty = true;
      computeLichen(t);
    };

    let t = 0;
    const draw = () => {
      if (!img) return;
      if (baseDirty) renderBase();
      frame.set(base);

      // Lichen changes slowly, so it is regrown every few frames, under the drawings.
      if (!reduced && running && t % 4 === 0) computeLichen(t);
      for (let i = 0; i < N; i++) if (lichen[i] && frame[i] === 0) frame[i] = 3;

      // The visitor's own stroke: ink body, terracotta at the moving tip.
      const strokes = strokesRef.current;
      const key = strokes.length ? `${strokes.length}:${strokes[strokes.length - 1].length}` : '';
      if (key !== strokeKey) {
        strokeCells = key ? rasterize(strokes, 1) : null;
        strokeKey = key;
      }
      if (strokeCells) {
        const { cells, w } = strokeCells;
        for (let j = 0; j < cells.length; j++) {
          const i = cells[j];
          if (!O[i] && bayer(i) < w[j]) frame[i] = 1;
        }
      }
      if (hover.x > -1000 && (drawingRef.current || canDrawRef.current)) {
        const tip = new Map<number, number>();
        stampInto(tip, hover.x, hover.y, BRUSH_R + (drawingRef.current ? 0.6 : 0));
        tip.forEach((v, i) => {
          if (bayer(i) < Math.max(v, 0.35)) frame[i] = 2;
        });
      }

      const d = img.data;
      for (let i = 0, o = 0; i < N; i++, o += 4) {
        const c = frame[i];
        if (c === 0) {
          d[o + 3] = 0;
          continue;
        }
        const col = c === 2 ? TERRA : c === 3 ? GREY : INK;
        d[o] = col[0];
        d[o + 1] = col[1];
        d[o + 2] = col[2];
        d[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    };

    const loop = () => {
      if (running) {
        t++;
        draw();
      }
      raf = requestAnimationFrame(loop);
    };

    renderRef.current = () => {
      baseDirty = true;
      if (reduced) draw();
    };
    measureRef.current = () => {
      buildObstacles();
      baseDirty = true;
      if (reduced) draw();
    };
    hoverRef.current = (cx: number, cy: number) => {
      hover.x = cx / CELL;
      hover.y = cy / CELL;
      if (reduced) draw();
    };

    init();
    document.fonts?.ready
      .then(() => {
        buildObstacles();
        baseDirty = true;
      })
      .catch(() => {});

    if (reduced) {
      // One grown still of the culture, plus the sediment.
      computeLichen(0);
      draw();
    } else {
      raf = requestAnimationFrame(loop);
    }

    // Load the sediment, then play it back.
    let cancelled = false;
    fetch('/api/marks', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { marks?: ResidueMark[]; shared?: boolean }) => {
        if (cancelled) return;
        marksRef.current = Array.isArray(data.marks) ? data.marks : [];
        setShared(data.shared !== false);
        setLastT(marksRef.current[0]?.t ?? null);
        baseDirty = true;
        if (reduced) return draw();
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / 1800);
          reveal = 1 - Math.pow(1 - p, 3);
          baseDirty = true;
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      })
      .catch(() => {
        if (!cancelled) setShared(false);
      });

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (Math.abs(host.clientWidth - W) > 4 || Math.abs(host.clientHeight - H) > 4) {
          init();
          if (reduced) draw();
        } else measureRef.current();
      }, 150);
    });
    ro.observe(host);

    const io = new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting && !document.hidden;
    });
    io.observe(host);
    const onVis = () => {
      running = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [obstacles]);

  // The bar is part of the obstacles; re-measure when it changes shape.
  useEffect(() => {
    const id = setTimeout(() => measureRef.current(), 50);
    return () => clearTimeout(id);
  }, [hasInk, status, drawMode]);

  // --- drawing ------------------------------------------------------------
  const point = (e: React.PointerEvent) => {
    const r = rootRef.current!.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * RESIDUE_RES);
    const y = Math.round(((e.clientY - r.top) / r.height) * RESIDUE_RES);
    return [Math.max(0, Math.min(RESIDUE_RES, x)), Math.max(0, Math.min(RESIDUE_RES, y))];
  };

  const pointCount = () => strokesRef.current.reduce((n, s) => n + s.length / 2, 0);

  const onDown = (e: React.PointerEvent) => {
    if (!canDraw || e.button > 0) return;
    if (inkUsedRef.current >= RESIDUE_INK || strokesRef.current.length >= RESIDUE_MAX_STROKES) return;
    if (status !== 'ready') setStatus('ready');
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    hoverRef.current(e.clientX - r.left, e.clientY - r.top);
    drawingRef.current = true;
    strokesRef.current.push(point(e));
    setHasInk(true);
  };

  const onMove = (e: React.PointerEvent) => {
    const r = rootRef.current!.getBoundingClientRect();
    hoverRef.current(e.clientX - r.left, e.clientY - r.top);
    if (!drawingRef.current) return;
    const s = strokesRef.current[strokesRef.current.length - 1];
    let [x, y] = point(e);
    const lx = s[s.length - 2], ly = s[s.length - 1];
    let d = Math.hypot(x - lx, y - ly);
    if (d < MIN_STEP) return;
    const left = RESIDUE_INK - inkUsedRef.current;
    if (left <= 0 || pointCount() >= RESIDUE_MAX_POINTS) {
      drawingRef.current = false;
      return;
    }
    if (d > left) {
      const t = left / d;
      x = Math.round(lx + (x - lx) * t);
      y = Math.round(ly + (y - ly) * t);
      d = left;
    }
    s.push(x, y);
    inkUsedRef.current += d;
    setInkLeft(Math.max(0, 1 - inkUsedRef.current / RESIDUE_INK));
  };

  const onUp = (e: React.PointerEvent) => {
    drawingRef.current = false;
    // Fingers lift off the glass: don't leave a tip hanging there.
    if (e.pointerType !== 'mouse') hoverRef.current(-1e5, -1e5);
  };

  const onLeave = () => {
    if (!drawingRef.current) hoverRef.current(-1e5, -1e5);
  };

  const clear = useCallback(() => {
    strokesRef.current = [];
    inkUsedRef.current = 0;
    setHasInk(false);
    setInkLeft(1);
    renderRef.current();
  }, []);

  const leave = async () => {
    if (!strokesRef.current.length) return;
    setStatus('sending');
    try {
      const res = await fetch('/api/marks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ s: strokesRef.current }),
      });
      if (res.status === 429) return setStatus('slow');
      if (!res.ok) return setStatus('error');
      const { mark } = (await res.json()) as { mark: ResidueMark };
      marksRef.current = [mark, ...marksRef.current];
      renderRef.current();
      setLastT(mark.t);
      clear();
      setStatus('left');
      setDrawMode(false);
    } catch {
      setStatus('error');
    }
  };

  const cancel = () => {
    clear();
    setDrawMode(false);
    setStatus('ready');
  };

  // --- controls -------------------------------------------------------------
  const pickUp = () => {
    setStatus('ready');
    setDrawMode(true);
  };

  // Escape puts the pen down.
  useEffect(() => {
    if (!drawMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  let message: string;
  if (status === 'sending') message = 'Leaving it…';
  else if (status === 'slow') message = 'One drawing every couple of minutes. Try again soon.';
  else if (status === 'error') message = "Couldn't save your drawing. Try again.";
  else if (drawMode)
    message = inkLeft > 0
      ? 'Drag across the page to draw. When the ink runs out, leave it.'
      : 'Out of ink. Leave it, or cancel.';
  else if (status === 'left') message = 'Left. The next visitor will find it.';
  else
    message = lastT
      ? `A stranger drew here ${ago(lastT)}. Draw back.`
      : 'Nobody has drawn here yet. Be the first.';

  const bar = (
    <div className="Residue_bar" data-touch={isTouch ? 'true' : undefined}>
      <span className="Residue_message" aria-live="polite">
        {message}
      </span>
      {drawMode && (
        <span className="Residue_ink" aria-hidden="true">
          <span style={{ transform: `scaleX(${inkLeft})` }} />
        </span>
      )}
      <span className="Residue_actions">
        {!drawMode && status !== 'sending' && (
          <button type="button" onClick={pickUp}>
            Pick up the pen
          </button>
        )}
        {drawMode && hasInk && shared && (
          <button type="button" onClick={leave} disabled={status === 'sending'}>
            Leave it
          </button>
        )}
        {drawMode && (
          <button type="button" onClick={cancel} disabled={status === 'sending'}>
            Cancel
          </button>
        )}
      </span>
    </div>
  );

  return (
    <>
      <div
        ref={rootRef}
        className={`Residue_root${canDraw ? ' Residue_canDraw' : ''}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onLeave}
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="Residue_canvas" />
      </div>
      {slot && createPortal(bar, slot)}
    </>
  );
}

export default ResiduePad;
