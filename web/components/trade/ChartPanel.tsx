'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import type { ChartLine } from '@/lib/chartdraw';
import { decimals, fmtFixed, MAX_LEV, type MarketDetail, type SymInfo } from '@/lib/trade';
import { Chart } from './Chart';
import { TvWidget } from './TvWidget';

type Tab = 'chart' | 'tv' | 'depth' | 'fund' | 'info';
const TABS: [Tab, Key | 'TradingView'][] = [
  ['chart', 'tr.chart'],
  ['tv', 'TradingView'],
  ['depth', 'tr.depth'],
  ['fund', 'tr.fundh'],
  ['info', 'tr.info'],
];

/** Grafik kedalaman: jumlah kumulatif bid (kiri) dan ask (kanan) dari buku order asli. */
function Depth({ d, dp }: { d: MarketDetail | null; dp: number }) {
  const box = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const ro = new ResizeObserver(() => setSize({ w: b.clientWidth, h: b.clientHeight }));
    ro.observe(b);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = cv.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !d || !size.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = size.w;
    const H = size.h - 22;
    ctx.clearRect(0, 0, W, size.h);
    const cum = (lv: [number, number][]) => {
      let s = 0;
      return lv.map(([p, q]) => [p, (s += q)] as [number, number]);
    };
    const bids = cum(d.bids);
    const asks = cum(d.asks);
    if (!bids.length || !asks.length) return;
    const lo = bids[bids.length - 1][0];
    const hi = asks[asks.length - 1][0];
    const max = Math.max(bids[bids.length - 1][1], asks[asks.length - 1][1]);
    const x = (p: number) => ((p - lo) / (hi - lo)) * W;
    const y = (q: number) => H - (q / max) * (H - 16);
    const area = (pts: [number, number][], stroke: string, fill: string, dir: 1 | -1) => {
      ctx.beginPath();
      ctx.moveTo(x(pts[0][0]), H);
      for (let i = 0; i < pts.length; i++) {
        const [p, q] = pts[i];
        ctx.lineTo(x(p), y(i ? pts[i - 1][1] : 0));
        ctx.lineTo(x(p), y(q));
      }
      ctx.lineTo(dir === 1 ? W : 0, y(pts[pts.length - 1][1]));
      ctx.lineTo(dir === 1 ? W : 0, H);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    area(bids, '#7ddba3', 'rgba(125,219,163,0.14)', -1);
    const g = ctx.createLinearGradient(x(asks[0][0]), 0, W, 0);
    g.addColorStop(0, 'rgba(255,91,31,0.26)');
    g.addColorStop(1, 'rgba(255,115,97,0.08)');
    area(asks, '#ff7361', g as unknown as string, 1);
    ctx.font = `11px ${getComputedStyle(c).getPropertyValue('--font-mono') || 'monospace'}`;
    ctx.fillStyle = 'rgba(241,239,234,0.5)';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(fmtFixed(lo, dp), 6, H + 11);
    ctx.textAlign = 'right';
    ctx.fillText(fmtFixed(hi, dp), W - 6, H + 11);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f1efea';
    ctx.fillText(fmtFixed((bids[0][0] + asks[0][0]) / 2, dp), x((bids[0][0] + asks[0][0]) / 2), H + 11);
  }, [d, size, dp]);

  return (
    <div className="dpth" ref={box}>
      <canvas ref={cv} className="dpth__cv" role="img" aria-label="Depth" />
    </div>
  );
}

function Funding({ d }: { d: MarketDetail | null }) {
  const { t } = useLang();
  const rows = (d?.fund ?? []).slice(0, 30).reverse();
  const max = Math.max(...rows.map((r) => Math.abs(r.r)), 0.0001);
  const est = d?.funding ?? 0;
  return (
    <div className="fd">
      <div className="fd__now">
        <div>
          <span>{t('tr.fund')}</span>
          <b className={`num ${est >= 0 ? 'up' : 'down'}`}>{(est * 100).toFixed(4)}%</b>
        </div>
        <div>
          <span>{t('tr.apr')}</span>
          <b className="num">{(est * 3 * 365 * 100).toFixed(2)}%</b>
        </div>
      </div>
      <p className="fd__k">{t('tr.fhist')}</p>
      <div className="fd__bars" role="img" aria-label={t('tr.fhist')}>
        {rows.map((r) => (
          <i
            key={r.t}
            data-neg={r.r < 0 ? '1' : '0'}
            title={`${new Date(r.t).toLocaleString('en-GB')} · ${(r.r * 100).toFixed(4)}%`}
            style={{ transform: `scaleY(${Math.max(0.04, Math.abs(r.r) / max).toFixed(3)})` }}
          />
        ))}
      </div>
    </div>
  );
}

function Info({ base, info }: { base: string; info: SymInfo | null }) {
  const { t } = useLang();
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  const rows: [Key, string][] = info
    ? [
        ['ci.contract', `${base}-PERP · ${t('ci.perp')}`],
        ['ci.coll', 'USDT0 · USDC · USDG · OKB'],
        ['ci.tick', String(info.tick)],
        ['ci.step', `${info.step} ${base}`],
        ['ci.min', `${info.min} ${base}`],
        ['ci.max', `${info.max.toLocaleString('en-US')} ${base}`],
        ['ci.minn', `$${info.minNotional}`],
        ['ci.lev', `${MAX_LEV}×`],
        ['ci.imr', pct(info.imr)],
        ['ci.mmr', pct(info.mmr)],
        ['ci.fint', t('ci.hours', { n: info.fundingHours })],
        ['ci.fcap', `${pct(info.capFunding)} / ${pct(info.floorFunding)}`],
        ['ci.liqfee', pct(info.liqFee)],
        ['ci.fees', '0.02% / 0.06%'],
      ]
    : [];
  return (
    <dl className="ci">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{t(k)}</dt>
          <dd className="num">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ChartPanel({ base, d, info, lines }: { base: string; d: MarketDetail | null; info: SymInfo | null; lines: ChartLine[] }) {
  const { t } = useLang();
  // TradingView tampil pertama kali; pilihan terakhir pengguna diingat di browser.
  const [tab, setTabState] = useState<Tab>('tv');
  useEffect(() => {
    try {
      const v = localStorage.getItem('lintel.cptab') as Tab | null;
      if (v && TABS.some(([k]) => k === v)) setTabState(v);
    } catch {}
  }, []);
  const setTab = (v: Tab) => {
    setTabState(v);
    try {
      localStorage.setItem('lintel.cptab', v);
    } catch {}
  };
  const dp = decimals(info?.tick ?? (d && d.mark < 1 ? 0.0001 : 0.01));
  return (
    <div className="cp" data-tab={tab}>
      <div className="cp__tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {label === 'TradingView' ? label : t(label)}
          </button>
        ))}
      </div>
      <div className="cp__body">
        <div className="cp__chart">
          <Chart base={base} last={d?.mark ?? null} dp={dp} lines={lines} />
        </div>
        {tab === 'tv' && <TvWidget base={base} />}
        {tab === 'depth' && <Depth d={d} dp={dp} />}
        {tab === 'fund' && <Funding d={d} />}
        {tab === 'info' && <Info base={base} info={info} />}
      </div>
    </div>
  );
}
