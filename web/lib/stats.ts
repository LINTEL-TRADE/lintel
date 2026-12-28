import type { Practice } from './practice';

// Angka ringkasan akun latihan untuk halaman Portfolio.
export function stats(st: Practice) {
  const wins = st.closed.filter((c) => c.pnl > 0).length;
  const realized = st.closed.reduce((a, c) => a + c.pnl, 0);
  const volume = st.fills.reduce((a, f) => a + f.qty * f.price, 0);
  const fees = st.fills.reduce((a, f) => a + f.fee, 0);
  const best = st.closed.reduce<Practice['closed'][number] | null>((b, c) => (!b || c.pnl > b.pnl ? c : b), null);
  const worst = st.closed.reduce<Practice['closed'][number] | null>((b, c) => (!b || c.pnl < b.pnl ? c : b), null);
  return { trades: st.closed.length, winRate: st.closed.length ? wins / st.closed.length : 0, realized, volume, fees, best, worst };
}

/** Titik kurva ekuitas dari saldo awal + hasil tiap posisi yang ditutup (urut waktu). */
export function curve(st: Practice, start: number, now: number, equity: number): [number, number][] {
  const pts: [number, number][] = [[st.start, start]];
  let v = start;
  for (const c of [...st.closed].reverse()) {
    v += c.pnl;
    pts.push([c.t1, v]);
  }
  pts.push([now, equity]);
  return pts;
}

/** Untung/rugi per hari (kunci YYYY-MM-DD, waktu lokal). */
export function daily(st: Practice): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of st.closed) {
    const d = new Date(c.t1);
    const k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    m.set(k, (m.get(k) ?? 0) + c.pnl);
  }
  return m;
}
