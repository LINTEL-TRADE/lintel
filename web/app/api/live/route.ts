import type { Live, Market } from '@/lib/markets';
import { API } from '@/lib/orderly';

// Data publik Orderly + nomor blok X Layer. Disimpan sebentar di memori supaya
// banyak pengunjung tidak berarti banyak permintaan keluar.
const RPC = 'https://rpc.xlayer.tech';
const TTL = 4000;

let cache: Live | null = null;
let pending: Promise<Live> | null = null;

async function markets(): Promise<{ markets: Market[]; count: number }> {
  const r = await fetch(`${API}/v1/public/futures`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  const j = await r.json();
  const rows: Record<string, unknown>[] = j?.data?.rows ?? [];
  const out: Market[] = [];
  const seen = new Set<string>();
  for (const x of rows) {
    if (x.status !== 'ACTIVE') continue;
    const s = String(x.symbol).split('_')[1];
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push({
      s,
      p: Number(x.mark_price),
      o: Number(x['24h_open']),
      h: Number(x['24h_high']),
      l: Number(x['24h_low']),
      v: Number(x['24h_amount']),
      f: Number(x.est_funding_rate),
      i: Number(x.open_interest) || 0,
    });
  }
  return { markets: out, count: out.length };
}

/** Nomor blok dan harga gas X Layer dalam satu panggilan RPC (batch). */
async function chain(): Promise<{ block: number | null; gas: number | null }> {
  try {
    const r = await fetch(RPC, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '[{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]},{"jsonrpc":"2.0","id":2,"method":"eth_gasPrice","params":[]}]',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const j: { id: number; result?: string }[] = await r.json();
    const val = (id: number) => {
      const n = parseInt(j.find((x) => x.id === id)?.result ?? '', 16);
      return Number.isFinite(n) ? n : null;
    };
    const wei = val(2);
    return { block: val(1), gas: wei === null ? null : wei / 1e9 };
  } catch {
    return { block: null, gas: null };
  }
}

async function load(): Promise<Live> {
  const [m, c] = await Promise.all([markets(), chain()]);
  return { ...m, ...c, at: Date.now() };
}

export async function GET() {
  if (!cache || Date.now() - cache.at > TTL) {
    pending ??= load().finally(() => {
      pending = null;
    });
    try {
      cache = await pending;
    } catch {
      if (!cache) return Response.json({ markets: [], count: 0, block: null, gas: null, at: 0 }, { status: 502 });
    }
  }
  return Response.json(cache, { headers: { 'cache-control': 'no-store' } });
}
