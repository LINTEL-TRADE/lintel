// Harga BTC per jam, 72 jam terakhir, untuk simulasi long/short di beranda.
const TTL = 60_000;
let cache: { t: number[]; c: number[]; at: number } | null = null;

export async function GET() {
  if (!cache || Date.now() - cache.at > TTL) {
    try {
      const to = Math.floor(Date.now() / 1000);
      const url = `https://api.orderly.org/v1/tv/history?symbol=PERP_BTC_USDC&resolution=60&from=${to - 72 * 3600}&to=${to}`;
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      if (j?.s === 'ok' && Array.isArray(j.c) && j.c.length > 8) cache = { t: j.t, c: j.c, at: Date.now() };
    } catch {}
  }
  if (!cache) return Response.json({ t: [], c: [] }, { status: 502 });
  return Response.json({ t: cache.t, c: cache.c }, { headers: { 'cache-control': 'no-store' } });
}
