import { cached, num, orderly } from '@/lib/orderly';
import type { SymInfo } from '@/lib/trade';

// Aturan semua pasar (langkah harga/jumlah, minimum order, margin, funding) dalam satu permintaan.
type Row = Record<string, unknown>;

const get = cached<Record<string, SymInfo>>(10 * 60 * 1000, async () => {
  const j = await orderly<{ success: boolean; data?: { rows: Row[] } }>('/v1/public/info');
  if (!j.success || !j.data) throw new Error('no data');
  const out: Record<string, SymInfo> = {};
  for (const d of j.data.rows) {
    const base = String(d.symbol).split('_')[1];
    if (!base || out[base]) continue;
    out[base] = {
      tick: num(d.quote_tick),
      step: num(d.base_tick),
      min: num(d.base_min),
      max: num(d.base_max),
      minNotional: num(d.min_notional),
      mmr: num(d.base_mmr),
      imr: num(d.base_imr),
      imrFactor: num(d.imr_factor),
      capFunding: num(d.cap_funding),
      floorFunding: num(d.floor_funding),
      fundingHours: num(d.funding_period) || 8,
      liqFee: num(d.std_liquidation_fee),
    };
  }
  return out;
});

export async function GET() {
  try {
    return Response.json(await get('mainnet'), { headers: { 'cache-control': 'public, max-age=300' } });
  } catch {
    return Response.json({}, { status: 502 });
  }
}
