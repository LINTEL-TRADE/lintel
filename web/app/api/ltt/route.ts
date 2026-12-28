import { okbUsd, sync, type LttTrade } from '@/lib/ltt-index';
import { TOKEN } from '@/lib/token';

// Data pasar $LTT: harga, statistik 24 jam, candle, dan transaksi terbaru (dari bonding curve di X Layer).
const TFS = [60, 300, 900, 3600, 14400];

export type LttCandle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type LttFeed = {
  price: number;
  priceUsd: number;
  okbUsd: number;
  change: number;
  volUsd: number;
  trades24: number;
  buys24: number;
  sells24: number;
  traders: number;
  mcapUsd: number;
  sold: number;
  candles: LttCandle[];
  trades: { t: number; s: 1 | -1; q: number; okb: number; p: number; a: string; tx: string; usd: number }[];
  at: number;
};

function candles(trades: LttTrade[], tf: number, k: number): LttCandle[] {
  const out: LttCandle[] = [];
  let cur: LttCandle | null = null;
  for (const x of trades) {
    const t = Math.floor(x.t / tf) * tf * 1000;
    const p = x.p * k;
    if (!cur || cur.t !== t) {
      // Candle kosong di antara transaksi diisi harga penutupan sebelumnya.
      if (cur) for (let g = cur.t + tf * 1000; g < t; g += tf * 1000) out.push({ t: g, o: cur.c, h: cur.c, l: cur.c, c: cur.c, v: 0 });
      const o: number = cur ? cur.c : p;
      cur = { t, o, h: Math.max(o, p), l: Math.min(o, p), c: p, v: 0 };
      out.push(cur);
    }
    cur.h = Math.max(cur.h, p);
    cur.l = Math.min(cur.l, p);
    cur.c = p;
    cur.v += x.okb * k; // volume dalam USD
  }
  return out.slice(-400);
}

export async function GET(req: Request) {
  const tf = Number(new URL(req.url).searchParams.get('tf')) || 60;
  if (!TFS.includes(tf)) return Response.json({ error: 'bad tf' }, { status: 400 });
  try {
    const [s, okb] = await Promise.all([sync(), okbUsd()]);
    const tr = s.trades;
    const last = tr[tr.length - 1];
    const now = Date.now() / 1000;
    const day = tr.filter((x) => x.t >= now - 86400);
    const ref = tr.find((x) => x.t >= now - 86400) ?? tr[0];
    const price = last?.p ?? 0;
    const body: LttFeed = {
      price,
      priceUsd: price * okb,
      okbUsd: okb,
      change: ref && ref.p ? ((price - ref.p) / ref.p) * 100 : 0,
      volUsd: day.reduce((a, x) => a + x.okb, 0) * okb,
      trades24: day.length,
      buys24: day.filter((x) => x.s === 1).length,
      sells24: day.filter((x) => x.s === -1).length,
      traders: new Set(tr.map((x) => x.w ?? x.a)).size,
      mcapUsd: price * okb * TOKEN.supply,
      sold: s.sold,
      candles: candles(tr, tf, okb),
      trades: tr
        .slice(-80)
        .reverse()
        .map((x) => ({ t: x.t, s: x.s, q: x.q, okb: x.okb, p: x.p, a: x.w ?? x.a, tx: x.tx, usd: x.okb * okb })),
      at: Date.now(),
    };
    return Response.json(body, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || 'unavailable' }, { status: 502 });
  }
}
