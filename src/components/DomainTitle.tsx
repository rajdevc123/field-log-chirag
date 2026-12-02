'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { SlicedText } from './MarqueeHeading';

// The second half of the home title. It slides in as the first domain the
// way the whole title does (sliced), then scrambles through the rest of the
// list: the letters churn and settle left to right into the next domain.
// While they change, the type is redrawn the way the culture canvas is drawn:
// on the culture's own pixel grid, every cell either solid or empty, thinned
// with the same 4×4 ordered (Bayer) dither, lined up with the culture's
// pixels. It resolves back to crisp type as the letters land.
// A phrase wider than the room is set slightly smaller so the title never
// runs past the margin. Reduced motion: stays on the first domain.

const INTRO_MS = 2600; // let the sliced intro finish first
const HOLD_MS = 3200; // how long each domain rests
const SCRAMBLE_MS = 1600; // how long a change takes
const TICK_MS = 85; // how often unsettled letters re-roll
const WORD_GAP_EM = 0.35; // matches .HomeHero_word margin-right
const THIN = 0.6; // how far the dither thins the letters at the peak
const FALLBACK_CELL = 5; // culture's cell size on desktop, if it isn't there
const TERRA = [178, 74, 44];

// Same matrix as Culture.tsx.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

// How strong the pixel dither is through a change: rises fast, holds, and
// clears before the last letters land.
const crunch = (p: number) =>
  p < 0.12 ? p / 0.12 : p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;

// Letters settle left to right; the rest are the phrase's own letters
// shuffled, so the line keeps roughly its final width while it churns.
// Spaces sit in their final place at once so the words keep their shape.
function scrambleFrame(target: string, progress: number) {
  const pool = target.replace(/ /g, '');
  const settled = Math.floor(progress * target.length);
  let out = '';
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    out +=
      ch === ' ' || i < settled
        ? ch
        : pool[Math.floor(Math.random() * pool.length)];
  }
  return out;
}

function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((word, idx) => (
        <span key={idx} className="HomeHero_word">
          <span className="DomainTitle_word">{word}</span>
        </span>
      ))}
    </>
  );
}

// Width of one character in em (without kerning, so slightly generous),
// used to work out how large each phrase can be set.
function useGlyphWidth(ref: React.RefObject<HTMLElement>) {
  const cache = useRef(new Map<string, number>());
  return useCallback(
    (ch: string) => {
      if (!ch) return 0;
      if (ch === ' ') return WORD_GAP_EM;
      const hit = cache.current.get(ch);
      if (hit !== undefined) return hit;
      const el = ref.current;
      if (!el) return 0.55;
      const cs = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return 0.55;
      ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
      const ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0;
      const w = ctx.measureText(ch).width / 100 + ls;
      cache.current.set(ch, w);
      return w;
    },
    [ref]
  );
}

// Draw the part's current words as culture pixels into `canvas`.
// strength 0..1: 0 hides the canvas (crisp type shows), 1 is the thinnest.
function drawPixels(
  part: HTMLElement,
  canvas: HTMLCanvasElement,
  strength: number
) {
  if (strength < 0.08) {
    part.classList.remove('is-pixel');
    return;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  // The culture's grid: its cell size and where its pixels start.
  const culture = document.querySelector('.Culture_canvas') as HTMLCanvasElement | null;
  const cr = culture?.getBoundingClientRect();
  const cell =
    culture && cr && culture.width > 0 ? cr.width / culture.width : FALLBACK_CELL;
  const originX = cr?.left ?? 0;
  const originY = cr?.top ?? 0;

  const pr = part.getBoundingClientRect();
  // First grid column/row at or before the part's top-left corner.
  const gx0 = Math.floor((pr.left - originX) / cell);
  const gy0 = Math.floor((pr.top - originY) / cell);
  const offX = originX + gx0 * cell - pr.left; // <= 0
  const offY = originY + gy0 * cell - pr.top;
  const cols = Math.ceil((pr.width - offX) / cell);
  const rows = Math.ceil((pr.height - offY) / cell);
  if (cols < 1 || rows < 1) return;

  if (canvas.width !== cols || canvas.height !== rows) {
    canvas.width = cols;
    canvas.height = rows;
  }
  canvas.style.left = `${offX}px`;
  canvas.style.top = `${offY}px`;
  canvas.style.width = `${cols * cell}px`;
  canvas.style.height = `${rows * cell}px`;

  // Set the words at grid resolution; antialiasing gives each cell's ink cover.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cols, rows);
  ctx.setTransform(1 / cell, 0, 0, 1 / cell, -offX / cell, -offY / cell);
  const words = part.querySelectorAll<HTMLElement>('.DomainTitle_word');
  words.forEach((w) => {
    const cs = getComputedStyle(w);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
      cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000';
    const m = ctx.measureText('Hg');
    const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
    const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;
    const r = w.getBoundingClientRect();
    const x = r.left - pr.left;
    const baseline = r.top - pr.top + (r.height - (asc + desc)) / 2 + asc;
    ctx.fillText(w.textContent ?? '', x, baseline);
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Threshold each cell's cover against the Bayer matrix, like the culture.
  const img = ctx.getImageData(0, 0, cols, rows);
  const d = img.data;
  const keep = 1 - THIN * strength;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const o = (y * cols + x) * 4;
      const cover = (d[o + 3] / 255) * keep;
      const th = BAYER[((gy0 + y) & 3) * 4 + ((gx0 + x) & 3)];
      if (cover > th) {
        d[o] = TERRA[0];
        d[o + 1] = TERRA[1];
        d[o + 2] = TERRA[2];
        d[o + 3] = 255;
      } else {
        d[o + 3] = 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  part.classList.add('is-pixel');
}

export function DomainTitle({
  domains,
  slices,
  delay = 0,
}: {
  domains: string[];
  slices: number;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const [live, setLive] = useState(false);
  const [text, setText] = useState(domains[0]);
  const [index, setIndex] = useState(0);
  const [scales, setScales] = useState<number[]>(() => domains.map(() => 1));
  const partRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strengthRef = useRef(0);
  const glyphWidth = useGlyphWidth(partRef as React.RefObject<HTMLElement>);

  // How large each phrase can be set: on one row, the room left after the
  // name and slash (keeping a gap either side of the slash); when this half
  // wraps onto its own row, the row's width.
  const fit = useCallback(() => {
    const part = partRef.current;
    const title = part?.parentElement;
    if (!part || !title) return;
    const em = parseFloat(getComputedStyle(title).fontSize);
    const widths = domains.map(
      (d) => Array.from(d).reduce((sum, ch) => sum + glyphWidth(ch), 0) * em
    );
    const first = title.firstElementChild as HTMLElement | null;
    const wrapped =
      !!first &&
      part.getBoundingClientRect().top > first.getBoundingClientRect().top + 4;
    const cs = getComputedStyle(title);
    const row =
      title.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let limit = row;
    if (!wrapped && first) {
      const sep = title.querySelector('.Sep_sep') as HTMLElement | null;
      // About the gap "new media design" leaves either side of the slash.
      const gap = 0.55 * parseFloat(cs.fontSize);
      limit =
        row -
        first.getBoundingClientRect().width -
        (sep?.getBoundingClientRect().width ?? 0) -
        2 * gap;
    }
    setScales(widths.map((w) => (w > limit ? limit / w : 1)));
  }, [domains, glyphWidth]);

  useLayoutEffect(() => {
    fit();
    const ro = new ResizeObserver(() => fit());
    if (partRef.current?.parentElement) ro.observe(partRef.current.parentElement);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [fit]);

  // Redraw the pixels after each scramble frame reaches the DOM.
  useLayoutEffect(() => {
    if (partRef.current && canvasRef.current) {
      drawPixels(partRef.current, canvasRef.current, strengthRef.current);
    }
  }, [text]);

  useEffect(() => {
    if (reduced || domains.length < 2) return;
    let timer: ReturnType<typeof setTimeout>;
    let tick: ReturnType<typeof setInterval> | undefined;
    let current = 0;

    const next = () => {
      if (document.hidden) {
        timer = setTimeout(next, HOLD_MS);
        return;
      }
      current = (current + 1) % domains.length;
      const target = domains[current];
      setIndex(current);
      const start = performance.now();
      tick = setInterval(() => {
        const p = Math.min(1, (performance.now() - start) / SCRAMBLE_MS);
        strengthRef.current = crunch(p);
        setText(scrambleFrame(target, p));
        if (p >= 1) {
          clearInterval(tick);
          tick = undefined;
          strengthRef.current = 0;
          partRef.current?.classList.remove('is-pixel');
          timer = setTimeout(next, HOLD_MS);
        }
      }, TICK_MS);
    };

    timer = setTimeout(() => {
      setLive(true);
      timer = setTimeout(next, HOLD_MS);
    }, INTRO_MS + delay * 1000);

    return () => {
      clearTimeout(timer);
      if (tick) clearInterval(tick);
      partRef.current?.classList.remove('is-pixel');
    };
  }, [domains, reduced, delay]);

  const scale = scales[index] ?? 1;

  return (
    <span
      ref={partRef}
      className="HomeHero_titlePart DomainTitle_part"
      aria-hidden="true"
      style={{
        fontSize: `${scale}em`,
        lineHeight: 1.3 / scale,
      }}
    >
      {/* First, so the last word stays the last child (word spacing). */}
      <canvas ref={canvasRef} className="DomainTitle_pixels" aria-hidden="true" />
      {live ? (
        <Words text={text} />
      ) : (
        domains[0].split(' ').map((word, idx) => (
          <span key={idx} className="HomeHero_word" data-k="true">
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <SlicedText
                text={word}
                from="0%"
                iterations={slices}
                show={true}
                delay={delay + 0.08 * idx}
              />
            </motion.span>
          </span>
        ))
      )}
    </span>
  );
}

export default DomainTitle;
