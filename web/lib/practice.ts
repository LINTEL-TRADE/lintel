'use client';

import { useSyncExternalStore } from 'react';
import { FEES, liqPrice, mmrFor, type Level, type SymInfo } from './trade';

/*
 * Mode Latihan: saldo mainan, harga asli dari Orderly.
 * Satu posisi bersih per pasar (seperti Orderly). Disimpan di browser pengguna saja.
 */
export type Side = 1 | -1;
export type Mode = 'cross' | 'isolated';
export type OrdType = 'limit' | 'stop' | 'stoplimit' | 'trail';
export type Tif = 'GTC' | 'IOC' | 'FOK' | 'POST';
export type Why = 'market' | 'limit' | 'stop' | 'trail' | 'tp' | 'sl' | 'liq' | 'close';

export type Pos = { s: string; side: Side; qty: number; entry: number; lev: number; mode: Mode; margin: number; tp?: number; sl?: number; t: number };
export type Ord = {
  id: string;
  s: string;
  side: Side;
  type: OrdType;
  qty: number;
  price?: number;
  trigger?: number;
  trail?: number;
  peak?: number;
  tif: Tif;
  reduce: boolean;
  lev: number;
  mode: Mode;
  tp?: number;
  sl?: number;
  t: number;
};
export type Fill = { id: string; s: string; side: Side; qty: number; price: number; fee: number; pnl: number; maker: boolean; why: Why; t: number };
export type Closed = { id: string; s: string; side: Side; qty: number; entry: number; exit: number; pnl: number; lev: number; t0: number; t1: number; why: Why; note?: string; tag?: string };
export type FundPay = { s: string; amt: number; rate: number; t: number };
export type Practice = {
  v: 1;
  on: boolean;
  bal: number;
  pos: Pos[];
  ord: Ord[];
  fills: Fill[];
  closed: Closed[];
  funding: FundPay[];
  lastFund: number;
  start: number;
};
export type Event = { kind: 'fill' | 'rest' | 'cancel' | 'reject' | 'tp' | 'sl' | 'liq' | 'funding'; s: string; text: string; vars?: Record<string, number | string> };

export const START_BAL = 10000;
const KEY = 'lintel.practice';
const EPS = 1e-9;

const fresh = (): Practice => ({ v: 1, on: true, bal: START_BAL, pos: [], ord: [], fills: [], closed: [], funding: [], lastFund: 0, start: Date.now() });

let state: Practice = fresh();
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Practice;
      if (p && p.v === 1) state = { ...fresh(), ...p };
    }
  } catch {}
}

export function setPractice(next: Practice) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...next, fills: next.fills.slice(0, 300), closed: next.closed.slice(0, 500) }));
  } catch {}
  subs.forEach((f) => f());
}

export function getPractice() {
  load();
  return state;
}

// Snapshot server tanpa waktu, supaya HTML server dan browser sama saat hidrasi.
const SERVER: Practice = { ...fresh(), start: 0 };
export function usePractice(): Practice {
  return useSyncExternalStore(
    (f) => {
      load();
      subs.add(f);
      return () => subs.delete(f);
    },
    getPractice,
    () => SERVER,
  );
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const upnl = (p: Pos, mark: number) => p.side * p.qty * (mark - p.entry);

export type Prices = Record<string, number>;
export type Infos = Record<string, SymInfo>;
const mmrOf = (infos: Infos, s: string, notional: number) => (infos[s] ? mmrFor(infos[s], notional) : 0.02);

/** Angka akun: nilai akun, jaminan bebas, rasio margin. */
export function account(st: Practice, px: Prices, infos: Infos) {
  let crossU = 0;
  let crossIM = 0;
  let crossMM = 0;
  let iso = 0;
  for (const p of st.pos) {
    const m = px[p.s] ?? p.entry;
    const n = p.qty * m;
    if (p.mode === 'cross') {
      crossU += upnl(p, m);
      crossIM += n / p.lev;
      crossMM += n * mmrOf(infos, p.s, n);
    } else iso += p.margin + upnl(p, m);
  }
  let reserved = 0;
  for (const o of st.ord) if (!o.reduce && o.type !== 'trail') reserved += (o.qty * (o.price ?? o.trigger ?? px[o.s] ?? 0)) / o.lev;
  const crossEq = st.bal + crossU;
  return {
    equity: crossEq + iso,
    crossEq,
    upnl: crossU + st.pos.filter((p) => p.mode === 'isolated').reduce((a, p) => a + upnl(p, px[p.s] ?? p.entry), 0),
    free: Math.max(0, crossEq - crossIM - reserved),
    ratio: crossEq > 0 ? crossMM / crossEq : 0,
    crossMM,
  };
}

/** Perkiraan harga likuidasi posisi (cross memakai jaminan akun, isolated memakai marginnya sendiri). */
export function posLiq(st: Practice, p: Pos, px: Prices, infos: Infos): number | null {
  const m = px[p.s] ?? p.entry;
  const mmr = mmrOf(infos, p.s, p.qty * m);
  if (p.mode === 'isolated') return liqPrice(p.side, p.entry, p.qty, p.margin, mmr);
  let other = st.bal;
  for (const q of st.pos) {
    if (q === p || q.mode !== 'cross') continue;
    const qm = px[q.s] ?? q.entry;
    other += upnl(q, qm) - q.qty * qm * mmrOf(infos, q.s, q.qty * qm);
  }
  return liqPrice(p.side, p.entry, p.qty, Math.max(other, 0), mmr);
}

/** Isi order pasar dengan menyusuri buku order asli (harga rata-rata sesuai kedalaman). */
export function walk(levels: Level[], qty: number, limit?: number, side: Side = 1): { qty: number; avg: number } {
  let left = qty;
  let cost = 0;
  for (const [p, q] of levels) {
    if (limit !== undefined && (side === 1 ? p > limit + EPS : p < limit - EPS)) break;
    const take = Math.min(left, q);
    cost += take * p;
    left -= take;
    if (left <= EPS) break;
  }
  const filled = qty - Math.max(0, left);
  return { qty: filled, avg: filled > 0 ? cost / filled : 0 };
}

type FillIn = { s: string; side: Side; qty: number; price: number; maker: boolean; why: Why; lev: number; mode: Mode; reduce?: boolean; tp?: number; sl?: number };

/** Terapkan satu pengisian ke posisi: tambah, kurangi, tutup atau balik arah. */
export function applyFill(st: Practice, f: FillIn, now: number): Practice {
  const next: Practice = { ...st, pos: st.pos.map((p) => ({ ...p })), fills: st.fills.slice(), closed: st.closed.slice() };
  const fee = f.qty * f.price * (f.maker ? FEES.maker : FEES.taker);
  next.bal -= fee;
  let left = f.qty;
  let realized = 0;
  const i = next.pos.findIndex((p) => p.s === f.s);
  const p = i >= 0 ? next.pos[i] : null;

  if (p && p.side !== f.side) {
    const close = Math.min(left, p.qty);
    realized = p.side * close * (f.price - p.entry);
    const share = close / p.qty;
    if (p.mode === 'isolated') {
      const rel = p.margin * share;
      // Isolated tidak bisa rugi melebihi marginnya.
      next.bal += Math.max(0, rel + realized);
      p.margin -= rel;
    } else next.bal += realized;
    next.closed.unshift({ id: uid(), s: p.s, side: p.side, qty: close, entry: p.entry, exit: f.price, pnl: realized, lev: p.lev, t0: p.t, t1: now, why: f.why });
    p.qty -= close;
    left -= close;
    if (p.qty <= EPS) next.pos.splice(i, 1);
  }

  if (left > EPS && !f.reduce) {
    const n = left * f.price;
    const cur = next.pos.find((q) => q.s === f.s);
    if (cur) {
      cur.entry = (cur.entry * cur.qty + f.price * left) / (cur.qty + left);
      cur.qty += left;
      if (cur.mode === 'isolated') {
        cur.margin += n / cur.lev;
        next.bal -= n / cur.lev;
      }
      if (f.tp !== undefined) cur.tp = f.tp;
      if (f.sl !== undefined) cur.sl = f.sl;
    } else {
      const margin = f.mode === 'isolated' ? n / f.lev : 0;
      next.bal -= margin;
      next.pos.push({ s: f.s, side: f.side, qty: left, entry: f.price, lev: f.lev, mode: f.mode, margin, tp: f.tp, sl: f.sl, t: now });
    }
  }
  next.fills.unshift({ id: uid(), s: f.s, side: f.side, qty: f.qty, price: f.price, fee, pnl: realized, maker: f.maker, why: f.why, t: now });
  if (next.bal < 0) next.bal = 0;
  return next;
}

export type Ctx = { px: Prices; infos: Infos; rates?: Record<string, number>; book?: { s: string; asks: Level[]; bids: Level[] } | null; now: number };
export type NewOrder = Omit<Ord, 'id' | 't' | 'peak'> & { market?: boolean };

/** Kirim order latihan. Mengembalikan keadaan baru + pesan untuk notifikasi. */
export function place(st: Practice, o: NewOrder, c: Ctx): { st: Practice; ev: Event[] } {
  const info = c.infos[o.s];
  const mark = c.px[o.s];
  const ev: Event[] = [];
  if (!mark || !(o.qty > 0)) return { st, ev: [{ kind: 'reject', s: o.s, text: 'pe.noprice' }] };
  const pos = st.pos.find((p) => p.s === o.s);
  if (o.reduce && (!pos || pos.side === o.side)) return { st, ev: [{ kind: 'reject', s: o.s, text: 'pe.reduce' }] };
  const qty = o.reduce && pos ? Math.min(o.qty, pos.qty) : o.qty;
  const refPx = o.price ?? o.trigger ?? mark;
  if (info && qty * refPx < info.minNotional - EPS && !o.reduce) return { st, ev: [{ kind: 'reject', s: o.s, text: 'tr.min', vars: { n: info.minNotional } }] };
  if (!o.reduce) {
    const acc = account(st, c.px, c.infos);
    const need = (qty * refPx) / o.lev + qty * refPx * FEES.taker;
    const sameSide = pos && pos.side === o.side;
    const avail = o.mode === 'isolated' ? st.bal : acc.free;
    if (need > avail + EPS && (sameSide || !pos)) return { st, ev: [{ kind: 'reject', s: o.s, text: 'pe.bal' }] };
  }

  const book = c.book?.s === o.s ? c.book : null;
  const levels = o.side === 1 ? book?.asks : book?.bids;
  const take = (limit?: number) => (levels?.length ? walk(levels, qty, limit, o.side) : limit === undefined || (o.side === 1 ? mark <= limit : mark >= limit) ? { qty, avg: mark } : { qty: 0, avg: 0 });
  const fill = (q: number, price: number, maker: boolean, why: Why, s0: Practice) =>
    applyFill(s0, { s: o.s, side: o.side, qty: q, price, maker, why, lev: o.lev, mode: o.mode, reduce: o.reduce, tp: o.tp, sl: o.sl }, c.now);

  if (o.market) {
    const r = take();
    if (r.qty <= EPS) return { st, ev: [{ kind: 'reject', s: o.s, text: 'pe.noliq' }] };
    ev.push({ kind: 'fill', s: o.s, text: 'pe.filled', vars: { side: o.side, q: r.qty, p: r.avg } });
    return { st: fill(r.qty, r.avg, false, 'market', st), ev };
  }

  const rest = (q: number, s0: Practice): Practice => ({
    ...s0,
    ord: [{ ...o, qty: q, id: uid(), t: c.now, peak: o.type === 'trail' ? mark : undefined }, ...s0.ord],
  });

  if (o.type === 'limit' && o.price) {
    const best = levels?.[0]?.[0] ?? mark;
    const crosses = o.side === 1 ? o.price >= best : o.price <= best;
    if (!crosses) {
      if (o.tif === 'IOC' || o.tif === 'FOK') return { st, ev: [{ kind: 'cancel', s: o.s, text: 'pe.ioc', vars: { tif: o.tif } }] };
      ev.push({ kind: 'rest', s: o.s, text: 'pe.rest', vars: { side: o.side, q: qty, p: o.price } });
      return { st: rest(qty, st), ev };
    }
    if (o.tif === 'POST') return { st, ev: [{ kind: 'reject', s: o.s, text: 'pe.post' }] };
    const r = take(o.price);
    if (o.tif === 'FOK' && r.qty < qty - EPS) return { st, ev: [{ kind: 'cancel', s: o.s, text: 'pe.fok' }] };
    let next = r.qty > EPS ? fill(r.qty, r.avg, false, 'limit', st) : st;
    if (r.qty > EPS) ev.push({ kind: 'fill', s: o.s, text: 'pe.filled', vars: { side: o.side, q: r.qty, p: r.avg } });
    const leftQ = qty - r.qty;
    if (leftQ > EPS && o.tif === 'GTC') {
      next = rest(leftQ, next);
      ev.push({ kind: 'rest', s: o.s, text: 'pe.rest', vars: { side: o.side, q: leftQ, p: o.price } });
    }
    return { st: next, ev };
  }

  ev.push({ kind: 'rest', s: o.s, text: o.type === 'trail' ? 'pe.trail' : 'pe.stop', vars: { side: o.side, q: qty, p: o.trigger ?? 0, n: o.trail ?? 0 } });
  return { st: rest(qty, st), ev };
}

/** Satu putaran mesin: order bersyarat, TP/SL, likuidasi, funding. Dipanggil tiap harga baru. */
export function tick(st: Practice, c: Ctx): { st: Practice; ev: Event[] } {
  let next = st;
  const ev: Event[] = [];
  const keep: Ord[] = [];
  const fires: { o: Ord; price: number; maker: boolean; why: Why }[] = [];

  for (const raw of st.ord) {
    const m = c.px[raw.s];
    if (!m) {
      keep.push(raw);
      continue;
    }
    const o = { ...raw };
    const pos = next.pos.find((p) => p.s === o.s);
    if (o.reduce && (!pos || pos.side === o.side)) {
      ev.push({ kind: 'cancel', s: o.s, text: 'pe.rcancel' });
      continue;
    }
    if (o.type === 'limit' && o.price) {
      if (o.side === 1 ? m <= o.price : m >= o.price) fires.push({ o, price: o.price, maker: true, why: 'limit' });
      else keep.push(o);
    } else if ((o.type === 'stop' || o.type === 'stoplimit') && o.trigger) {
      if (o.side === 1 ? m >= o.trigger : m <= o.trigger) {
        if (o.type === 'stop') fires.push({ o, price: m, maker: false, why: 'stop' });
        else keep.push({ ...o, type: 'limit', trigger: undefined });
      } else keep.push(o);
    } else if (o.type === 'trail' && o.trail) {
      const peak = o.side === -1 ? Math.max(o.peak ?? m, m) : Math.min(o.peak ?? m, m);
      const hit = o.side === -1 ? m <= peak * (1 - o.trail / 100) : m >= peak * (1 + o.trail / 100);
      if (hit) fires.push({ o, price: m, maker: false, why: 'trail' });
      else keep.push({ ...o, peak });
    } else keep.push(o);
  }
  if (fires.length || keep.length !== st.ord.length || keep.some((o, i) => o !== st.ord[i])) next = { ...next, ord: keep };
  for (const f of fires) {
    const pos = next.pos.find((p) => p.s === f.o.s);
    const qty = f.o.reduce && pos ? Math.min(f.o.qty, pos.qty) : f.o.qty;
    next = applyFill(next, { s: f.o.s, side: f.o.side, qty, price: f.price, maker: f.maker, why: f.why, lev: f.o.lev, mode: f.o.mode, reduce: f.o.reduce, tp: f.o.tp, sl: f.o.sl }, c.now);
    ev.push({ kind: 'fill', s: f.o.s, text: 'pe.filled', vars: { side: f.o.side, q: qty, p: f.price } });
  }

  // TP / SL memakai harga mark.
  for (const p of next.pos.slice()) {
    const m = c.px[p.s];
    if (!m) continue;
    const tpHit = p.tp && (p.side === 1 ? m >= p.tp : m <= p.tp);
    const slHit = p.sl && (p.side === 1 ? m <= p.sl : m >= p.sl);
    if (tpHit || slHit) {
      next = applyFill(next, { s: p.s, side: (-p.side) as Side, qty: p.qty, price: m, maker: false, why: tpHit ? 'tp' : 'sl', lev: p.lev, mode: p.mode, reduce: true }, c.now);
      ev.push({ kind: tpHit ? 'tp' : 'sl', s: p.s, text: tpHit ? 'pe.tp' : 'pe.sl', vars: { p: m } });
    }
  }

  // Likuidasi: isolated per posisi, cross untuk seluruh posisi cross.
  for (const p of next.pos.slice()) {
    if (p.mode !== 'isolated') continue;
    const m = c.px[p.s];
    if (!m) continue;
    if (p.margin + upnl(p, m) <= p.qty * m * mmrOf(c.infos, p.s, p.qty * m)) {
      next = { ...next, pos: next.pos.filter((q) => q !== p), closed: [{ id: uid(), s: p.s, side: p.side, qty: p.qty, entry: p.entry, exit: m, pnl: -p.margin, lev: p.lev, t0: p.t, t1: c.now, why: 'liq' as Why }, ...next.closed] };
      ev.push({ kind: 'liq', s: p.s, text: 'pe.liq', vars: { p: m } });
    }
  }
  const acc = account(next, c.px, c.infos);
  if (next.pos.some((p) => p.mode === 'cross') && acc.crossEq <= acc.crossMM) {
    for (const p of next.pos.filter((q) => q.mode === 'cross')) {
      const m = c.px[p.s] ?? p.entry;
      next = applyFill(next, { s: p.s, side: (-p.side) as Side, qty: p.qty, price: m, maker: false, why: 'liq', lev: p.lev, mode: 'cross', reduce: true }, c.now);
      ev.push({ kind: 'liq', s: p.s, text: 'pe.liq', vars: { p: m } });
    }
    next = { ...next, ord: next.ord.filter((o) => !o.reduce) };
  }

  // Funding tiap 8 jam (00:00, 08:00, 16:00 UTC) dengan tarif perkiraan Orderly.
  const H8 = 8 * 3600 * 1000;
  const slot = Math.floor(c.now / H8) * H8;
  if (!next.lastFund) next = { ...next, lastFund: slot };
  else if (slot > next.lastFund) {
    const pays: FundPay[] = [];
    let bal = next.bal;
    for (const p of next.pos) {
      const m = c.px[p.s];
      const r = c.rates?.[p.s];
      if (!m || r === undefined) continue;
      const amt = -p.side * p.qty * m * r;
      bal += amt;
      pays.push({ s: p.s, amt, rate: r, t: slot });
    }
    next = { ...next, bal: Math.max(0, bal), lastFund: slot, funding: [...pays, ...next.funding].slice(0, 300) };
    if (pays.length) ev.push({ kind: 'funding', s: '', text: 'pe.funding', vars: { n: pays.reduce((a, x) => a + x.amt, 0) } });
  }
  return { st: next, ev };
}

export function cancelOrder(st: Practice, id: string): Practice {
  return { ...st, ord: st.ord.filter((o) => o.id !== id) };
}

export function closePos(st: Practice, s: string, c: Ctx, frac = 1): { st: Practice; ev: Event[] } {
  const p = st.pos.find((x) => x.s === s);
  if (!p) return { st, ev: [] };
  return place(st, { s, side: (-p.side) as Side, type: 'limit', qty: p.qty * frac, tif: 'IOC', reduce: true, lev: p.lev, mode: p.mode, market: true }, c);
}

export function setTpsl(st: Practice, s: string, tp?: number, sl?: number): Practice {
  return { ...st, pos: st.pos.map((p) => (p.s === s ? { ...p, tp, sl } : p)) };
}

export function noteTrade(st: Practice, id: string, note: string, tag?: string): Practice {
  return { ...st, closed: st.closed.map((x) => (x.id === id ? { ...x, note, tag } : x)) };
}

export function resetPractice(on = true): Practice {
  return { ...fresh(), on };
}
