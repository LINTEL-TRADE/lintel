import { cached, num, orderly } from '@/lib/orderly';

// Likuidasi terbaru di seluruh Orderly (data publik). Alamat dan akun pedagang tidak diteruskan.
export type Liq = { s: string; side: 1 | -1; q: number; n: number; p: number; t: number };
type Row = { symbol: string; side: string; position_qty: string; notional: string; mark_price: string; timestamp: number };

const get = cached<Liq[]>(5000, async () => {
  const j = await orderly<{ success: boolean; data?: { rows: Row[] } }>('/v1/public/query', { type: 'liquidations', limit: 60 });
  if (!j.success || !j.data) throw new Error('no data');
  return j.data.rows
    .map((r) => ({ s: String(r.symbol).split('_')[1], side: (r.side === 'LONG' ? 1 : -1) as 1 | -1, q: num(r.position_qty), n: num(r.notional), p: num(r.mark_price), t: num(r.timestamp) }))
    .filter((r) => r.n > 0);
});

export async function GET() {
  try {
    return Response.json({ liqs: await get('all') }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ liqs: [] }, { status: 502 });
  }
}
