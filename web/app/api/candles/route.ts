import { cached, cleanBase, orderly, perp } from '@/lib/orderly';
import { RES, type Candle, type ResKey } from '@/lib/trade';

// Lilin harga dari Orderly. 4 jam tidak disediakan, jadi dirakit dari 4 lilin 1 jam.
const COUNT = 400;
type Raw = { s: string; t?: number[]; o?: number[]; h?: number[]; l?: number[]; c?: number[]; v?: number[] };

async function fetchRaw(base: string, r: string, sec: number, count: number): Promise<Candle[]> {
  const to = Math.floor(Date.now() / 1000);
  const q = new URLSearchParams({ symbol: perp(base), resolution: r, from: String(to - sec * count), to: String(to), countback: String(count) });
  const j = await orderly<Raw>(`/v1/tv/history?${q}`);
  if (j.s !== 'ok' || !j.t) return [];
  return j.t.map((t, i) => ({ t: t * 1000, o: j.o![i], h: j.h![i], l: j.l![i], c: j.c![i], v: j.v![i] }));
}

function group(c: Candle[], ms: number): Candle[] {
  const out: Candle[] = [];
  for (const x of c) {
    const t = Math.floor(x.t / ms) * ms;
    const last = out[out.length - 1];
    if (last && last.t === t) {
      last.h = Math.max(last.h, x.h);
      last.l = Math.min(last.l, x.l);
      last.c = x.c;
      last.v += x.v;
    } else out.push({ ...x, t });
  }
  return out;
}

const get = cached<Candle[]>(15000, async (key) => {
  const [base, r] = key.split(':') as [string, string];
  if (r === '240') return group(await fetchRaw(base, '60', 3600, 1000), 14400 * 1000);
  const sec = RES.find((x) => x.k === r)!.sec;
  return fetchRaw(base, r, sec, COUNT);
});

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const base = cleanBase(p.get('s'));
  const r = p.get('r') as ResKey | null;
  if (!base || !r || !RES.some((x) => x.k === r)) return Response.json({ error: 'bad request' }, { status: 400 });
  try {
    return Response.json({ candles: await get(`${base}:${r}`) }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ candles: [] }, { status: 502 });
  }
}
