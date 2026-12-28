'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { change, COMMODITIES, NAMES, STOCKS, type Market } from '@/lib/markets';
import { fmtUsdCompact } from '@/lib/format';
import { fmtFixed, type MarketDetail } from '@/lib/trade';
import { Coin } from '../Coin';
import { Chg, Price } from '../Price';
import { AlertBell } from './Alerts';
import { toggleFav, useFavs } from '@/lib/favs';

type Tab = 'all' | 'crypto' | 'stocks' | 'commod';
const TABS: [Tab, Key][] = [
  ['all', 'tr.all'],
  ['crypto', 'mk.crypto'],
  ['stocks', 'mk.stocks'],
  ['commod', 'mk.commod'],
];
const NOT_CRYPTO = new Set([...STOCKS, ...COMMODITIES]);

/** Hitung mundur ke pembayaran funding berikutnya, ditulis langsung tiap detik. */
function Countdown({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const f = () => {
      const s = Math.max(0, Math.floor((to - Date.now()) / 1000));
      const p = (n: number) => String(n).padStart(2, '0');
      if (ref.current) ref.current.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
    };
    f();
    const id = setInterval(f, 1000);
    return () => clearInterval(id);
  }, [to]);
  return <span ref={ref} className="num mb__cd" />;
}

function Picker({ current, onPick, onClose }: { current: string; onPick: (s: string) => void; onClose: () => void }) {
  const { t } = useLang();
  const live = useLive();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const off = (e: PointerEvent) => {
      const el = e.target as HTMLElement;
      if (!box.current?.contains(el) && !el.closest('.mb__btn')) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [onClose]);

  const list = useMemo(() => {
    const s = q.trim().toUpperCase();
    return (live?.markets ?? [])
      .filter((m: Market) => {
        if (tab === 'stocks' && !STOCKS.includes(m.s)) return false;
        if (tab === 'commod' && !COMMODITIES.includes(m.s)) return false;
        if (tab === 'crypto' && NOT_CRYPTO.has(m.s)) return false;
        return !s || m.s.includes(s) || (NAMES[m.s] ?? '').toUpperCase().includes(s);
      })
      .sort((a, b) => b.v - a.v);
  }, [live, q, tab]);

  return (
    <div className="pk" ref={box} role="dialog" aria-label={t('tr.search')}>
      <input
        className="pk__q"
        autoFocus
        placeholder={t('tr.search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && list[0] && onPick(list[0].s)}
      />
      <div className="pk__tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t(label)}
          </button>
        ))}
      </div>
      <ul className="pk__list">
        {list.map((m) => (
          <li key={m.s}>
            <button type="button" aria-current={m.s === current} onClick={() => onPick(m.s)}>
              <Coin base={m.s} size={22} />
              <span className="pk__name">
                <b>{m.s}</b>
                <small>{NAMES[m.s] ?? `${m.s}-PERP`}</small>
              </span>
              <Price v={m.p} />
              <Chg v={change(m)} />
            </button>
          </li>
        ))}
        {!list.length && <li className="pk__none">{t('tr.none')}</li>}
      </ul>
    </div>
  );
}

/** Header pasar ringkas: pilih pasar, bintang favorit, harga, angka 24 jam, funding, rentang harian. */
export function MarketBar({ base, d, dp, tick, onPick }: { base: string; d: MarketDetail | null; dp: number; tick: number; onPick: (s: string) => void }) {
  const { t } = useLang();
  const live = useLive();
  const favs = useFavs();
  const [open, setOpen] = useState(false);
  const m = live?.markets.find((x) => x.s === base);
  const close = useMemo(() => () => setOpen(false), []);
  const fav = favs.includes(base);
  const mark = d?.mark ?? m?.p;
  const hi = d?.high || m?.h || 0;
  const lo = d?.low || m?.l || 0;
  const pos = mark && hi > lo ? Math.min(1, Math.max(0, (mark - lo) / (hi - lo))) : 0.5;

  return (
    <div className="mb">
      <div className="mb__pick">
        <button type="button" className="mb__btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Coin base={base} size={26} eager />
          <span>
            <b>
              {base}USDC <em>{t('mb.perp')}</em>
            </b>
            <small>{NAMES[base] ?? base}</small>
          </span>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </button>
        {open && (
          <Picker
            current={base}
            onClose={close}
            onPick={(s) => {
              setOpen(false);
              onPick(s);
            }}
          />
        )}
      </div>
      <button type="button" className="mb__star" aria-pressed={fav} aria-label={t(fav ? 'mb.delfav' : 'mb.addfav')} title={t(fav ? 'mb.delfav' : 'mb.addfav')} onClick={() => toggleFav(base)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m8 1.5 2 4.2 4.6.6-3.4 3.2.9 4.5L8 11.8 3.9 14l.9-4.5L1.4 6.3 6 5.7Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="mb__px">
        <Price v={mark} className="mb__mark" />
        <Chg v={m ? change(m) : undefined} />
      </div>
      <dl className="mb__stats">
        <div>
          <dt title="Spot index from Orderly">{t('tr.index')}</dt>
          <dd className="num">{d ? fmtFixed(d.index, dp) : '—'}</dd>
        </div>
        <div className="mb__range">
          <dt>
            {t('mb.low')} / {t('mb.high')}
          </dt>
          <dd className="num">
            {lo ? fmtFixed(lo, dp) : '—'}
            <span className="mb__bar" aria-hidden="true">
              <i style={{ transform: `translateX(${(pos * 100).toFixed(1)}%)` }} />
            </span>
            {hi ? fmtFixed(hi, dp) : '—'}
          </dd>
        </div>
        <div>
          <dt>{t('tr.vol')}</dt>
          <dd className="num">{m ? fmtUsdCompact(m.v) : '—'}</dd>
        </div>
        <div>
          <dt>{t('tr.oi')}</dt>
          <dd className="num">{d ? fmtUsdCompact(d.oi * d.mark) : '—'}</dd>
        </div>
        <div>
          <dt>{t('tr.fund')}</dt>
          <dd className="num">
            {d ? <span className={d.funding >= 0 ? 'up' : 'down'}>{(d.funding * 100).toFixed(4)}%</span> : '—'}
            {d?.next ? <Countdown to={d.next} /> : null}
          </dd>
        </div>
      </dl>
      <AlertBell base={base} mark={mark ?? 0} tick={tick} />
    </div>
  );
}
