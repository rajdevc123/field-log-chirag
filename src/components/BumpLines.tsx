'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion, useSpring } from 'framer-motion';

// Lines of type the cursor can knock sideways. Only the outer ends count:
// coming in across a line's left end pushes it right, across its right end
// pushes it left, by a fraction of how far the cursor got in. Moving within a line, or
// entering from above or below, does nothing. Lines keep their new spot.
// Horizontal only. Desktop pointers only, off for reduced motion.

const PUSH = 0.4; // share of the cursor's travel past the end passed on
const MAX_STEP = 8; // px at most from one movement, so a fast flick is a nudge
const MAX_X = 40; // px a line may drift from where it was set
const SPRING = { stiffness: 320, damping: 20, mass: 0.8 };

type Box = { left: number; right: number; top: number; bottom: number };

type Bumpable = {
  el: HTMLElement | null;
  /** How far the spring still has to travel to reach the line's new spot. */
  pending: () => number;
  push: (dx: number) => void;
};

const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

// The box of the glyphs themselves, so a text-indent's blank run doesn't count.
function textBox(el: HTMLElement): Box | null {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = Array.from(range.getClientRects()).filter(
    (r) => r.width > 0 && r.height > 0
  );
  if (!rects.length) return null;
  return {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

// How far the move x0,y0 → x1,y1 pushes in through the box's left or right
// end: positive when it crossed the left end going right, negative when it
// crossed the right end going left, 0 otherwise.
function edgePush(x0: number, y0: number, x1: number, y1: number, b: Box) {
  const dx = x1 - x0;
  if (dx === 0) return 0;
  const edge = dx > 0 ? b.left : b.right;
  // A cursor resting right at an end it just pushed (within half a pixel)
  // still counts as outside, so a steady push carries on.
  const crossed =
    dx > 0 ? x0 <= edge + 0.5 && x1 > edge : x0 >= edge - 0.5 && x1 < edge;
  if (!crossed) return 0;
  const dy = y1 - y0;
  const yAt = y0 + ((edge - x0) / dx) * dy;
  if (yAt < b.top || yAt > b.bottom) return 0;
  // Only the travel made while level with the line counts: if the move
  // leaves the line's band (above or below), stop at that point.
  let xEnd = x1;
  if (y1 < b.top || y1 > b.bottom) {
    const yExit = y1 < b.top ? b.top : b.bottom;
    xEnd = x0 + ((yExit - y0) / dy) * dx;
  }
  const push = xEnd - edge;
  return dx > 0 ? Math.max(0, push) : Math.min(0, push);
}

function BumpLine({
  className,
  register,
  children,
}: {
  className?: string;
  register: (b: Bumpable) => () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const x = useSpring(0, SPRING);
  const target = useRef(0);

  useEffect(() => {
    const entry: Bumpable = {
      get el() {
        return ref.current;
      },
      pending: () => target.current - x.get(),
      push: (dx) => {
        const step = clamp(dx * PUSH, MAX_STEP);
        target.current = clamp(target.current + step, MAX_X);
        x.set(target.current);
      },
    };
    return register(entry);
  }, [register, x]);

  return (
    <motion.span ref={ref} className={className} style={{ x }}>
      {children}
    </motion.span>
  );
}

export function useBumpLines() {
  const lines = useRef(new Set<Bumpable>());
  const reduced = useReducedMotion();

  const register = useRef((b: Bumpable) => {
    lines.current.add(b);
    return () => {
      lines.current.delete(b);
    };
  }).current;

  useEffect(() => {
    if (reduced) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let last: { x: number; y: number } | null = null;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const p = { x: e.clientX, y: e.clientY };
      if (last && p.x !== last.x) {
        const from = last;
        lines.current.forEach((line) => {
          if (!line.el) return;
          const now = textBox(line.el);
          if (!now) return;
          // Hit-test against where the line is settling, not where the
          // spring has it this frame, so its ends don't count twice.
          const off = line.pending();
          const box = { ...now, left: now.left + off, right: now.right + off };
          const push = edgePush(from.x, from.y, p.x, p.y, box);
          if (push) line.push(push);
        });
      }
      last = p;
    };
    const onLeave = () => {
      last = null;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [reduced]);

  return { register };
}

export { BumpLine };
