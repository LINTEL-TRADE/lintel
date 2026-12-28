import { boll, ema, macd, rsi, sma, vwap } from './indicators';
import { fmtFixed, type Candle } from './trade';

// Mesin grafik sendiri di canvas: jenis lilin, skala, indikator, panel bawah, alat gambar.
export type ChartLine = { price: number; label: string; color: string };
export type ChartView = { count: number; offset: number };
export type ChartType = 'candle' | 'hollow' | 'heikin' | 'line' | 'area';
export type Ind = 'ma' | 'ema' | 'boll' | 'vwap' | 'vol' | 'rsi' | 'macd';
export type Scale = 'lin' | 'log' | 'pct';
export type Pt = { t: number; p: number };
export type Drawing = { id: string; kind: 'h' | 'trend' | 'fib' | 'measure'; a: Pt; b?: Pt };
export type ChartOpt = {
  mono: string;
  dp: number;
  sec: number;
  last: number | null;
  type: ChartType;
  ind: Ind[];
  scale: Scale;
  drawings: Drawing[];
  draft: Drawing | null;
  src: Candle[];
};
export type Geo = { pw: number; mainH: number; tOf: (x: number) => number; pOf: (y: number) => number; ok: boolean };

export const AXIS_R = 72;
export const AXIS_B = 22;
export const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

const K = {
  grid: 'rgba(241,239,234,0.05)',
  text: 'rgba(241,239,234,0.5)',
  up: '#26c281',
  down: '#f6465d',
  upV: 'rgba(38,194,129,0.28)',
  downV: 'rgba(246,70,93,0.28)',
  orange: '#ff5b1f',
  ink: '#0c0c0c',
  chalk: '#f1efea',
  cross: 'rgba(241,239,234,0.35)',
  box: '#2a2724',
  draw: '#ffb36b',
  ma: ['#f5c26b', '#e07ad6', '#6bb7f5'],
  ema: ['#ffb36b', '#9bd1ff'],
  boll: '#c9a7ff',
  vwap: '#4fd1c5',
};

function niceStep(range: number, n: number) {
  const raw = range / n;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function tlabel(t: number, sec: number, full = false) {
  const d = new Date(t);
  const day = `${d.getDate()} ${MON[d.getMonth()]}`;
  if (sec >= 2592000) return `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (sec >= 86400) return day;
  return full ? `${day} ${hm}` : d.getHours() === 0 && d.getMinutes() === 0 ? day : hm;
}

function tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string, w?: number) {
  const tw = w ?? ctx.measureText(text).width + 12;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, Math.round(y - 9), tw, 18, 3);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.fillText(text, x + 6, y + 0.5);
  return tw;
}

function compact(v: number) {
  const a = Math.abs(v);
  return a >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(v / 1e3).toFixed(2)}K` : v.toFixed(2);
}

export function clampView(v: ChartView, n: number): ChartView {
  const count = Math.max(20, Math.min(400, Math.max(20, n + 8), v.count));
  const offset = Math.max(-12, Math.min(Math.max(-12, n - 10), v.offset));
  return { count, offset };
}

/** Indeks lilin (boleh pecahan / di luar data) untuk waktu t. */
function idxOf(data: Candle[], t: number, secMs: number) {
  const n = data.length;
  if (!n) return 0;
  if (t >= data[n - 1].t) return n - 1 + (t - data[n - 1].t) / secMs;
  if (t <= data[0].t) return (t - data[0].t) / secMs;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (data[m].t <= t) lo = m;
    else hi = m;
  }
  return lo + (t - data[lo].t) / Math.max(1, data[hi].t - data[lo].t);
}

/** Menggambar satu bingkai lengkap. Mengembalikan posisi lilin terakhir + fungsi konversi untuk alat gambar. */
export function drawChart(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  data: Candle[],
  view: ChartView,
  cross: { x: number; y: number } | null,
  lines: ChartLine[],
  o: ChartOpt,
): { x: number; y: number; show: boolean; geo: Geo } {
  ctx.clearRect(0, 0, W, H);
  const n = data.length;
  const pw = W - AXIS_R;
  const ph = H - AXIS_B;
  const none: Geo = { pw, mainH: ph, tOf: () => 0, pOf: () => 0, ok: false };
  if (n === 0 || pw < 40 || ph < 60) return { x: 0, y: 0, show: false, geo: none };

  const subs = o.ind.filter((x) => x === 'rsi' || x === 'macd') as ('rsi' | 'macd')[];
  const subH = subs.length ? Math.max(56, ph * 0.17) : 0;
  const mainH = ph - subs.length * subH;
  const { count, offset } = clampView(view, n);
  const cw = pw / count;
  const right = n - 1 - offset;
  const i0 = Math.max(0, Math.floor(right - count));
  const i1 = Math.min(n - 1, Math.ceil(right));
  const xOf = (i: number) => pw - (right - i + 0.5) * cw;
  const secMs = o.sec * 1000;
  const last = o.last ?? data[n - 1].c;
  const closes = o.src.map((c) => c.c);

  // Overlay dihitung dari harga asli (bukan Heikin-Ashi).
  const ov: { name: string; v: number[]; color: string; dash?: boolean }[] = [];
  if (o.ind.includes('ma')) [7, 25, 99].forEach((p, k) => ov.push({ name: `MA${p}`, v: sma(closes, p), color: K.ma[k] }));
  if (o.ind.includes('ema')) [20, 50].forEach((p, k) => ov.push({ name: `EMA${p}`, v: ema(closes, p), color: K.ema[k] }));
  let bb: ReturnType<typeof boll> | null = null;
  if (o.ind.includes('boll')) {
    bb = boll(closes);
    ov.push({ name: 'BOLL', v: bb.mid, color: K.boll });
  }
  if (o.ind.includes('vwap')) ov.push({ name: 'VWAP', v: vwap(o.src), color: K.vwap });

  let lo = Infinity;
  let hi = -Infinity;
  let vmax = 0;
  for (let i = i0; i <= i1; i++) {
    lo = Math.min(lo, data[i].l);
    hi = Math.max(hi, data[i].h);
    vmax = Math.max(vmax, data[i].v);
    if (bb && Number.isFinite(bb.up[i])) {
      hi = Math.max(hi, bb.up[i]);
      lo = Math.min(lo, bb.lo[i]);
    }
  }
  if (i1 === n - 1) {
    lo = Math.min(lo, last);
    hi = Math.max(hi, last);
  }
  if (!(hi > lo)) {
    hi = (hi || 1) * 1.01;
    lo = (lo || 1) * 0.99;
  }
  const padP = (hi - lo) * 0.08;
  hi += padP;
  lo = Math.max(lo - padP, lo > 0 ? lo * 0.5 : lo - padP);
  const volZone = o.ind.includes('vol') ? mainH * 0.16 : 0;
  const top = mainH * 0.05;
  const span = mainH - top - volZone - mainH * 0.04;
  const log = o.scale === 'log' && lo > 0;
  const f = (p: number) => (log ? Math.log(p) : p);
  const yOf = (p: number) => top + ((f(hi) - f(p)) / (f(hi) - f(lo))) * span;
  const pOf = (y: number) => {
    const v = f(hi) - ((y - top) / span) * (f(hi) - f(lo));
    return log ? Math.exp(v) : v;
  };
  const base = data[Math.max(i0, 0)].c;
  const plabel = (v: number) => (o.scale === 'pct' ? `${v >= base ? '+' : ''}${(((v - base) / base) * 100).toFixed(2)}%` : fmtFixed(v, o.dp));

  ctx.font = `11px ${o.mono}`;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;

  // Garis bantu + label harga.
  const st = niceStep(hi - lo, Math.max(3, Math.round(mainH / 70)));
  ctx.strokeStyle = K.grid;
  ctx.fillStyle = K.text;
  for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) {
    const y = Math.round(yOf(v)) + 0.5;
    if (y < 4 || y > mainH - 4) continue;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(pw, y);
    ctx.stroke();
    ctx.fillText(plabel(v), pw + 8, y);
  }

  // Garis waktu vertikal + label di bawah semua panel.
  const every = Math.max(1, Math.ceil(96 / cw));
  ctx.textAlign = 'center';
  for (let i = i0; i <= i1; i++) {
    if (i % every) continue;
    const x = Math.round(xOf(i)) + 0.5;
    if (x < 24 || x > pw - 24) continue;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ph);
    ctx.stroke();
    ctx.fillText(tlabel(data[i].t, o.sec), x, ph + AXIS_B / 2);
  }
  ctx.textAlign = 'left';

  const bw = Math.max(1, Math.min(cw * 0.7, 14));
  const vis = (i: number) => {
    const x = xOf(i);
    return x > -cw && x < pw + cw;
  };

  // Volume + rata-rata volume 9.
  if (volZone && vmax > 0) {
    const vb = mainH - 2;
    for (let i = i0; i <= i1; i++) {
      if (!vis(i)) continue;
      const c = data[i];
      const h = (c.v / vmax) * volZone;
      ctx.fillStyle = c.c >= c.o ? K.upV : K.downV;
      ctx.fillRect(xOf(i) - bw / 2, vb - h, bw, h);
    }
    const vs = sma(
      data.map((c) => c.v),
      9,
    );
    ctx.strokeStyle = '#f5c26b';
    ctx.beginPath();
    let s = false;
    for (let i = i0; i <= i1; i++) {
      if (!Number.isFinite(vs[i])) continue;
      const y = vb - (vs[i] / vmax) * volZone;
      if (s) ctx.lineTo(xOf(i), y);
      else ctx.moveTo(xOf(i), y);
      s = true;
    }
    ctx.stroke();
  }

  // Pita Bollinger diarsir tipis.
  if (bb) {
    ctx.beginPath();
    let s = false;
    for (let i = i0; i <= i1; i++) {
      if (!Number.isFinite(bb.up[i])) continue;
      if (s) ctx.lineTo(xOf(i), yOf(bb.up[i]));
      else ctx.moveTo(xOf(i), yOf(bb.up[i]));
      s = true;
    }
    for (let i = i1; i >= i0; i--) if (Number.isFinite(bb.lo[i])) ctx.lineTo(xOf(i), yOf(bb.lo[i]));
    ctx.closePath();
    ctx.fillStyle = 'rgba(201,167,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,167,255,0.45)';
    ctx.stroke();
  }

  // Harga: lilin, lilin berongga, garis atau area.
  if (o.type === 'line' || o.type === 'area') {
    ctx.beginPath();
    for (let i = i0; i <= i1; i++) {
      const x = xOf(i);
      const y = yOf(data[i].c);
      if (i === i0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (o.type === 'area') {
      const g = ctx.createLinearGradient(0, top, 0, mainH);
      g.addColorStop(0, 'rgba(255,91,31,0.32)');
      g.addColorStop(1, 'rgba(255,91,31,0)');
      ctx.save();
      ctx.lineTo(xOf(i1), mainH);
      ctx.lineTo(xOf(i0), mainH);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) (i === i0 ? ctx.moveTo : ctx.lineTo).call(ctx, xOf(i), yOf(data[i].c));
    }
    ctx.strokeStyle = K.orange;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1;
  } else {
    for (let i = i0; i <= i1; i++) {
      if (!vis(i)) continue;
      const c = data[i];
      const up = c.c >= c.o;
      const col = up ? K.up : K.down;
      ctx.strokeStyle = ctx.fillStyle = col;
      const xc = Math.round(xOf(i)) + 0.5;
      const y1 = yOf(Math.max(c.o, c.c));
      const y2 = yOf(Math.min(c.o, c.c));
      ctx.beginPath();
      ctx.moveTo(xc, yOf(c.h));
      ctx.lineTo(xc, o.type === 'hollow' && up && bw > 2 ? y1 : yOf(c.l));
      if (o.type === 'hollow' && up && bw > 2) {
        ctx.moveTo(xc, y2);
        ctx.lineTo(xc, yOf(c.l));
      }
      ctx.stroke();
      if (bw > 2) {
        if (o.type === 'hollow' && up) ctx.strokeRect(Math.round(xOf(i) - bw / 2) + 0.5, Math.round(y1) + 0.5, Math.round(bw) - 1, Math.max(1, Math.round(y2 - y1)));
        else ctx.fillRect(xOf(i) - bw / 2, y1, bw, Math.max(1, y2 - y1));
      }
    }
  }

  // Garis overlay (MA, EMA, BOLL tengah, VWAP).
  for (const s of ov) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let started = false;
    for (let i = i0; i <= i1; i++) {
      if (!Number.isFinite(s.v[i])) continue;
      const y = yOf(s.v[i]);
      if (started) ctx.lineTo(xOf(i), y);
      else ctx.moveTo(xOf(i), y);
      started = true;
    }
    ctx.stroke();
  }
  ctx.lineWidth = 1;

  // Panel bawah: RSI dan MACD.
  subs.forEach((k, si) => {
    const y0 = mainH + si * subH;
    ctx.strokeStyle = 'rgba(241,239,234,0.1)';
    ctx.beginPath();
    ctx.moveTo(0, y0 + 0.5);
    ctx.lineTo(W, y0 + 0.5);
    ctx.stroke();
    const sy = (v: number, a: number, b: number) => y0 + 8 + ((b - v) / (b - a)) * (subH - 16);
    ctx.fillStyle = K.text;
    if (k === 'rsi') {
      const r = rsi(closes);
      for (const lv of [30, 70]) {
        ctx.strokeStyle = 'rgba(241,239,234,0.12)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, sy(lv, 0, 100));
        ctx.lineTo(pw, sy(lv, 0, 100));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(String(lv), pw + 8, sy(lv, 0, 100));
      }
      ctx.strokeStyle = '#c9a7ff';
      ctx.beginPath();
      let s = false;
      for (let i = i0; i <= i1; i++) {
        if (!Number.isFinite(r[i])) continue;
        if (s) ctx.lineTo(xOf(i), sy(r[i], 0, 100));
        else ctx.moveTo(xOf(i), sy(r[i], 0, 100));
        s = true;
      }
      ctx.stroke();
      const lr = r[Math.min(i1, n - 1)];
      ctx.fillStyle = '#c9a7ff';
      ctx.fillText(`RSI 14  ${Number.isFinite(lr) ? lr.toFixed(2) : ''}`, 8, y0 + 12);
    } else {
      const m = macd(closes);
      let a = 0;
      for (let i = i0; i <= i1; i++) for (const v of [m.macd[i], m.signal[i], m.hist[i]]) if (Number.isFinite(v)) a = Math.max(a, Math.abs(v));
      a = a || 1;
      for (let i = i0; i <= i1; i++) {
        const h = m.hist[i];
        if (!Number.isFinite(h) || !vis(i)) continue;
        ctx.fillStyle = h >= 0 ? K.upV : K.downV;
        const yz = sy(0, -a, a);
        ctx.fillRect(xOf(i) - bw / 2, Math.min(yz, sy(h, -a, a)), bw, Math.abs(sy(h, -a, a) - yz));
      }
      for (const [arr, col] of [
        [m.macd, '#6bb7f5'],
        [m.signal, '#ffb36b'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        let s = false;
        for (let i = i0; i <= i1; i++) {
          if (!Number.isFinite(arr[i])) continue;
          if (s) ctx.lineTo(xOf(i), sy(arr[i], -a, a));
          else ctx.moveTo(xOf(i), sy(arr[i], -a, a));
          s = true;
        }
        ctx.stroke();
      }
      const li = Math.min(i1, n - 1);
      ctx.fillStyle = '#6bb7f5';
      ctx.fillText(`MACD 12 26 9  ${Number.isFinite(m.macd[li]) ? m.macd[li].toFixed(o.dp) : ''}`, 8, y0 + 12);
    }
  });

  // Alat gambar: garis horizontal, garis tren, Fibonacci, pengukur.
  const X = (pt: Pt) => xOf(idxOf(data, pt.t, secMs));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, pw, mainH);
  ctx.clip();
  for (const d of [...o.drawings, ...(o.draft ? [o.draft] : [])]) {
    ctx.strokeStyle = K.draw;
    ctx.fillStyle = K.draw;
    ctx.lineWidth = 1.3;
    if (d.kind === 'h') {
      const y = Math.round(yOf(d.a.p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(pw, y);
      ctx.stroke();
    } else if (d.b && d.kind === 'trend') {
      ctx.beginPath();
      ctx.moveTo(X(d.a), yOf(d.a.p));
      ctx.lineTo(X(d.b), yOf(d.b.p));
      ctx.stroke();
      for (const q of [d.a, d.b]) {
        ctx.beginPath();
        ctx.arc(X(q), yOf(q.p), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (d.b && d.kind === 'fib') {
      const xa = Math.min(X(d.a), X(d.b));
      FIB.forEach((lv) => {
        const p = d.b!.p + (d.a.p - d.b!.p) * lv;
        const y = Math.round(yOf(p)) + 0.5;
        ctx.globalAlpha = lv === 0 || lv === 1 ? 1 : 0.7;
        ctx.beginPath();
        ctx.moveTo(xa, y);
        ctx.lineTo(pw, y);
        ctx.stroke();
        ctx.fillText(`${lv}  ${fmtFixed(p, o.dp)}`, xa + 4, y - 7);
      });
      ctx.globalAlpha = 1;
    } else if (d.b && d.kind === 'measure') {
      const x1 = X(d.a);
      const x2 = X(d.b);
      const y1 = yOf(d.a.p);
      const y2 = yOf(d.b.p);
      const up = d.b.p >= d.a.p;
      ctx.fillStyle = up ? 'rgba(38,194,129,0.16)' : 'rgba(246,70,93,0.16)';
      ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      const pct = ((d.b.p - d.a.p) / d.a.p) * 100;
      const bars = Math.round(Math.abs(idxOf(data, d.b.t, secMs) - idxOf(data, d.a.t, secMs)));
      const label = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%  ${fmtFixed(d.b.p - d.a.p, o.dp)}  ·  ${bars} bars`;
      tag(ctx, Math.min(x1, x2), Math.min(y1, y2) - 14, label, up ? K.up : K.down, K.ink);
    }
  }
  ctx.restore();
  ctx.lineWidth = 1;

  // Garis harga terakhir.
  const ly = yOf(last);
  ctx.save();
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = K.orange;
  ctx.beginPath();
  ctx.moveTo(0, Math.round(ly) + 0.5);
  ctx.lineTo(pw, Math.round(ly) + 0.5);
  ctx.stroke();
  ctx.restore();

  // Garis rencana/posisi/order.
  for (const ln of lines) {
    if (!(ln.price > 0)) continue;
    const y = yOf(ln.price);
    const text = `${ln.label} ${fmtFixed(ln.price, o.dp)}`;
    if (y < 10 || y > mainH - 10) {
      tag(ctx, 8, y < 10 ? 40 : mainH - 14, `${text} ${y < 10 ? '↑' : '↓'}`, ln.color, K.ink);
      continue;
    }
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = ln.color;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(pw, Math.round(y) + 0.5);
    ctx.stroke();
    ctx.restore();
    tag(ctx, 8, y, text, ln.color, K.ink);
    tag(ctx, pw + 2, y, plabel(ln.price), ln.color, K.ink, AXIS_R - 4);
  }
  for (const d of o.drawings) if (d.kind === 'h') tag(ctx, pw + 2, yOf(d.a.p), plabel(d.a.p), K.draw, K.ink, AXIS_R - 4);
  tag(ctx, pw + 2, ly, plabel(last), K.orange, K.ink, AXIS_R - 4);

  // Garis bidik dan legenda.
  let hov = data[n - 1];
  let hi_ = n - 1;
  if (cross && cross.x >= 0 && cross.x <= pw && cross.y >= 0 && cross.y <= ph) {
    hi_ = Math.max(0, Math.min(n - 1, Math.round(right - (pw - cross.x) / cw + 0.5)));
    hov = data[hi_];
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = K.cross;
    ctx.beginPath();
    ctx.moveTo(Math.round(xOf(hi_)) + 0.5, 0);
    ctx.lineTo(Math.round(xOf(hi_)) + 0.5, ph);
    ctx.moveTo(0, Math.round(cross.y) + 0.5);
    ctx.lineTo(pw, Math.round(cross.y) + 0.5);
    ctx.stroke();
    ctx.restore();
    if (cross.y <= mainH) tag(ctx, pw + 2, cross.y, plabel(pOf(cross.y)), K.box, K.chalk, AXIS_R - 4);
    const tl = tlabel(hov.t, o.sec, true);
    const tw = ctx.measureText(tl).width + 12;
    tag(ctx, Math.max(0, Math.min(pw - tw, xOf(hi_) - tw / 2)), ph + AXIS_B / 2, tl, K.box, K.chalk, tw);
  }
  const prev = data[hi_ - 1];
  const chg = prev ? ((hov.c - prev.c) / prev.c) * 100 : 0;
  const col = hov.c >= hov.o ? K.up : K.down;
  let x = 8;
  const parts = pw < 440 ? ([['C', hov.c]] as const) : ([['O', hov.o], ['H', hov.h], ['L', hov.l], ['C', hov.c]] as const);
  for (const [k, v] of parts) {
    ctx.fillStyle = K.text;
    ctx.fillText(k, x, 13);
    x += 10;
    ctx.fillStyle = col;
    const s = fmtFixed(v, o.dp);
    ctx.fillText(s, x, 13);
    x += ctx.measureText(s).width + 10;
  }
  ctx.fillStyle = col;
  ctx.fillText(`${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`, x, 13);
  if (ov.length && pw >= 440) {
    let x2 = 8;
    for (const s of ov) {
      const v = s.v[hi_];
      if (!Number.isFinite(v)) continue;
      const txt = `${s.name} ${fmtFixed(v, o.dp)}`;
      ctx.fillStyle = s.color;
      ctx.fillText(txt, x2, 29);
      x2 += ctx.measureText(txt).width + 12;
    }
  }
  if (volZone) {
    ctx.fillStyle = K.text;
    ctx.fillText(`Vol ${compact(hov.v)}`, 8, mainH - volZone - 8);
  }

  const lx = xOf(n - 1);
  const tOf = (px: number) => {
    const i = right - (pw - px) / cw + 0.5;
    const fi = Math.floor(i);
    if (fi >= n - 1) return data[n - 1].t + (i - (n - 1)) * secMs;
    if (fi < 0) return data[0].t + i * secMs;
    return data[fi].t + (i - fi) * (data[Math.min(n - 1, fi + 1)].t - data[fi].t);
  };
  return { x: lx, y: ly, show: lx >= 0 && lx <= pw && ly >= 0 && ly <= mainH, geo: { pw, mainH, tOf, pOf, ok: true } };
}
