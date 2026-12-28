import type { Trade } from '@/lib/markets';

// Transaksi terbaru beberapa pasar besar + harga mark BTC dari Orderly (data publik).
// Disimpan sebentar di memori supaya banyak pengunjung tidak berarti banyak permintaan keluar.
const API = 'https://api.orderly.org/v1/public';
const MARKETS = ['BTC', 'ETH', 'SOL', 'HYPE'];
const TTL = 1500;

type Out = { trades: Trade[]; mark: number | null };

let cache: { at: number; out: Out } | null = null;
let pending: Promise<Out> | null = null;

async function get(path: string) {
  const r = await fetch(`${API}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  return r.json();
}

async function trades(m: string): Promise<Trade[]> {
  try {
    const j = await get(`/market_trades?symbol=PERP_${m}_USDC&limit=${m === 'BTC' ? 40 : 10}`);
    const rows: Record<string, unknown>[] = j?.data?.rows ?? [];
    return rows
      .map((x) => ({
        m,
        p: Number(x.executed_price),
        q: Number(x.executed_quantity),
        s: (x.side === 'BUY' ? 1 : -1) as 1 | -1,
        t: Number(x.executed_timestamp),
      }))
      .filter((x) => Number.isFinite(x.p) && x.p > 0);
  } catch {
    return [];
  }
}

async function mark(): Promise<number | null> {
  try {
    const j = await get('/futures/PERP_BTC_USDC');
    const n = Number(j?.data?.mark_price);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

async function load(): Promise<Out> {
  const [lists, m] = await Promise.all([Promise.all(MARKETS.map(trades)), mark()]);
  return { trades: lists.flat().sort((a, b) => b.t - a.t), mark: m };
}

export async function GET() {
  if (!cache || Date.now() - cache.at > TTL) {
    pending ??= load().finally(() => {
      pending = null;
    });
    try {
      cache = { at: Date.now(), out: await pending };
    } catch {
      if (!cache) return Response.json({ trades: [], mark: null }, { status: 502 });
    }
  }
  return Response.json(cache.out, { headers: { 'cache-control': 'no-store' } });
}
