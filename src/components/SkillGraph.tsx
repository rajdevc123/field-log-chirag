'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RELATIONS, SKILL_PILLARS } from '@/content/skills';

// The skill stack as a minimal Obsidian-style node graph.
// At rest only the centre title and the four practices are labelled; the
// rest of the network is visible as unlabelled nodes, hinting at what's
// inside. Hovering (or tapping) a node lights up its neighbourhood, fades the
// rest and names what it holds. Nodes can be dragged.

type Kind = 'root' | 'pillar' | 'sub' | 'leaf';

type GNode = {
  id: string;
  label: string;
  code?: string;
  kind: Kind;
  pillar: number; // -1 for root
  parent?: GNode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx?: number;
  fy?: number;
  // animated: how lit the node is (1 normal, low when faded), label opacity
  lit: number;
  lab: number;
};

type GLink = { a: GNode; b: GNode; rel: boolean; rest: number };

const INK = '37,37,38';
const NODE = '120,120,122';
const ACCENT = '178,74,44';
const AUX = '#f1efeb';
const ROOT_LABEL = 'Skills';

const RADIUS: Record<Kind, number> = { root: 8, pillar: 6.5, sub: 4.2, leaf: 2.6 };

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function buildGraph() {
  const nodes: GNode[] = [];
  const links: GLink[] = [];
  const byKey = new Map<string, GNode>();
  const add = (n: Pick<GNode, 'id' | 'label' | 'code' | 'kind' | 'pillar' | 'parent'>) => {
    const node: GNode = { ...n, x: 0, y: 0, vx: 0, vy: 0, lit: 1, lab: 0 };
    nodes.push(node);
    byKey.set(n.code ?? n.label, node);
    return node;
  };
  const root = add({ id: 'root', label: ROOT_LABEL, kind: 'root', pillar: -1 });
  SKILL_PILLARS.forEach((p, pi) => {
    const pn = add({ id: p.code, code: p.code, label: p.title, kind: 'pillar', pillar: pi, parent: root });
    links.push({ a: root, b: pn, rel: false, rest: 120 });
    p.subs.forEach((s) => {
      const sn = add({ id: s.code, code: s.code, label: s.title, kind: 'sub', pillar: pi, parent: pn });
      links.push({ a: pn, b: sn, rel: false, rest: 90 });
      [...(s.tools ?? []), ...(s.methods ?? [])].forEach((label) => {
        const ln = add({ id: `${s.code}/${label}`, label, kind: 'leaf', pillar: pi, parent: sn });
        links.push({ a: sn, b: ln, rel: false, rest: 46 });
      });
    });
  });
  RELATIONS.forEach(([x, y]) => {
    const a = byKey.get(x);
    const b = byKey.get(y);
    if (a && b) links.push({ a, b, rel: true, rest: 0 });
  });
  return { nodes, links };
}

function lineage(n: GNode) {
  const out: GNode[] = [];
  for (let p: GNode | undefined = n; p; p = p.parent) out.push(p);
  return out;
}

export function SkillGraph() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [focusPath, setFocusPath] = useState<string>('');

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { nodes, links } = buildGraph();
    const children = new Map<GNode, GNode[]>();
    nodes.forEach((n) => {
      if (n.parent) children.set(n.parent, [...(children.get(n.parent) ?? []), n]);
    });

    let W = 0;
    let H = 0;
    let scale = 1;
    let narrow = false;
    let alpha = 0;
    let raf = 0;
    let started = false;
    let hover: GNode | null = null;
    let selected: GNode | null = null;
    let drag: { node: GNode; moved: boolean; sx: number; sy: number } | null = null;

    // Where each practice's cluster rests: 2×2 on wide frames, a column on narrow.
    const anchor = (pi: number) => {
      if (narrow) return { x: W * (pi % 2 ? 0.64 : 0.36), y: H * (0.13 + pi * 0.25) };
      return { x: W * (pi % 2 ? 0.73 : 0.27), y: H * (pi < 2 ? 0.3 : 0.7) };
    };

    // Seed a radial layout so the simulation only relaxes it.
    const placeInitial = () => {
      const r = rng(7);
      nodes.forEach((n) => {
        if (n.kind !== 'pillar') return;
        const a = anchor(n.pillar);
        n.x = a.x;
        n.y = a.y;
        const out = Math.atan2(a.y - H / 2, a.x - W / 2);
        const subs = children.get(n) ?? [];
        subs.forEach((s, i) => {
          const t = out + (i - (subs.length - 1) / 2) * ((Math.PI * 1.15) / subs.length);
          s.x = n.x + Math.cos(t) * 90 * scale;
          s.y = n.y + Math.sin(t) * 90 * scale;
          const leaves = children.get(s) ?? [];
          leaves.forEach((l, j) => {
            const u = t + (j - (leaves.length - 1) / 2) * (2.2 / Math.max(leaves.length, 2));
            l.x = s.x + Math.cos(u) * 46 * scale + (r() - 0.5) * 4;
            l.y = s.y + Math.sin(u) * 46 * scale + (r() - 0.5) * 4;
          });
        });
      });
      const root = nodes[0];
      root.x = W / 2;
      root.y = H / 2;
      nodes.forEach((n) => (n.vx = n.vy = 0));
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const pw = W;
      const ph = H;
      W = rect.width;
      H = rect.height;
      narrow = W < 700;
      scale = Math.max(0.6, Math.min(1.2, Math.min(W, H * 1.4) / 820));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (pw && ph) {
        nodes.forEach((n) => {
          n.x *= W / pw;
          n.y *= H / ph;
        });
      } else {
        placeInitial();
      }
    };

    // ---- simulation -------------------------------------------------------
    const tick = () => {
      const n = nodes.length;
      for (let i = 0; i < n; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < n; j++) {
          const b = nodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            dx = (i - j) * 0.1;
            dy = 0.1;
            d2 = 1;
          }
          if (d2 > 90000) continue;
          const heavy = a.kind !== 'leaf' && b.kind !== 'leaf';
          const f = Math.min(3, ((heavy ? 2600 : 950) * scale * scale * alpha) / d2);
          const d = Math.sqrt(d2);
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }
      links.forEach((l) => {
        const dx = l.b.x - l.a.x;
        const dy = l.b.y - l.a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const k = l.rel ? 0.0025 * alpha : ((d - l.rest * scale) / d) * 0.06 * alpha;
        l.a.vx += dx * k;
        l.a.vy += dy * k;
        l.b.vx -= dx * k;
        l.b.vy -= dy * k;
      });
      nodes.forEach((nd) => {
        if (nd.kind === 'pillar' || nd.kind === 'root') {
          const a = nd.kind === 'root' ? { x: W / 2, y: H / 2 } : anchor(nd.pillar);
          const k = 0.04 * Math.max(alpha, 0.3);
          nd.vx += (a.x - nd.x) * k;
          nd.vy += (a.y - nd.y) * k;
        }
        if (nd.fx !== undefined && nd.fy !== undefined) {
          nd.x = nd.fx;
          nd.y = nd.fy;
          nd.vx = nd.vy = 0;
          return;
        }
        nd.vx = Math.max(-8, Math.min(8, nd.vx * 0.62));
        nd.vy = Math.max(-8, Math.min(8, nd.vy * 0.62));
        nd.x = Math.max(18, Math.min(W - 18, nd.x + nd.vx));
        nd.y = Math.max(18, Math.min(H - 18, nd.y + nd.vy));
      });
      alpha *= 0.985;
    };

    // ---- focus ------------------------------------------------------------
    // The lit neighbourhood of the focused node, and which of it gets named.
    const focusSets = () => {
      const f = hover ?? selected;
      if (!f) return null;
      const lit = new Set<GNode>(lineage(f));
      const named = new Set<GNode>(lineage(f));
      const desc = (p: GNode, depth: number) =>
        (children.get(p) ?? []).forEach((c) => {
          lit.add(c);
          if (depth === 0) named.add(c); // name only the next level down
          desc(c, depth + 1);
        });
      desc(f, 0);
      links.forEach((l) => {
        if (!l.rel) return;
        const other = l.a === f ? l.b : l.b === f ? l.a : null;
        if (other) {
          lit.add(other);
          named.add(other);
        }
      });
      return { f, lit, named };
    };

    // ---- drawing ----------------------------------------------------------
    const ease = (cur: number, to: number) => {
      const next = cur + (to - cur) * (reduced ? 1 : 0.18);
      return Math.abs(next - to) < 0.005 ? to : next;
    };

    // Returns true while the fades are still moving.
    const draw = () => {
      const fs = focusSets();
      let moving = false;

      nodes.forEach((n) => {
        const baseLabel = n.kind === 'root' || n.kind === 'pillar' ? 1 : 0;
        const toLit = fs ? (fs.lit.has(n) ? 1 : 0.14) : 1;
        const toLab = fs ? (fs.named.has(n) ? 1 : baseLabel ? 0.18 : 0) : baseLabel;
        const lit = ease(n.lit, toLit);
        const lab = ease(n.lab, toLab);
        if (lit !== toLit || lab !== toLab) moving = true;
        n.lit = lit;
        n.lab = lab;
      });

      ctx.clearRect(0, 0, W, H);

      // links
      ctx.lineCap = 'round';
      links.forEach((l) => {
        const on = fs ? fs.lit.has(l.a) && fs.lit.has(l.b) && (l.a === fs.f || l.b === fs.f || !l.rel) : false;
        if (l.rel && !on) return; // cross-links only appear when traced
        const a = Math.min(l.a.lit, l.b.lit);
        ctx.strokeStyle = on ? `rgba(${ACCENT},${l.rel ? 0.45 : 0.55})` : `rgba(${INK},${0.16 * a})`;
        ctx.lineWidth = on ? 1.2 : 1;
        ctx.setLineDash(l.rel ? [3, 4] : []);
        ctx.beginPath();
        ctx.moveTo(l.a.x, l.a.y);
        ctx.lineTo(l.b.x, l.b.y);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // nodes
      nodes.forEach((n) => {
        const r = RADIUS[n.kind] * (narrow ? 0.85 : 1);
        const isFocus = fs?.f === n;
        ctx.fillStyle = isFocus ? `rgb(${ACCENT})` : `rgba(${n.kind === 'root' ? INK : NODE},${n.lit})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isFocus ? r + 1.5 : r, 0, Math.PI * 2);
        ctx.fill();
      });

      // labels, under each node, leaves first so bigger labels sit on top
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      (['leaf', 'sub', 'pillar', 'root'] as Kind[]).forEach((k) =>
        nodes.forEach((n) => {
          if (n.kind !== k || n.lab <= 0.01) return;
          const size =
            k === 'root' ? 15 : k === 'pillar' ? (narrow ? 12.5 : 13.5) : k === 'sub' ? 12.5 : 11.5;
          const font = k === 'root' || k === 'pillar' ? 'HelveticaNowDisplay-Bold' : 'HelveticaNowDisplay-Medium';
          const text = n.label;
          ctx.font = `${size}px '${font}', sans-serif`;
          const w = ctx.measureText(text).width;
          const x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, n.x));
          const y = n.y + RADIUS[k] + 6;
          ctx.globalAlpha = n.lab;
          ctx.lineWidth = 4;
          ctx.strokeStyle = AUX;
          ctx.strokeText(text, x, y);
          ctx.fillStyle = fs?.f === n ? `rgb(${ACCENT})` : `rgb(${INK})`;
          ctx.fillText(text, x, y);
        })
      );
      ctx.globalAlpha = 1;
      return moving;
    };

    const loop = () => {
      raf = 0;
      const simming = started && (alpha > 0.004 || !!drag);
      if (simming) tick();
      const moving = draw();
      if (simming || moving) raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const kick = (to: number) => {
      alpha = Math.max(alpha, to);
      if (reduced && !drag) {
        while (alpha > 0.004) tick();
      }
      wake();
    };

    // ---- pointer ----------------------------------------------------------
    const local = (e: { clientX: number; clientY: number }) => {
      const r = wrap.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hit = (x: number, y: number) => {
      let best: GNode | null = null;
      let bd = Infinity;
      nodes.forEach((n) => {
        const d = Math.hypot(n.x - x, n.y - y);
        if (d < RADIUS[n.kind] + (narrow ? 12 : 8) && d < bd) {
          bd = d;
          best = n;
        }
      });
      return best as GNode | null;
    };
    const describe = (n: GNode | null) =>
      n
        ? lineage(n)
            .reverse()
            .filter((p) => p.kind !== 'root')
            .map((p) => p.label)
            .join('  /  ')
        : '';
    const refocus = () => {
      setFocusPath(describe(hover ?? selected));
      wrap.style.cursor = drag ? 'grabbing' : hover ? 'pointer' : 'default';
      wake();
    };

    const onDown = (e: PointerEvent) => {
      const p = local(e);
      const n = hit(p.x, p.y);
      if (!n) {
        if (selected) {
          selected = null;
          refocus();
        }
        return;
      }
      drag = { node: n, moved: false, sx: p.x, sy: p.y };
      n.fx = n.x;
      n.fy = n.y;
      wrap.setPointerCapture(e.pointerId);
      if (e.pointerType !== 'mouse') hover = n;
      refocus();
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      if (drag) {
        if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 4) return;
        drag.moved = true;
        drag.node.fx = Math.max(10, Math.min(W - 10, p.x));
        drag.node.fy = Math.max(10, Math.min(H - 10, p.y));
        kick(0.3);
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const n = hit(p.x, p.y);
      if (n !== hover) {
        hover = n;
        refocus();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!drag) return;
      const { node, moved } = drag;
      node.fx = node.fy = undefined;
      drag = null;
      if (wrap.hasPointerCapture(e.pointerId)) wrap.releasePointerCapture(e.pointerId);
      if (!moved) selected = selected === node ? null : node;
      if (e.pointerType !== 'mouse') hover = null;
      if (moved) kick(0.15);
      refocus();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !drag && hover) {
        hover = null;
        refocus();
      }
    };
    // On touch, only a press that starts on a node stops the page scrolling.
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      const p = local(t);
      if (hit(p.x, p.y)) e.preventDefault();
    };

    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onUp);
    wrap.addEventListener('pointerleave', onLeave);
    wrap.addEventListener('touchstart', onTouchStart, { passive: false });

    resize();
    nodes.forEach((n) => (n.lab = n.kind === 'root' || n.kind === 'pillar' ? 1 : 0));
    const ro = new ResizeObserver(() => {
      resize();
      if (started) kick(0.12);
      else wake();
    });
    ro.observe(wrap);

    // Let the graph settle into place the first time it is seen.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((en) => en.isIntersecting) && !started) {
          started = true;
          kick(1);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(wrap);
    if (reduced) {
      started = true;
      kick(1);
    }
    document.fonts?.ready.then(wake);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      wrap.removeEventListener('pointerdown', onDown);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerup', onUp);
      wrap.removeEventListener('pointercancel', onUp);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('touchstart', onTouchStart);
    };
  }, []);

  return (
    <div className="SkillGraph_root">
      <div className="SkillGraph_bar" aria-hidden="true">
        <p className="SkillGraph_path">{focusPath}</p>
        <p className="SkillGraph_hint">Hover a node to look inside</p>
      </div>
      <div ref={wrapRef} className="SkillGraph_frame">
        <canvas ref={canvasRef} className="SkillGraph_canvas" aria-hidden="true" />
      </div>
      {/* The same stack as text, for screen readers and search. */}
      <ul className="sr-only">
        {SKILL_PILLARS.map((p) => (
          <li key={p.code}>
            {p.title}
            <ul>
              {p.subs.map((s) => (
                <li key={s.code}>
                  {s.title}: {[...(s.tools ?? []), ...(s.methods ?? [])].join(', ')}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SkillGraph;
