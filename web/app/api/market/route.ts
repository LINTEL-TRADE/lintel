import { cached, cleanBase, num, orderly, perp } from '@/lib/orderly';
import type { MarketDetail } from '@/lib/trade';

// Order book, transaksi terbaru dan info pasar dalam satu permintaan publik Orderly.
type Level = { price: string; quantity: string };
type Raw = {
  success: boolean;
  data?: {
    market_info: Record<string, string | number>;
    orderbook: { asks: Level[]; bids: Level[] };
    recent_trades: { side: string; executed_price: string; executed_quantity: string; executed_timestamp: number }[];
    funding_history?: { funding_rate: string; funding_rate_timestamp: number }[];
  };
};

const get = cached<MarketDetail>(900, async (key) => {
  const base = key;
  const j = await orderly<Raw>('/v1/public/query', { type: 'marketDetail', symbol: perp(base), max_level: 30 });
  if (!j.success || !j.data) throw new Error('no data');
  const m = j.data.market_info;
  const lv = (x: Level): [number, number] => [num(x.price), num(x.quantity)];
  return {
    s: base,
    mark: num(m.mark_price),
    index: num(m.index_price),
    funding: num(m.est_funding_rate),
    next: num(m.next_funding_time),
    oi: num(m.open_interest),
    high: num(m['24h_high']),
    low: num(m['24h_low']),
    asks: j.data.orderbook.asks.map(lv),
    bids: j.data.orderbook.bids.map(lv),
    // Hanya harga, jumlah, arah dan waktu. Alamat dan akun pedagang tidak diteruskan.
    trades: j.data.recent_trades.map((t) => ({
      p: num(t.executed_price),
      q: num(t.executed_quantity),
      s: t.side === 'BUY' ? 1 : -1,
      t: num(t.executed_timestamp),
    })),
    fund: (j.data.funding_history ?? []).map((f) => ({ r: num(f.funding_rate), t: num(f.funding_rate_timestamp) })),
    at: Date.now(),
  };
});

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const base = cleanBase(q.get('s'));
  if (!base) return Response.json({ error: 'bad symbol' }, { status: 400 });
  try {
    return Response.json(await get(base), { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 502 });
  }
}
