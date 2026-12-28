// Pembantu sisi server untuk API publik Orderly (tanpa kunci).
export const API = 'https://api.orderly.org';

const SYM = /^[A-Z0-9]{1,16}$/;
export const perp = (base: string) => `PERP_${base}_USDC`;

/** Simbol dari query string, hanya huruf besar dan angka; selain itu null. */
export function cleanBase(v: string | null | undefined): string | null {
  const s = (v ?? '').toUpperCase();
  return SYM.test(s) ? s : null;
}

export async function orderly<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  return (await r.json()) as T;
}

/**
 * Cache kecil di memori per kunci. Permintaan yang sedang berjalan dibagi,
 * jadi banyak pengunjung pada pasar yang sama = satu permintaan keluar.
 */
export function cached<T>(ttl: number, load: (key: string) => Promise<T>, max = 300) {
  const hit = new Map<string, { at: number; v: T }>();
  const busy = new Map<string, Promise<T>>();
  return async (key: string): Promise<T> => {
    const c = hit.get(key);
    if (c && Date.now() - c.at < ttl) return c.v;
    let p = busy.get(key);
    if (!p) {
      p = load(key).finally(() => busy.delete(key));
      busy.set(key, p);
    }
    try {
      const v = await p;
      hit.delete(key);
      hit.set(key, { at: Date.now(), v });
      if (hit.size > max) hit.delete(hit.keys().next().value as string);
      return v;
    } catch (e) {
      if (c) return c.v;
      throw e;
    }
  };
}

export const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
