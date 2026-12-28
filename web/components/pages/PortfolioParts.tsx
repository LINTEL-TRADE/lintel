'use client';

import { useState } from 'react';
import { fmtUsd } from '@/lib/format';
import { Coin } from '../Coin';

const COLORS = ['#ff5b1f', '#f5c26b', '#6bb7f5', '#c9a7ff', '#4fd1c5', '#f1efea'];

/** Grafik area interaktif: arahkan kursor untuk melihat nilai dan tanggal. */
export function AreaChart({ pts, fmt }: { pts: [number, number][]; fmt: (v: number) => string }) {
  const [hov, setHov] = useState<number | null>(null);
  if (pts.length < 2) return <div className="p2__empty" />;
  const t0 = pts[0][0];
  const t1 = pts[pts.length - 1][0];
  const vs = pts.map((p) => p[1]);
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const pad = (hi - lo) * 0.12;
  lo -= pad;
  hi += pad;
  const X = (t: number) => ((t - t0) / (t1 - t0 || 1)) * 1000;
  const Y = (v: number) => 260 - ((v - lo) / (hi - lo)) * 260;
  const line = pts.map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const up = vs[vs.length - 1] >= vs[0];
  const col = up ? '#26c281' : '#f6465d';
  const h = hov === null ? null : pts[hov];
  return (
    <div className="p2__chartbox">
      <svg
        viewBox="0 0 1000 260"
        preserveAspectRatio="none"
        className="p2__svg"
        role="img"
        aria-label="Chart"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const tx = t0 + ((e.clientX - r.left) / r.width) * (t1 - t0);
          let best = 0;
          for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][0] - tx) < Math.abs(pts[best][0] - tx)) best = i;
          setHov(best);
        }}
        onMouseLeave={() => setHov(null)}
      >
        <defs>
          <linearGradient id="p2g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={col} stopOpacity="0.3" />
            <stop offset="1" stopColor={col} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2="1000" y1={260 * f} y2={260 * f} stroke="rgba(241,239,234,0.05)" vectorEffect="non-scaling-stroke" />
        ))}
        <polygon points={`0,260 ${line} 1000,260`} fill="url(#p2g)" />
        <polyline points={line} fill="none" stroke={col} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {h && <line x1={X(h[0])} x2={X(h[0])} y1="0" y2="260" stroke="rgba(241,239,234,0.3)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
      </svg>
      {h && (
        <div className="p2__tip" style={{ left: `${(X(h[0]) / 10).toFixed(2)}%` }}>
          <b className="num">{fmt(h[1])}</b>
          <small>{new Date(h[0]).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
        </div>
      )}
    </div>
  );
}

/** Cincin persentase (mis. win rate). */
export function Ring({ v, label }: { v: number; label: string }) {
  const c = 2 * Math.PI * 34;
  return (
    <div className="p2__ring">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="rgba(246,70,93,0.35)" strokeWidth="8" fill="none" />
        <circle cx="40" cy="40" r="34" stroke="#26c281" strokeWidth="8" fill="none" strokeDasharray={`${(c * v).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 40 40)" strokeLinecap="round" />
      </svg>
      <span>
        <b className="num">{Math.round(v * 100)}%</b>
        <small>{label}</small>
      </span>
    </div>
  );
}

/** Donat distribusi nilai posisi per pasar. */
export function Donut({ rows, empty }: { rows: { s: string; v: number; side: 1 | -1 }[]; empty: string }) {
  const total = rows.reduce((a, r) => a + r.v, 0);
  if (!total) return <p className="p2__none">{empty}</p>;
  const c = 2 * Math.PI * 30;
  let acc = 0;
  return (
    <div className="p2__donut">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        {rows.map((r, i) => {
          const len = (r.v / total) * c;
          const el = <circle key={r.s} cx="40" cy="40" r="30" stroke={COLORS[i % COLORS.length]} strokeWidth="12" fill="none" strokeDasharray={`${len.toFixed(2)} ${c.toFixed(2)}`} strokeDashoffset={(-acc).toFixed(2)} transform="rotate(-90 40 40)" />;
          acc += len;
          return el;
        })}
      </svg>
      <ul>
        {rows.map((r, i) => (
          <li key={r.s}>
            <i style={{ background: COLORS[i % COLORS.length] }} />
            <Coin base={r.s} size={14} />
            <b>{r.s}</b>
            <em data-side={r.side}>{r.side === 1 ? 'L' : 'S'}</em>
            <span className="num">{((r.v / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Batang PnL per pasar: hijau ke kanan, merah ke kiri dari garis tengah. */
export function PnlBars({ rows, empty }: { rows: { s: string; v: number }[]; empty: string }) {
  if (!rows.length) return <p className="p2__none">{empty}</p>;
  const max = Math.max(...rows.map((r) => Math.abs(r.v)), 1);
  return (
    <ul className="p2__bars">
      {rows.map((r) => (
        <li key={r.s}>
          <span className="p2__bs">
            <Coin base={r.s} size={14} />
            {r.s}
          </span>
          <span className="p2__bt">
            <i data-neg={r.v < 0 ? '1' : '0'} style={{ transform: `scaleX(${(Math.abs(r.v) / max).toFixed(3)})` }} />
          </span>
          <span className={`num ${r.v >= 0 ? 'up' : 'down'}`}>{fmtUsd(r.v)}</span>
        </li>
      ))}
    </ul>
  );
}
