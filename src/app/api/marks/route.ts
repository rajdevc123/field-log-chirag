import { createHash, randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { RESIDUE_KEEP, validateStrokes, type ResidueMark } from '@/lib/residue';

// Marks left on the home page for the next visitor.
// Stored in Upstash Redis (added through the Vercel dashboard). Without it,
// local dev falls back to an in-memory list so the pad still works.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const KEY = 'residue:marks';
const RATE_SECONDS = 120;

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const hasRedis = Boolean(REDIS_URL && REDIS_TOKEN);
const devFallback = !hasRedis && process.env.NODE_ENV !== 'production';

type Memory = { marks: string[]; seen: Map<string, number> };
const g = globalThis as unknown as { __residue?: Memory };
const memory: Memory = (g.__residue ??= { marks: [], seen: new Map() });

async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

function parse(list: unknown): ResidueMark[] {
  if (!Array.isArray(list)) return [];
  const marks: ResidueMark[] = [];
  for (const item of list) {
    try {
      const m = JSON.parse(String(item)) as ResidueMark;
      if (m && typeof m.id === 'string' && Array.isArray(m.s)) marks.push(m);
    } catch {
      /* skip a bad entry */
    }
  }
  return marks;
}

function visitorKey(req: Request): string {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  // Only a salted hash is kept, and only for the rate-limit window.
  return createHash('sha256')
    .update(`${process.env.RESIDUE_SALT || 'residue'}:${ip}`)
    .digest('hex')
    .slice(0, 24);
}

export async function GET() {
  try {
    let marks: ResidueMark[] = [];
    if (hasRedis) {
      const [list] = await redis([['LRANGE', KEY, 0, RESIDUE_KEEP - 1]]);
      marks = parse(list);
    } else if (devFallback) {
      marks = parse(memory.marks);
    }
    return NextResponse.json(
      { marks, shared: hasRedis || devFallback },
      { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=60' } }
    );
  } catch {
    return NextResponse.json({ marks: [], shared: false }, { status: 200 });
  }
}

export async function POST(req: Request) {
  if (!hasRedis && !devFallback) {
    return NextResponse.json({ error: 'storage' }, { status: 503 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad' }, { status: 400 });
  }
  const strokes = validateStrokes((body as { s?: unknown })?.s);
  if (!strokes) return NextResponse.json({ error: 'bad' }, { status: 400 });

  const mark: ResidueMark = { id: randomUUID().slice(0, 12), t: Date.now(), s: strokes };
  const who = visitorKey(req);

  try {
    if (hasRedis) {
      const [ok] = await redis([['SET', `residue:rl:${who}`, 1, 'NX', 'EX', RATE_SECONDS]]);
      if (ok !== 'OK') return NextResponse.json({ error: 'slow' }, { status: 429 });
      await redis([
        ['LPUSH', KEY, JSON.stringify(mark)],
        ['LTRIM', KEY, 0, RESIDUE_KEEP - 1],
      ]);
    } else {
      const last = memory.seen.get(who) ?? 0;
      // Short window in dev so the pad is easy to test.
      if (Date.now() - last < 5000) {
        return NextResponse.json({ error: 'slow' }, { status: 429 });
      }
      memory.seen.set(who, Date.now());
      memory.marks.unshift(JSON.stringify(mark));
      memory.marks.length = Math.min(memory.marks.length, RESIDUE_KEEP);
    }
    return NextResponse.json({ mark });
  } catch {
    return NextResponse.json({ error: 'storage' }, { status: 503 });
  }
}
