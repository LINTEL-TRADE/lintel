// Tipe dan hitungan halaman Trade (dipakai server dan browser).
export type Level = [number, number];
export type Fill = { p: number; q: number; s: 1 | -1; t: number };

export type MarketDetail = {
  s: string;
  mark: number;
  index: number;
  funding: number;
  next: number;
  oi: number;
  high: number;
  low: number;
  asks: Level[];
  bids: Level[];
  trades: Fill[];
  fund: { r: number; t: number }[];
  at: number;
};

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type SymInfo = {
  tick: number;
  step: number;
  min: number;
  max: number;
  minNotional: number;
  mmr: number;
  imr: number;
  imrFactor: number;
  capFunding: number;
  floorFunding: number;
  fundingHours: number;
  liqFee: number;
};

export const RES = [
  { k: '1', label: '1m', sec: 60 },
  { k: '5', label: '5m', sec: 300 },
  { k: '15', label: '15m', sec: 900 },
  { k: '30', label: '30m', sec: 1800 },
  { k: '60', label: '1h', sec: 3600 },
  { k: '240', label: '4h', sec: 14400 },
  { k: '1D', label: '1D', sec: 86400 },
  { k: '1W', label: '1W', sec: 604800 },
  { k: '1M', label: '1M', sec: 2592000 },
] as const;
export type ResKey = (typeof RES)[number]['k'];
export const resSec = (k: ResKey) => RES.find((r) => r.k === k)!.sec;

export const FEES = { taker: 0.0006, maker: 0.0002 };
export const MAX_LEV = 20;

/** Jumlah angka di belakang koma dari ukuran langkah (0.1 -> 1, 0.00001 -> 5). */
export function decimals(step: number): number {
  if (!(step > 0) || step >= 1) return 0;
  return Math.min(8, Math.round(-Math.log10(step)));
}

export function fmtFixed(n: number, d: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Rumus margin pemeliharaan Orderly: naik pelan untuk posisi yang sangat besar. */
export function mmrFor(info: SymInfo, notional: number): number {
  const grow = info.imr > 0 ? (info.mmr / info.imr) * info.imrFactor * Math.pow(Math.abs(notional), 0.8) : 0;
  return Math.max(info.mmr, grow);
}

/**
 * Perkiraan harga likuidasi bila margin posisi ini satu-satunya jaminan.
 * Long:  M + Q(P - E) = mmr * Q * P   ->  P = (E - M/Q) / (1 - mmr)
 * Short: M + Q(E - P) = mmr * Q * P   ->  P = (E + M/Q) / (1 + mmr)
 */
export function liqPrice(side: 1 | -1, entry: number, qty: number, margin: number, mmr: number): number | null {
  if (!(entry > 0 && qty > 0 && margin > 0)) return null;
  const p = side === 1 ? (entry - margin / qty) / (1 - mmr) : (entry + margin / qty) / (1 + mmr);
  return p > 0 ? p : null;
}
