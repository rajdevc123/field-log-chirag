// Shared shape and limits for the home page "Residue" pad, used by the client and the API.

/** Points live on a 0..RES grid on both axes, relative to the hero box. */
export const RESIDUE_RES = 1000;
/** Total pen travel allowed per mark, in grid units (≈ 2.6 widths of the hero). */
export const RESIDUE_INK = 2600;
export const RESIDUE_MAX_STROKES = 40;
export const RESIDUE_MAX_POINTS = 700;
/** How many marks are kept; older ones fall off the end. */
export const RESIDUE_KEEP = 30;

/** A stroke is a flat list: [x0, y0, x1, y1, ...]. */
export type ResidueStroke = number[];

export interface ResidueMark {
  id: string;
  t: number;
  s: ResidueStroke[];
}

export function strokeLength(s: ResidueStroke): number {
  let len = 0;
  for (let i = 2; i < s.length; i += 2) {
    len += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]);
  }
  return len;
}

/** Returns cleaned strokes, or null when the input breaks a limit. */
export function validateStrokes(input: unknown): ResidueStroke[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > RESIDUE_MAX_STROKES) return null;
  let points = 0;
  let ink = 0;
  const out: ResidueStroke[] = [];
  for (const raw of input) {
    if (!Array.isArray(raw) || raw.length < 2 || raw.length % 2 !== 0) return null;
    const s: ResidueStroke = [];
    for (const v of raw) {
      if (typeof v !== 'number' || !Number.isFinite(v)) return null;
      const n = Math.round(v);
      if (n < 0 || n > RESIDUE_RES) return null;
      s.push(n);
    }
    points += s.length / 2;
    ink += strokeLength(s);
    out.push(s);
  }
  // A little slack for rounding between client and server.
  if (points > RESIDUE_MAX_POINTS || ink > RESIDUE_INK * 1.05) return null;
  return out;
}
