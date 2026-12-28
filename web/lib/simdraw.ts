// Gambar grafik simulasi long/short di canvas. Tidak ada state React di sini:
// dipanggil tiap frame, hanya saat bagian ini terlihat.
import { fmtPrice } from './format';

export type SimState = {
  side: 1 | -1;
  lev: number;
  pos: number; // posisi garis waktu, 0..1
  hover: boolean;
  clock: number;
  lo: number; // batas bawah sumbu harga (dihaluskan)
  hi: number;
  init: boolean;
};

const CHALK = '241,239,234';
const UP = '#7ddba3';
const DOWN = '#ff7361';
export const GUTTER = 84;

export function drawSim(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: number[],
  s: SimState,
  dt: number,
  font: string,
): { mark: number; liq: number; dead: boolean } {
  const n = data.length;
  const entry = data[0];
  let dmin = Infinity;
  let dmax = -Infinity;
  for (const p of data) {
    if (p < dmin) dmin = p;
    if (p > dmax) dmax = p;
  }
  const range = dmax - dmin || entry * 0.01;
  // Perkiraan sederhana: margin habis saat harga bergerak 1/leverage melawan posisi.
  const liq = entry * (1 - s.side / s.lev);

  let lo = dmin - range * 0.2;
  let hi = dmax + range * 0.2;
  const liqNear = liq > dmin - range * 2 && liq < dmax + range * 2;
  if (liqNear) {
    lo = Math.min(lo, liq - range * 0.3);
    hi = Math.max(hi, liq + range * 0.3);
  }
  if (!s.init) {
    s.lo = lo;
    s.hi = hi;
    s.init = true;
  } else {
    const a = 1 - Math.exp(-dt / 150);
    s.lo += (lo - s.lo) * a;
    s.hi += (hi - s.hi) * a;
  }

  const top = 18;
  const bot = 30;
  const pw = Math.max(40, w - GUTTER);
  const ph = h - top - bot;
  const X = (i: number) => (i / (n - 1)) * pw;
  const Y = (p: number) => top + (1 - (p - s.lo) / (s.hi - s.lo)) * ph;
  const at = (f: number) => {
    const i = Math.min(n - 2, Math.floor(f));
    return data[i] + (data[i + 1] - data[i]) * (f - i);
  };

  const fi = s.pos * (n - 1);
  const mark = at(fi);

  // Titik likuidasi pertama di sepanjang data.
  let fc = -1;
  for (let k = 1; k < n; k++) {
    if (s.side * (data[k] - liq) <= 0) {
      const d = data[k] - data[k - 1];
      fc = k - 1 + (d !== 0 ? (liq - data[k - 1]) / d : 0);
      break;
    }
  }
  const dead = fc >= 0 && fi >= fc;
  const fe = dead ? fc : fi;
  const yE = Y(entry);

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Garis bantu harga
  ctx.font = `11px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (let g = 0; g <= 4; g++) {
    const y = top + (ph * g) / 4;
    ctx.strokeStyle = `rgba(${CHALK},0.06)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(pw, Math.round(y) + 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(${CHALK},0.34)`;
  ctx.textBaseline = 'alphabetic';
  for (let g = 0; g <= 3; g++) {
    const label = g === 3 ? '0h' : `−${72 - g * 24}h`;
    ctx.textAlign = g === 0 ? 'left' : g === 3 ? 'right' : 'center';
    ctx.fillText(label, (pw * g) / 3, h - 8);
  }

  const trace = (from: number, to: number) => {
    ctx.beginPath();
    ctx.moveTo(X(from), Y(at(from)));
    for (let i = Math.floor(from) + 1; i < to; i++) ctx.lineTo(X(i), Y(data[i]));
    ctx.lineTo(X(to), Y(at(to)));
  };

  // Isi antara harga masuk dan harga: hijau saat untung, merah saat rugi.
  if (fe > 0.01) {
    for (const above of [true, false]) {
      ctx.save();
      ctx.beginPath();
      if (above) ctx.rect(0, 0, pw, yE);
      else ctx.rect(0, yE, pw, h - yE);
      ctx.clip();
      trace(0, fe);
      ctx.lineTo(X(fe), yE);
      ctx.lineTo(0, yE);
      ctx.closePath();
      const win = above ? s.side === 1 : s.side === -1;
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = win ? UP : DOWN;
      ctx.fill();
      ctx.restore();
    }
  }

  // Jalur harga: yang belum dilewati redup, yang sudah dilewati terang.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(${CHALK},0.16)`;
  trace(0, n - 1);
  ctx.stroke();
  if (fe > 0.01) {
    ctx.lineWidth = 2.25;
    ctx.strokeStyle = `rgb(${CHALK})`;
    trace(0, fe);
    ctx.stroke();
  }
  if (dead && fi - fc > 0.01) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `rgba(${CHALK},0.4)`;
    trace(fc, fi);
    ctx.stroke();
  }

  const dash = (y: number, color: string) => {
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(pw, Math.round(y) + 0.5);
    ctx.stroke();
    ctx.restore();
  };
  dash(yE, `rgba(${CHALK},0.5)`);

  const yL = Y(liq);
  const liqShown = yL > top - 2 && yL < top + ph + 2;
  if (liqShown) dash(yL, DOWN);

  // Garis waktu dan titik harga sekarang
  const xp = X(fi);
  const yp = Y(mark);
  ctx.strokeStyle = `rgba(${CHALK},0.22)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(xp) + 0.5, top);
  ctx.lineTo(Math.round(xp) + 0.5, top + ph);
  ctx.stroke();

  const pnlUp = s.side * (mark - entry) >= 0;
  const dot = dead ? `rgba(${CHALK},0.5)` : pnlUp ? UP : DOWN;
  ctx.fillStyle = dot;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.arc(xp, yp, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(xp, yp, 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (dead) {
    const xc = X(fc);
    ctx.strokeStyle = DOWN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(xc, yL, 8, 0, Math.PI * 2);
    ctx.moveTo(xc - 3.5, yL - 3.5);
    ctx.lineTo(xc + 3.5, yL + 3.5);
    ctx.moveTo(xc + 3.5, yL - 3.5);
    ctx.lineTo(xc - 3.5, yL + 3.5);
    ctx.stroke();
  }

  // Label harga di sisi kanan, digeser agar tidak bertumpuk.
  const labels: { y: number; text: string; color: string; box?: string }[] = [
    { y: yE, text: fmtPrice(entry), color: `rgba(${CHALK},0.6)` },
    { y: yp, text: fmtPrice(mark), color: '#0c0c0c', box: `rgb(${CHALK})` },
  ];
  if (liqShown) labels.push({ y: yL, text: fmtPrice(liq), color: DOWN });
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 18) labels[i].y = labels[i - 1].y + 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const l of labels) {
    if (l.box) {
      ctx.fillStyle = l.box;
      ctx.fillRect(pw + 6, l.y - 9, GUTTER - 10, 18);
    }
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, pw + 12, l.y + 0.5);
  }
  if (!liqShown) {
    const below = yL > top + ph;
    ctx.fillStyle = DOWN;
    ctx.textAlign = 'right';
    ctx.fillText(`${below ? '↓' : '↑'} ${fmtPrice(liq)}`, pw - 8, below ? top + ph - 10 : top + 10);
  }
  return { mark, liq, dead };
}
