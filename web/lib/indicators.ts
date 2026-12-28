import type { Candle } from './trade';

// Indikator teknikal untuk grafik. Semua mengembalikan array sepanjang data (NaN bila belum cukup data).
export type Series = number[];

export function sma(v: number[], n: number): Series {
  const out = new Array(v.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    sum += v[i];
    if (i >= n) sum -= v[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

export function ema(v: number[], n: number): Series {
  const out = new Array(v.length).fill(NaN);
  const k = 2 / (n + 1);
  let prev = NaN;
  for (let i = 0; i < v.length; i++) {
    if (i === n - 1) prev = v.slice(0, n).reduce((a, b) => a + b, 0) / n;
    else if (i >= n) prev = v[i] * k + prev * (1 - k);
    if (i >= n - 1) out[i] = prev;
  }
  return out;
}

export function boll(v: number[], n = 20, m = 2): { mid: Series; up: Series; lo: Series } {
  const mid = sma(v, n);
  const up = mid.slice();
  const lo = mid.slice();
  for (let i = n - 1; i < v.length; i++) {
    let s = 0;
    for (let j = i - n + 1; j <= i; j++) s += (v[j] - mid[i]) ** 2;
    const sd = Math.sqrt(s / n);
    up[i] = mid[i] + m * sd;
    lo[i] = mid[i] - m * sd;
  }
  return { mid, up, lo };
}

/** VWAP yang mulai ulang setiap hari (UTC). */
export function vwap(c: Candle[]): Series {
  const out = new Array(c.length).fill(NaN);
  let pv = 0;
  let vol = 0;
  let day = -1;
  for (let i = 0; i < c.length; i++) {
    const d = Math.floor(c[i].t / 86400000);
    if (d !== day) {
      day = d;
      pv = 0;
      vol = 0;
    }
    const tp = (c[i].h + c[i].l + c[i].c) / 3;
    pv += tp * c[i].v;
    vol += c[i].v;
    out[i] = vol > 0 ? pv / vol : tp;
  }
  return out;
}

export function rsi(v: number[], n = 14): Series {
  const out = new Array(v.length).fill(NaN);
  let g = 0;
  let l = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    if (i <= n) {
      g += Math.max(d, 0);
      l += Math.max(-d, 0);
      if (i === n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    } else {
      g = (g * (n - 1) + Math.max(d, 0)) / n;
      l = (l * (n - 1) + Math.max(-d, 0)) / n;
      out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
  }
  return out;
}

export function macd(v: number[], f = 12, s = 26, sig = 9): { macd: Series; signal: Series; hist: Series } {
  const a = ema(v, f);
  const b = ema(v, s);
  const m = v.map((_, i) => a[i] - b[i]);
  const start = m.findIndex((x) => Number.isFinite(x));
  const sg = new Array(v.length).fill(NaN);
  if (start >= 0) {
    const e = ema(m.slice(start), sig);
    for (let i = 0; i < e.length; i++) sg[start + i] = e[i];
  }
  return { macd: m, signal: sg, hist: m.map((x, i) => x - sg[i]) };
}

/** Lilin Heikin-Ashi: lebih halus untuk melihat arah tren. */
export function heikin(c: Candle[]): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i < c.length; i++) {
    const x = c[i];
    const close = (x.o + x.h + x.l + x.c) / 4;
    const open = i ? (out[i - 1].o + out[i - 1].c) / 2 : (x.o + x.c) / 2;
    out.push({ t: x.t, o: open, c: close, h: Math.max(x.h, open, close), l: Math.min(x.l, open, close), v: x.v });
  }
  return out;
}
