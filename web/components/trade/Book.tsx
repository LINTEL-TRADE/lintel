'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { fmtUsdCompact } from '@/lib/format';
import { decimals, fmtFixed, type Level, type MarketDetail } from '@/lib/trade';
import type { Liq } from '@/app/api/liqs/route';
import { Coin } from '../Coin';
import { Price } from '../Price';

type Tab = 'book' | 'trades' | 'liqs';
type Mode = 'all' | 'bids' | 'asks';
const GROUPS = [1, 10, 100, 1000];
const hms = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour12: false });

/** Gabungkan level harga ke kelipatan langkah (ask dibulatkan ke atas, bid ke bawah). */
function grouped(levels: Level[], g: number, up: boolean): Level[] {
  const m = new Map<number, number>();
  for (const [p, q] of levels) {
    const k = Number(((up ? Math.ceil(p / g - 1e-9) : Math.floor(p / g + 1e-9)) * g).toFixed(8));
    m.set(k, (m.get(k) ?? 0) + q);
  }
  return [...m.entries()].sort((a, b) => (up ? a[0] - b[0] : b[0] - a[0]));
}

function cum(levels: Level[], n: number) {
  let c = 0;
  return levels.slice(0, n).map(([p, q]) => {
    c += q;
    return { p, q, cum: c };
  });
}

/** Panel aktivitas pasar: buku order, transaksi terbaru, likuidasi. */
export function Book({
  d,
  dp,
  qdp,
  tick,
  tab,
  onTab,
  onPrice,
}: {
  d: MarketDetail | null;
  dp: number;
  qdp: number;
  tick: number;
  tab: Tab;
  onTab: (t: Tab) => void;
  onPrice: (p: number) => void;
}) {
  const { t } = useLang();
  const [mode, setMode] = useState<Mode>('all');
  const [mult, setMult] = useState(1);
  const [liqs, setLiqs] = useState<Liq[]>([]);
  const [only, setOnly] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const prev = useRef(new Map<string, number>());

  useEffect(() => setMult(1), [d?.s]);

  // Likuidasi seluruh Orderly, diambil tiap 5 detik saat tab ini dibuka.
  useEffect(() => {
    if (tab !== 'liqs') return;
    let stop = false;
    const load = () =>
      fetch('/api/liqs', { cache: 'no-store' })
        .then((r) => r.json())
        .then((j) => !stop && setLiqs(j.liqs ?? []))
        .catch(() => {});
    load();
    const id = setInterval(() => !document.hidden && load(), 5000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [tab]);

  const g = tick * mult;
  const gdp = decimals(g);
  const rows = mode === 'all' ? 12 : 26;
  const asks = cum(grouped(d?.asks ?? [], g, true), rows);
  const bids = cum(grouped(d?.bids ?? [], g, false), rows);
  const max = Math.max(asks.at(-1)?.cum ?? 0, bids.at(-1)?.cum ?? 0) || 1;
  const best = d?.asks[0]?.[0];
  const bid = d?.bids[0]?.[0];
  const spread = best && bid ? best - bid : null;
  const sumB = (d?.bids ?? []).reduce((a, x) => a + x[1], 0);
  const sumA = (d?.asks ?? []).reduce((a, x) => a + x[1], 0);
  const bPct = sumA + sumB > 0 ? (sumB / (sumA + sumB)) * 100 : 50;

  // Baris yang jumlahnya berubah berkedip sebentar (hanya opasitas lapisan tipis).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || tab !== 'book') return;
    const next = new Map<string, number>();
    el.querySelectorAll<HTMLElement>('[data-p]').forEach((r) => {
      const k = r.dataset.p!;
      const q = Number(r.dataset.q);
      next.set(k, q);
      const old = prev.current.get(k);
      if (old !== undefined && old !== q) r.querySelector('s')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-out' });
    });
    prev.current = next;
  });

  const row = (x: { p: number; q: number; cum: number }, k: 'ask' | 'bid') => (
    <li key={`${k}${x.p}`}>
      <button type="button" className={`bk__row bk__row--${k}`} data-p={`${k}${x.p}`} data-q={x.q} onClick={() => onPrice(x.p)}>
        <i style={{ transform: `scaleX(${(x.cum / max).toFixed(3)})` }} aria-hidden="true" />
        <s aria-hidden="true" />
        <span className="num">{fmtFixed(x.p, Math.max(dp - Math.round(Math.log10(mult)), gdp))}</span>
        <span className="num">{fmtFixed(x.q, qdp)}</span>
        <span className="num">{fmtFixed(x.cum, qdp)}</span>
      </button>
    </li>
  );

  const shownLiqs = only && d ? liqs.filter((l) => l.s === d.s) : liqs;

  return (
    <div className="bk" ref={box} data-mode={mode}>
      <div className="bk__tabs" role="tablist">
        {(['book', 'trades', 'liqs'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => onTab(k)}>
            {t(k === 'book' ? 'tr.book' : k === 'trades' ? 'tr.trades' : 'bk.liqs')}
          </button>
        ))}
      </div>

      {tab === 'book' && (
        <>
          <div className="bk__tools">
            <div className="bk__modes" role="group">
              {(['all', 'bids', 'asks'] as const).map((k) => (
                <button key={k} type="button" aria-pressed={mode === k} aria-label={t(k === 'all' ? 'bk.all' : k === 'bids' ? 'bk.bids' : 'bk.asks')} title={t(k === 'all' ? 'bk.all' : k === 'bids' ? 'bk.bids' : 'bk.asks')} onClick={() => setMode(k)}>
                  <i data-k={k} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="bk__group" role="group" aria-label={t('bk.group')}>
              {GROUPS.map((x) => (
                <button key={x} type="button" aria-pressed={mult === x} onClick={() => setMult(x)}>
                  {fmtFixed(tick * x, decimals(tick * x))}
                </button>
              ))}
            </div>
          </div>
          <div className="bk__head">
            <span>{t('tr.price')}</span>
            <span>
              {t('tr.size')} ({d?.s ?? ''})
            </span>
            <span>{t('tr.total')}</span>
          </div>
          {mode !== 'bids' && <ul className="bk__side bk__side--ask">{[...asks].reverse().map((x) => row(x, 'ask'))}</ul>}
          <div className="bk__mid">
            <Price v={d?.mark} className="bk__px" />
            <span className="num bk__sp">
              {t('tr.spread')} {spread !== null ? fmtFixed(spread, dp) : '—'}
            </span>
          </div>
          {mode !== 'asks' && <ul className="bk__side bk__side--bid">{bids.map((x) => row(x, 'bid'))}</ul>}
          <div className="bk__ratio" aria-label={`B ${bPct.toFixed(0)}% / S ${(100 - bPct).toFixed(0)}%`}>
            <span className="num">B {bPct.toFixed(0)}%</span>
            <i style={{ ['--b' as string]: `${bPct.toFixed(1)}%` }} aria-hidden="true" />
            <span className="num">{(100 - bPct).toFixed(0)}% S</span>
          </div>
        </>
      )}

      {tab === 'trades' && (
        <>
          <div className="bk__head">
            <span>{t('tr.price')}</span>
            <span>{t('tr.size')}</span>
            <span>{t('tr.time')}</span>
          </div>
          <ul className="bk__tape">
            {(d?.trades ?? []).map((x) => (
              <li key={`${x.t}-${x.p}-${x.q}`} className="num" data-big={x.p * x.q >= 25000 ? '1' : undefined}>
                <span className={x.s > 0 ? 'up' : 'down'}>{fmtFixed(x.p, dp)}</span>
                <span>{fmtFixed(x.q, qdp)}</span>
                <span>{hms(x.t)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'liqs' && (
        <>
          <div className="bk__tools">
            <div className="bk__group" role="group">
              <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>
                {t('bk.allm')}
              </button>
              <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>
                {t('bk.thism')}
              </button>
            </div>
          </div>
          <ul className="bk__liqs">
            {shownLiqs.map((l, i) => (
              <li key={`${l.t}${l.s}${i}`}>
                <Coin base={l.s} size={16} />
                <span>
                  <b>{l.s}</b>
                  <small className={l.side === 1 ? 'down' : 'up'}>{t(l.side === 1 ? 'bk.longliq' : 'bk.shortliq')}</small>
                </span>
                <span className="num">
                  {fmtUsdCompact(l.n)}
                  <small>@ {fmtFixed(l.p, l.p >= 1000 ? 1 : l.p >= 1 ? 3 : 6)}</small>
                </span>
                <span className="num bk__lt">{hms(l.t)}</span>
              </li>
            ))}
            {!shownLiqs.length && <li className="bk__none">{t('tr.empty')}</li>}
          </ul>
        </>
      )}
    </div>
  );
}
