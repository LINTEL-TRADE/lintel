export type Market = {
  s: string; // base symbol, e.g. BTC
  p: number; // mark price
  o: number; // 24h open
  h: number; // 24h high
  l: number; // 24h low
  v: number; // 24h volume in USDC
  f: number; // estimated funding rate (8h)
  i: number; // open interest (base units)
};

export type Live = { markets: Market[]; count: number; block: number | null; gas: number | null; at: number };

export type Trade = { m: string; p: number; q: number; s: 1 | -1; t: number };

export const STOCKS = ['NVDA', 'TSLA', 'AAPL', 'GOOGL', 'MSFT', 'META', 'AMZN', 'COIN', 'MSTR', 'PLTR', 'SPX500', 'NAS100'];
export const COMMODITIES = ['XAU', 'XAG', 'CL', 'NATGAS', 'COPPER'];
const NOT_CRYPTO = new Set([...STOCKS, ...COMMODITIES]);
export const CRYPTO = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'OKB', 'HYPE', 'DOGE', 'ZEC', 'SUI', 'LINK', 'AVAX'];
export const TICKER = ['BTC', 'ETH', 'SOL', 'OKB', 'XRP', 'BNB', 'NVDA', 'TSLA', 'XAU', 'HYPE', 'DOGE', 'SPX500', 'ZEC', 'XAG', 'SUI', 'MSTR'];

export const NAMES: Record<string, string> = {
  BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP', BNB: 'BNB', OKB: 'OKB', HYPE: 'Hyperliquid',
  DOGE: 'Dogecoin', ZEC: 'Zcash', SUI: 'Sui', LINK: 'Chainlink', AVAX: 'Avalanche', NVDA: 'Nvidia', TSLA: 'Tesla',
  AAPL: 'Apple', GOOGL: 'Alphabet', MSFT: 'Microsoft', META: 'Meta', AMZN: 'Amazon', COIN: 'Coinbase',
  MSTR: 'Strategy', PLTR: 'Palantir', SPX500: 'S&P 500', NAS100: 'Nasdaq 100', XAU: 'Gold', XAG: 'Silver',
  CL: 'Crude oil', NATGAS: 'Natural gas', COPPER: 'Copper', FET: 'Fetch.ai', PUMP: 'Pump.fun',
};

const SVG = new Set(['BTC', 'ETH', 'SOL', 'USDC', 'USDG']);
// Diunduh dari CDN Orderly dan disimpan sendiri (izin pemilik 27-12-2026).
const PNG = new Set(['OKB', 'XRP', 'BNB', 'NVDA', 'TSLA', 'XAU', 'HYPE', 'DOGE', 'SPX500', 'ZEC', 'XAG', 'SUI', 'GOOGL', 'NAS100', 'CL', 'LINK', 'AVAX', 'FET', 'PUMP', 'ORDER']);

/** Logo asli: file lokal bila ada, selain itu dari CDN Orderly (pasar yang jarang tampil). */
export function logoFor(base: string): string {
  if (SVG.has(base)) return `/logos/${base.toLowerCase()}.svg`;
  if (PNG.has(base)) return `/logos/${base.toLowerCase()}.png`;
  return `https://oss.orderly.network/static/symbol_logo/${base}.png`;
}

export const XLAYER_LOGO = '/logos/xlayer.png';

export function change(m: Market): number {
  return m.o > 0 ? ((m.p - m.o) / m.o) * 100 : 0;
}

export function pick(all: Market[], tab: 'top' | 'crypto' | 'stocks' | 'commod', n = 8): Market[] {
  const by = new Map(all.map((m) => [m.s, m]));
  if (tab === 'top') return [...all].sort((a, b) => b.v - a.v).slice(0, n);
  const list = tab === 'crypto' ? CRYPTO : tab === 'stocks' ? STOCKS : COMMODITIES;
  return list.map((s) => by.get(s)).filter((m): m is Market => !!m && !(tab === 'crypto' && NOT_CRYPTO.has(m.s))).slice(0, n);
}
