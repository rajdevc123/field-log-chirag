'use client';

import React, { useEffect, useRef } from 'react';

/**
 * Culture — a living organism grown on the page.
 *
 * Two coupled simulations on one coarse grid:
 *  - Skin: Gray-Scott reaction–diffusion (Turing morphogenesis) — spots and labyrinths.
 *  - Veins: a Physarum (slime mould) agent swarm that forages between colonies and
 *    seeds new skin where it travels.
 *
 * It lives mostly on the right of its host and thins out organically to the left.
 * Text marked by `obstacles` acts like rock: growth flows around it.
 * Slow-moving "seasons" make patches die off and regrow, so it loops forever.
 * The cursor wounds it (terracotta, briefly) and it heals from the edges.
 */

interface CultureProps {
  /** CSS selector for text (anywhere on the page) the culture should grow around. */
  obstacles?: string;
  /** 0..1 — how far the culture leaks towards the left edge. */
  leftReach?: number;
  /** 0..1 — fraction of the height over which growth thins out organically at the bottom. */
  fadeBottom?: number;
  className?: string;
}

const INK = [37, 37, 38];
const TERRA = [178, 74, 44];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

// --- small deterministic value noise -------------------------------------
function hash3(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const fade = (t: number) => t * t * (3 - 2 * t);
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf
  );
}
function fbm(x: number, y: number, z: number) {
  return (
    noise3(x, y, z) * 0.55 +
    noise3(x * 2.1, y * 2.1, z + 7) * 0.3 +
    noise3(x * 4.3, y * 4.3, z + 13) * 0.15
  );
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function Culture({
  obstacles,
  leftReach = 0.4,
  fadeBottom = 0,
  className,
}: CultureProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const host = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!host || !canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seed = (Math.random() * 1000) | 0;

    // The grid extends PADC cells past every screen edge so the pattern never
    // lines up against a visible border.
    const PADC = 12;
    let W = 0, H = 0, CELL = 5, GW = 0, GH = 0, N = 0, VW = 0, VH = 0;
    let A = new Float32Array(0), B = new Float32Array(0);
    let A2 = new Float32Array(0), B2 = new Float32Array(0);
    let Bprev = new Float32Array(0);
    let K = new Float32Array(0); // per-cell kill rate
    let M = new Float32Array(0); // habitat 0..1
    let O = new Float32Array(0); // obstacle 0..1
    let T = new Float32Array(0), T2 = new Float32Array(0); // vein trail
    let Wd = new Float32Array(0); // wound
    let Life = new Float32Array(0); // recent life, for wound colour
    let agents = new Float32Array(0);
    let img: ImageData | null = null;
    let agentCount = 0;

    const F = 0.0545;

    const buildHabitat = () => {
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const u = (x - PADC) / VW;
          const n = fbm((x * CELL) / 260, (y * CELL) / 260, seed);
          // Mostly right, with a noisy organic shoreline that leaks left.
          const islands = fbm((x * CELL) / 120, (y * CELL) / 120, seed + 31);
          const h = u + leftReach - 0.6 + (n - 0.5) * 1.5 + (islands - 0.5) * 0.5;
          let m = smooth(0.05, 0.5, h);
          if (fadeBottom > 0) {
            const edge = 1 - fadeBottom * (0.55 + n * 0.9);
            m *= 1 - smooth(edge, Math.min(1, edge + fadeBottom * 0.6), (y - PADC) / VH);
          }
          M[y * GW + x] = m;
        }
      }
    };

    const buildObstacles = () => {
      O.fill(0);
      if (obstacles) {
        const hr = host.getBoundingClientRect();
        const pad = 14;
        document.querySelectorAll(obstacles).forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          const x0 = Math.max(0, Math.floor((r.left - hr.left - pad) / CELL) + PADC);
          const x1 = Math.min(GW - 1, Math.ceil((r.right - hr.left + pad) / CELL) + PADC);
          const y0 = Math.max(0, Math.floor((r.top - hr.top - pad) / CELL) + PADC);
          const y1 = Math.min(GH - 1, Math.ceil((r.bottom - hr.top + pad) / CELL) + PADC);
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) O[y * GW + x] = 1;
        });
      }
      // Soften the rectangles into organic falloff.
      const tmp = new Float32Array(N);
      for (let pass = 0; pass < 3; pass++) {
        for (let y = 0; y < GH; y++) {
          for (let x = 0; x < GW; x++) {
            let s = 0, c = 0;
            for (let j = -2; j <= 2; j++) {
              const yy = y + j;
              if (yy < 0 || yy >= GH) continue;
              for (let i = -2; i <= 2; i++) {
                const xx = x + i;
                if (xx < 0 || xx >= GW) continue;
                s += O[yy * GW + xx];
                c++;
              }
            }
            tmp[y * GW + x] = s / c;
          }
        }
        O.set(tmp);
      }
      // Erode the softened rectangles with noise so their outline is ragged, not straight.
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const i = y * GW + x;
          if (O[i] <= 0) continue;
          const n = noise3((x * CELL) / 46, (y * CELL) / 46, seed + 90);
          O[i] = smooth(0.25, 0.75, O[i] + (n - 0.5) * 0.9);
        }
      }
    };

    let seasonT = 0;
    const updateSeasons = (t: number) => {
      // Slow-drifting hostile patches: colonies there die back, then regrow when it passes.
      for (let y = 0; y < GH; y += 2) {
        for (let x = 0; x < GW; x += 2) {
          const s = noise3((x * CELL) / 340, (y * CELL) / 340, seed + 50 + t * 0.012);
          const hostile = smooth(0.6, 0.78, s);
          for (let j = 0; j < 2 && y + j < GH; j++) {
            for (let i = 0; i < 2 && x + i < GW; i++) {
              const idx = (y + j) * GW + x + i;
              const hab = M[idx] * (1 - 0.95 * O[idx]);
              K[idx] = 0.062 + (1 - hab) * 0.012 + hostile * 0.007;
            }
          }
        }
      }
    };

    const spore = (cx: number, cy: number, r: number) => {
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          const x = cx + i, y = cy + j;
          if (x < 1 || y < 1 || x >= GW - 1 || y >= GH - 1) continue;
          if (i * i + j * j > r * r + 1) continue;
          B[y * GW + x] = 1;
          A[y * GW + x] = 0.5;
        }
      }
    };

    const randomSpore = () => {
      for (let tries = 0; tries < 8; tries++) {
        const x = 1 + ((Math.random() * (GW - 2)) | 0);
        const y = 1 + ((Math.random() * (GH - 2)) | 0);
        const idx = y * GW + x;
        const hab = M[idx] * (1 - O[idx]);
        if (Math.random() < hab * hab && K[idx] < 0.0645 && B[idx] < 0.1) {
          spore(x, y, 1 + ((Math.random() * 2) | 0));
          return;
        }
      }
    };

    const init = () => {
      W = host.clientWidth;
      H = host.clientHeight;
      if (W < 10 || H < 10) return false;
      const small = W < 900;
      const target = small ? 22000 : 56000;
      CELL = Math.max(4, Math.ceil(Math.sqrt((W * H) / target)));
      VW = Math.ceil(W / CELL);
      VH = Math.ceil(H / CELL);
      GW = VW + PADC * 2;
      GH = VH + PADC * 2;
      N = GW * GH;
      canvas.width = VW;
      canvas.height = VH;
      A = new Float32Array(N).fill(1);
      B = new Float32Array(N);
      A2 = new Float32Array(N);
      B2 = new Float32Array(N);
      Bprev = new Float32Array(N);
      K = new Float32Array(N).fill(0.07);
      M = new Float32Array(N);
      O = new Float32Array(N);
      T = new Float32Array(N);
      T2 = new Float32Array(N);
      Wd = new Float32Array(N);
      Life = new Float32Array(N);
      img = ctx.createImageData(VW, VH);
      buildHabitat();
      buildObstacles();
      updateSeasons(0);
      agentCount = Math.round(N / (small ? 14 : 15));
      agents = new Float32Array(agentCount * 3);
      for (let a = 0; a < agentCount; a++) {
        // Start agents inside the habitat.
        let x = 0, y = 0;
        for (let tries = 0; tries < 20; tries++) {
          x = Math.random() * GW;
          y = Math.random() * GH;
          if (Math.random() < M[(y | 0) * GW + (x | 0)]) break;
        }
        agents[a * 3] = x;
        agents[a * 3 + 1] = y;
        agents[a * 3 + 2] = Math.random() * Math.PI * 2;
      }
      const spores = Math.round(N / 500);
      for (let s = 0; s < spores; s++) randomSpore();
      return true;
    };

    // --- simulation -------------------------------------------------------
    const reactDiffuse = () => {
      for (let y = 1; y < GH - 1; y++) {
        const r0 = y * GW, rm = r0 - GW, rp = r0 + GW;
        for (let x = 1; x < GW - 1; x++) {
          const i = r0 + x;
          const a = A[i], b = B[i];
          const la =
            -a +
            0.2 * (A[i - 1] + A[i + 1] + A[rm + x] + A[rp + x]) +
            0.05 * (A[rm + x - 1] + A[rm + x + 1] + A[rp + x - 1] + A[rp + x + 1]);
          const lb =
            -b +
            0.2 * (B[i - 1] + B[i + 1] + B[rm + x] + B[rp + x]) +
            0.05 * (B[rm + x - 1] + B[rm + x + 1] + B[rp + x - 1] + B[rp + x + 1]);
          const abb = a * b * b;
          let na = a + la - abb + F * (1 - a);
          let nb = b + 0.5 * lb + abb - (K[i] + F) * b;
          const w = Wd[i];
          if (w > 0.02) {
            nb *= 1 - w * 0.35;
            na += (1 - na) * w * 0.35;
          }
          A2[i] = na < 0 ? 0 : na > 1 ? 1 : na;
          B2[i] = nb < 0 ? 0 : nb > 1 ? 1 : nb;
        }
      }
      let t = A; A = A2; A2 = t;
      t = B; B = B2; B2 = t;
    };

    const sense = (x: number, y: number) => {
      const xi = x | 0, yi = y | 0;
      if (xi < 0 || yi < 0 || xi >= GW || yi >= GH) return -5;
      const i = yi * GW + xi;
      return T[i] + 3 * B[i] + 1.5 * M[i] - 2 * O[i] - 40 * Wd[i];
    };

    const slime = () => {
      const SA = 0.55, SD = 5, TURN = 0.4, STEP = 0.75;
      for (let a = 0; a < agentCount; a++) {
        const o = a * 3;
        let x = agents[o], y = agents[o + 1], h = agents[o + 2];
        const f = sense(x + Math.cos(h) * SD, y + Math.sin(h) * SD);
        const l = sense(x + Math.cos(h - SA) * SD, y + Math.sin(h - SA) * SD);
        const r = sense(x + Math.cos(h + SA) * SD, y + Math.sin(h + SA) * SD);
        if (f < l && f < r) h += (Math.random() - 0.5) * 2 * TURN;
        else if (l > r) h -= TURN;
        else if (r > l) h += TURN;
        x += Math.cos(h) * STEP;
        y += Math.sin(h) * STEP;
        if (x < 0 || y < 0 || x >= GW || y >= GH) {
          h += Math.PI;
          x = Math.min(GW - 1, Math.max(0, x));
          y = Math.min(GH - 1, Math.max(0, y));
        }
        agents[o] = x;
        agents[o + 1] = y;
        agents[o + 2] = h;
        const i = (y | 0) * GW + (x | 0);
        const hab = M[i] * (1 - O[i]);
        T[i] += 1.1 * hab;
        // Veins carry growth: they occasionally seed skin where they travel.
        if (hab > 0.5 && K[i] < 0.0635 && Math.random() < 0.0015) B[i] = Math.max(B[i], 0.6);
      }
      // Diffuse + decay the trail.
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          let s = 0, c = 0;
          for (let j = -1; j <= 1; j++) {
            const yy = y + j;
            if (yy < 0 || yy >= GH) continue;
            for (let i = -1; i <= 1; i++) {
              const xx = x + i;
              if (xx < 0 || xx >= GW) continue;
              s += T[yy * GW + xx];
              c++;
            }
          }
          const i = y * GW + x;
          T2[i] = (s / c) * 0.9 * (1 - Wd[i] * 0.5);
        }
      }
      const t = T; T = T2; T2 = t;
    };

    // --- wounds -------------------------------------------------------------
    let last: { x: number; y: number; t: number } | null = null;
    const stamp = (gx: number, gy: number, r: number) => {
      const ri = Math.ceil(r);
      for (let j = -ri; j <= ri; j++) {
        for (let i = -ri; i <= ri; i++) {
          const x = (gx + i) | 0, y = (gy + j) | 0;
          if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
          const d = Math.sqrt(i * i + j * j) / r;
          if (d > 1) continue;
          const idx = y * GW + x;
          const v = 1 - d * d;
          if (v > Wd[idx]) Wd[idx] = v;
        }
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!N) return;
      const hr = host.getBoundingClientRect();
      const px = e.clientX - hr.left, py = e.clientY - hr.top;
      const now = performance.now();
      if (px < -40 || py < -40 || px > W + 40 || py > H + 40) {
        last = null;
        return;
      }
      if (last) {
        const dx = px - last.x, dy = py - last.y;
        const dist = Math.hypot(dx, dy);
        const speed = dist / Math.max(1, now - last.t); // px per ms
        const r = (10 + Math.min(46, speed * 26)) / CELL;
        const steps = Math.max(1, Math.ceil(dist / (r * CELL * 0.5)));
        for (let s = 1; s <= steps; s++) {
          stamp(
            (last.x + (dx * s) / steps) / CELL + PADC,
            (last.y + (dy * s) / steps) / CELL + PADC,
            r
          );
        }
      }
      last = { x: px, y: py, t: now };
    };

    // --- render -------------------------------------------------------------
    const render = () => {
      if (!img) return;
      const d = img.data;
      for (let y = 0; y < VH; y++) {
        for (let x = 0; x < VW; x++) {
          const i = (y + PADC) * GW + x + PADC;
          const s = smooth(0.2, 0.32, B[i]);
          const v = smooth(5, 12, T[i]) * 0.85;
          const alive = s > v ? s : v;
          Life[i] = Math.max(alive, Life[i] * 0.985);
          const th = BAYER[(y & 3) * 4 + (x & 3)];
          const growing = B[i] - Bprev[i] > 0.012 && s > 0.35;
          const wound = Wd[i] > th * 0.9 && Life[i] > 0.25 && Wd[i] > 0.08;
          const o = (y * VW + x) * 4;
          let c: number[] | null = null;
          if (wound || growing) c = TERRA;
          else if (alive > th) c = INK;
          if (c) {
            d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
          } else {
            d[o + 3] = 0;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    // --- loop -----------------------------------------------------------------
    let raf = 0;
    let running = true;
    let visible = true;
    let lastSim = 0;
    let t0 = performance.now();
    let lastSeason = 0;
    let lastObstacles = 0;
    let lastSpore = 0;

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (!running || !visible || !N) return;
      if (now - lastSim < 32) return; // ~30 fps is plenty for a living thing
      lastSim = now;
      const t = (now - t0) / 1000;

      if (now - lastSeason > 500) {
        seasonT = t;
        updateSeasons(seasonT);
        lastSeason = now;
      }
      if (now - lastObstacles > 1500) {
        buildObstacles();
        lastObstacles = now;
      }
      if (now - lastSpore > 350) {
        randomSpore();
        lastSpore = now;
      }

      Bprev.set(B);
      const iters = t < 5 ? 14 : 6; // grow quickly on arrival, then settle into a slow pulse
      for (let k = 0; k < iters; k++) reactDiffuse();
      slime();
      for (let i = 0; i < N; i++) if (Wd[i] > 0) Wd[i] = Wd[i] < 0.01 ? 0 : Wd[i] * 0.965;
      render();
    };

    const start = () => {
      if (!init()) return;
      if (reduced) {
        // A single, fully grown still.
        for (let k = 0; k < 900; k++) {
          reactDiffuse();
          if (k % 6 === 0) slime();
        }
        render();
        return;
      }
      t0 = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(step);
    };

    start();
    // Fonts settle after first paint; re-measure the text once they do.
    document.fonts?.ready.then(() => N && buildObstacles()).catch(() => {});

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (Math.abs(host.clientWidth - W) > 4 || Math.abs(host.clientHeight - H) > 4) start();
      }, 200);
    });
    ro.observe(host);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    const onVis = () => {
      running = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);
    if (!reduced) window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
    };
  }, [obstacles, leftReach, fadeBottom]);

  return (
    <div
      ref={rootRef}
      className={`Culture_root${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="Culture_canvas" />
    </div>
  );
}

export default Culture;
