'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { drawChart, type ChartView } from '@/lib/chartdraw';
import { XL, type Token } from '@/lib/lifi';
import { useBalance, useLifiQuote } from '@/lib/useLifi';
import { TOKEN } from '@/lib/token';
import { fmtFixed } from '@/lib/trade';
import { fmtUsdCompact } from '@/lib/format';
import type { LttFeed } from '@/app/api/ltt/route';
import { XRun } from './XRun';

const TFS: [number, string][] = [
  [60, '1m'],
  [300, '5m'],
  [900, '15m'],
  [3600, '1h'],
  [14400, '4h'],
];
const LTT: Token = { sym: 'LTT', addr: TOKEN.address as `0x${string}`, dec: 18, logo: '/ltt.png' };
const OKB = XL[0];

/** Harga sangat kecil ditampilkan dengan jumlah desimal yang cukup. */
export const pfmt = (v: number) => (v >= 1 ? fmtFixed(v, 4) : v.toFixed(Math.min(14, Math.max(4, Math.ceil(-Math.log10(v || 1e-12)) + 3))));
const qfmt = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : v.toFixed(2));
const ago = (t: number) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - t));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h`;
};

/** Data pasar $LTT dari server, diperbarui tiap 4 detik selama tab terlihat. */
function useLtt(tf: number) {
  const [d, setD] = useState<LttFeed | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const r = await fetch(`/api/ltt?tf=${tf}`, { cache: 'no-store' });
          const j = await r.json();
          if (!stop) {
            if (r.ok) setD(j);
            setErr(!r.ok);
          }
        } catch {
          if (!stop) setErr(true);
        }
      }
      if (!stop) timer = setTimeout(tick, 4000);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [tf]);
  return { d, err };
}

function Chart({ d, tf, mc }: { d: LttFeed | null; tf: number; mc: boolean }) {
  const box = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const [cross, setCross] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Mode market cap: harga dikali total suplai, angkanya pendek dan mudah dibaca.
  const data = useMemo(() => {
    const c = d?.candles ?? [];
    if (!mc) return c;
    const k = TOKEN.supply;
    return c.map((x) => ({ ...x, o: x.o * k, h: x.h * k, l: x.l * k, c: x.c * k }));
  }, [d, mc]);
  useEffect(() => {
    const c = cv.current;
    if (!c || !size.w || !data.length) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const view: ChartView = { count: Math.min(data.length, Math.max(30, Math.floor(size.w / 9))), offset: 0 };
    const last = data[data.length - 1].c;
    const mono = getComputedStyle(document.body).getPropertyValue('--mono') || 'monospace';
    const dp = mc ? 0 : Math.min(14, Math.max(4, Math.ceil(-Math.log10(last || 1e-12)) + 3));
    drawChart(ctx, size.w, size.h, data, view, cross, [], { mono, dp, sec: tf, last, type: 'candle', ind: ['vol', 'ma'], scale: 'lin', drawings: [], draft: null, src: data });
  }, [data, size, cross, tf, mc]);
  return (
    <div className="lt__chart" ref={box} onPointerMove={(e) => {
      const r = e.currentTarget.getBoundingClientRect();
      setCross({ x: e.clientX - r.left, y: e.clientY - r.top });
    }} onPointerLeave={() => setCross(null)}>
      <canvas ref={cv} style={{ width: '100%', height: '100%' }} />
      {!data.length && <p className="lt__wait">…</p>}
    </div>
  );
}

/** Beli/jual $LTT dengan OKB lewat LI.FI (rute OKX DEX). Slippage 3% karena harga di bonding curve bergerak cepat. */
function Swap({ d }: { d: LttFeed | null }) {
  const { t } = useLang();
  const [side, setSide] = useState<1 | -1>(1);
  const [amt, setAmt] = useState('0.1');
  const [tick, setTick] = useState(0);
  const from = side === 1 ? OKB : LTT;
  const to = side === 1 ? LTT : OKB;
  const n = Number(amt) || 0;
  const params = useMemo(() => (n > 0 ? { fromChain: 196, toChain: 196, from, to, amount: amt, slippage: 0.03 } : null), [n, from, to, amt]);
  const { q, busy, err, refresh } = useLifiQuote(params);
  const bal = useBalance(196, from, tick);
  const usd = q && d ? (side === 1 ? q.out * d.priceUsd : q.out * d.okbUsd) : 0;
  const quick = side === 1 ? ['0.05', '0.1', '0.5', '1'] : ['25%', '50%', '75%', '100%'];
  return (
    <div className="lt__swap">
      <div className="lt__side" role="tablist">
        <button type="button" role="tab" data-k="buy" aria-selected={side === 1} onClick={() => (setSide(1), setAmt('0.1'))}>
          {t('lt.buy')}
        </button>
        <button type="button" role="tab" data-k="sell" aria-selected={side === -1} onClick={() => (setSide(-1), setAmt(''))}>
          {t('lt.sell')}
        </button>
      </div>
      <label className="lt__in">
        <span>{t('lt.pay')}</span>
        <input className="num" inputMode="decimal" value={amt} placeholder="0" onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
        <em>
          <img src={from.logo} alt="" width={18} height={18} />
          {from.sym}
        </em>
      </label>
      <div className="lt__quick">
        {quick.map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => {
              if (side === 1) return setAmt(x);
              if (bal !== null) setAmt(String(Math.floor(bal * (parseInt(x) / 100))));
            }}
          >
            {side === 1 ? `${x} OKB` : x}
          </button>
        ))}
      </div>
      {bal !== null && (
        <p className="lt__bal num">
          {t('x.bal')} {side === 1 ? fmtFixed(bal, 4) : qfmt(bal)} {from.sym}
        </p>
      )}
      <div className="lt__out">
        <span>{t('lt.get')}</span>
        <b className="num" data-busy={busy ? '1' : undefined}>
          {q ? (side === 1 ? qfmt(q.out) : fmtFixed(q.out, 5)) : err && !busy ? t('sw.noroute') : '—'} <small>{to.sym}</small>
        </b>
        {usd > 0 && <small className="num">≈ ${usd.toFixed(2)}</small>}
      </div>
      <XRun label={side === 1 ? t('lt.buyltt') : t('lt.sellltt')} from={from} amount={n} bal={bal} q={q} quoting={busy} toChain={196} refresh={refresh} onDone={() => setTick((x) => x + 1)} />
      <p className="lt__fine">{t('lt.fine')}</p>
    </div>
  );
}

function Trades({ d }: { d: LttFeed | null }) {
  const { t } = useLang();
  const seen = useRef<Set<string>>(new Set());
  const rows = d?.trades ?? [];
  const fresh = new Set(rows.filter((x) => seen.current.size && !seen.current.has(x.tx + x.t)).map((x) => x.tx + x.t));
  useEffect(() => {
    for (const x of rows) seen.current.add(x.tx + x.t);
  }, [rows]);
  return (
    <div className="lt__trades">
      <div className="lt__th">
        <span>{t('lt.time')}</span>
        <span>{t('lt.type')}</span>
        <span>{t('lt.usd')}</span>
        <span>LTT</span>
        <span>OKB</span>
        <span>{t('lt.price')}</span>
        <span>{t('lt.maker')}</span>
      </div>
      <div className="lt__tb">
        {rows.map((x) => (
          <a key={x.tx + x.t} className="lt__tr" data-s={x.s} data-new={fresh.has(x.tx + x.t) ? '1' : undefined} href={`https://www.oklink.com/xlayer/tx/${x.tx}`} target="_blank" rel="noopener noreferrer">
            <span className="num">{ago(x.t)}</span>
            <span>{t(x.s === 1 ? 'lt.buy' : 'lt.sell')}</span>
            <span className="num">${x.usd >= 100 ? x.usd.toFixed(0) : x.usd.toFixed(2)}</span>
            <span className="num">{qfmt(x.q)}</span>
            <span className="num">{fmtFixed(x.okb, 4)}</span>
            <span className="num">${pfmt(x.p * (d?.okbUsd ?? 0))}</span>
            <span className="num">
              {x.a.slice(0, 6)}…{x.a.slice(-4)}
            </span>
          </a>
        ))}
        {!rows.length && <p className="lt__wait">{t('lt.loading')}</p>}
      </div>
    </div>
  );
}

/** Terminal $LTT: statistik, grafik candle, beli/jual, dan transaksi langsung. */
export function LttTerminal() {
  const { t } = useLang();
  const [tf, setTf] = useState(300);
  const [mc, setMc] = useState(true);
  const { d, err } = useLtt(tf);
  const stats: [Key, string, string?][] = d
    ? [
        ['lt.mcap', fmtUsdCompact(d.mcapUsd)],
        ['lt.vol', fmtUsdCompact(d.volUsd)],
        ['lt.txs', `${d.trades24}`, `${d.buys24} / ${d.sells24}`],
        ['lt.traders', `${d.traders}`],
        ['lt.sold', `${qfmt(d.sold)}`, `${((d.sold / TOKEN.supply) * 100).toFixed(1)}%`],
      ]
    : [];
  const buyShare = d && d.trades24 ? d.buys24 / d.trades24 : 0.5;
  return (
    <section className="lt">
      <div className="lt__head">
        <div className="lt__id">
          <img src="/ltt.png" alt="" width={40} height={40} />
          <div>
            <p className="lt__name">
              {TOKEN.name} <span>${TOKEN.symbol}</span>
            </p>
            <p className="lt__sub">
              <img src="/logos/xlayer.png" alt="" width={12} height={12} /> X Layer · {t('lt.curve')}
            </p>
          </div>
        </div>
        <div className="lt__px">
          <b className="num">{d ? `$${pfmt(d.priceUsd)}` : '—'}</b>
          {d && (
            <span className={`num ${d.change >= 0 ? 'up' : 'down'}`}>
              {d.change >= 0 ? '+' : ''}
              {d.change.toFixed(2)}% <small>24h</small>
            </span>
          )}
          {d && <small className="num lt__okb">{pfmt(d.price)} OKB</small>}
        </div>
        <dl className="lt__stats">
          {stats.map(([k, v, s]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd className="num">
                {v} {s && <small>{s}</small>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="lt__bs" aria-hidden="true">
          <i style={{ transform: `scaleX(${buyShare.toFixed(3)})` }} />
        </div>
      </div>
      <div className="lt__grid">
        <div className="lt__panel lt__cbox">
          <div className="lt__tfs" role="group">
            {TFS.map(([s, l]) => (
              <button key={s} type="button" aria-pressed={tf === s} onClick={() => setTf(s)}>
                {l}
              </button>
            ))}
            <span className="lt__mode" role="group">
              <button type="button" aria-pressed={mc} onClick={() => setMc(true)}>
                {t('lt.mcapc')}
              </button>
              <button type="button" aria-pressed={!mc} onClick={() => setMc(false)}>
                {t('lt.price')}
              </button>
            </span>
            <span className="lt__live">
              <i aria-hidden="true" />
              {err ? t('lt.retry') : t('lt.livefeed')}
            </span>
          </div>
          <Chart d={d} tf={tf} mc={mc} />
        </div>
        <div className="lt__panel">
          <Swap d={d} />
        </div>
      </div>
      <div className="lt__panel">
        <h3 className="pf__h lt__h">{t('lt.trades')}</h3>
        <Trades d={d} />
      </div>
    </section>
  );
}
