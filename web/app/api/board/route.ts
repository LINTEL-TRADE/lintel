import { cached, orderly } from '@/lib/orderly';

// Papan peringkat mingguan pengguna LINTEL (broker "lintel"), dari Orderly.
// Orderly membatasi 10 permintaan per menit, jadi hasilnya disimpan 5 menit untuk semua pengunjung.
type Row = { address: string; perp_volume: number; realized_pnl: number; broker_fee: number };
export type BoardRow = { a: string; v: number; p: number };
export type Board = { rows: BoardRow[]; fees: number; start: string; end: string; at: number };

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Senin 00:00 UTC minggu ini sampai hari ini. */
function week() {
  const now = new Date();
  const day = (now.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day));
  return { start: ymd(start), end: ymd(now) };
}

const get = cached<Board>(5 * 60 * 1000, async (key) => {
  const { start, end } = week();
  const sort = key === 'p' ? 'descending_realized_pnl' : 'descending_perp_volume';
  const q = new URLSearchParams({ start_date: start, end_date: end, broker_id: 'lintel', sort, page: '1', size: '50', aggregateBy: 'address_per_builder' });
  const j = await orderly<{ success: boolean; data?: { rows: Row[] } }>(`/v1/broker/leaderboard/daily?${q}`);
  if (!j?.success) throw new Error('orderly');
  const rows = (j.data?.rows ?? []).filter((r) => r.perp_volume > 0);
  return {
    rows: rows.map((r) => ({ a: r.address, v: Number(r.perp_volume) || 0, p: Number(r.realized_pnl) || 0 })),
    fees: rows.reduce((s, r) => s + (Number(r.broker_fee) || 0), 0),
    start,
    end,
    at: Date.now(),
  };
});

export async function GET(req: Request) {
  const by = new URL(req.url).searchParams.get('by') === 'p' ? 'p' : 'v';
  try {
    return Response.json(await get(by), { headers: { 'cache-control': 'public, max-age=60' } });
  } catch {
    return Response.json({ rows: [], fees: 0, start: '', end: '', at: 0 }, { status: 502 });
  }
}
