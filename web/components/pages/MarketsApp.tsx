'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useFavs, toggleFav } from '@/lib/favs';
import { change, COMMODITIES, NAMES, STOCKS, type Market } from '@/lib/markets';
import { fmtPrice, fmtUsdCompact } from '@/lib/format';
import { Coin } from '../Coin';
import { Chg, Price } from '../Price';
import { Shell } from './Shell';
import { LiqFeed } from './LiqFeed';

type Tab = 'all' | 'favs' | 'crypto' | 'stocks' | 'commod';
type Col = 's' | 'p' | 'c' | 'v' | 'oi' | 'f';
const NOT_CRYPTO = new Set([...STOCKS, ...COMMODITIES]);

function Top({ title, rows, val }: { title: string; rows: Market[]; val: (m: Market) => React.ReactNode }) {
  return (
    <div className="mk2__top">
      <p className="pf__k">{title}</p>
      <ul>
        {rows.map((m) => (
          <li key={m.s}>
            <Link href={`/trade?s=${m.s}`}>
              <Coin base={m.s} size={18} />
              <b>{m.s}</b>
              <span className="num">{val(m)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MarketsApp() {
  const { t } = useLang();
  const live = useLive();
  const favs = useFavs();
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ c: Col; d: 1 | -1 }>({ c: 'v', d: -1 });
  const all = live?.markets ?? [];

  const rows = useMemo(() => {
    const s = q.trim().toUpperCase();
    const key = (m: Market) => (sort.c === 's' ? m.s : sort.c === 'p' ? m.p : sort.c === 'c' ? change(m) : sort.c === 'v' ? m.v : sort.c === 'oi' ? m.i * m.p : m.f);
    return all
      .filter((m) => (tab === 'favs' ? favs.includes(m.s) : tab === 'stocks' ? STOCKS.includes(m.s) : tab === 'commod' ? COMMODITIES.includes(m.s) : tab === 'crypto' ? !NOT_CRYPTO.has(m.s) : true))
      .filter((m) => !s || m.s.includes(s) || (NAMES[m.s] ?? '').toUpperCase().includes(s))
      .sort((a, b) => {
        const x = key(a);
        const y = key(b);
        return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * sort.d;
      });
  }, [all, tab, q, sort, favs]);

  // Lima teratas: urut menurun (desc), atau menaik untuk daftar penurun terbesar.
  const by = (f: (m: Market) => number, asc = false) => [...all].sort((a, b) => (asc ? f(a) - f(b) : f(b) - f(a))).slice(0, 5);
  const head = (c: Col, k: Key | string, num = true) => (
    <th className={num ? 'num' : ''}>
      <button type="button" aria-sort={sort.c === c ? (sort.d === 1 ? 'ascending' : 'descending') : undefined} onClick={() => setSort({ c, d: sort.c === c ? ((-sort.d) as 1 | -1) : -1 })}>
        {k.includes('.') ? t(k as Key) : k}
        {sort.c === c ? (sort.d === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  );

  return (
    <Shell title={t('mk2.title')} lead={t('mk2.lead')} wide>
      <section className="mk2__tops">
        <Top title={t('mk2.gain')} rows={by(change)} val={(m) => <Chg v={change(m)} />} />
        <Top title={t('mk2.lose')} rows={by(change, true)} val={(m) => <Chg v={change(m)} />} />
        <Top title={t('mk2.fund')} rows={by((m) => Math.abs(m.f))} val={(m) => <span className={m.f >= 0 ? 'up' : 'down'}>{(m.f * 100).toFixed(4)}%</span>} />
        <Top title={t('mk2.oi')} rows={by((m) => m.i * m.p)} val={(m) => fmtUsdCompact(m.i * m.p)} />
      </section>
      <section className="mk2__body">
        <div className="pf__panel mk2__tbl">
          <div className="mk2__bar">
            <div className="ps__tabs mk2__tabs" role="tablist">
              {(
                [
                  ['all', 'tr.all'],
                  ['favs', 'mb.favs'],
                  ['crypto', 'mk.crypto'],
                  ['stocks', 'mk.stocks'],
                  ['commod', 'mk.commod'],
                ] as [Tab, Key][]
              ).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                  {t(l)}
                </button>
              ))}
            </div>
            <span className="mk2__count">{t('mk2.count', { n: rows.length })}</span>
            <input className="mk2__q" placeholder={t('tr.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="ps__scroll">
            <table className="pt mk2__t">
              <thead>
                <tr>
                  <th aria-label={t('mb.favs')} />
                  {head('s', 'fx.mkt', false)}
                  {head('p', 'tr.mark')}
                  {head('c', 'tr.chg')}
                  <th className="num">{t('mk2.hl')}</th>
                  {head('v', 'tr.vol')}
                  {head('oi', 'tr.oi')}
                  {head('f', 'tr.funding8')}
                  <th className="num">{t('mk2.apr')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.s}>
                    <td>
                      <button type="button" className="mb__star" aria-pressed={favs.includes(m.s)} aria-label={t(favs.includes(m.s) ? 'mb.delfav' : 'mb.addfav')} onClick={() => toggleFav(m.s)}>
                        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                          <path d="m8 1.5 2 4.2 4.6.6-3.4 3.2.9 4.5L8 11.8 3.9 14l.9-4.5L1.4 6.3 6 5.7Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </td>
                    <td>
                      <Link href={`/trade?s=${m.s}`} className="pt__mkt">
                        <Coin base={m.s} size={20} />
                        <b>{m.s}USDC</b>
                        <i>{NAMES[m.s] ?? ''}</i>
                      </Link>
                    </td>
                    <td className="num">
                      <Price v={m.p} />
                    </td>
                    <td className="num">
                      <Chg v={change(m)} />
                    </td>
                    <td className="num mk2__hl">
                      {fmtPrice(m.h)} / {fmtPrice(m.l)}
                    </td>
                    <td className="num">{fmtUsdCompact(m.v)}</td>
                    <td className="num">{fmtUsdCompact(m.i * m.p)}</td>
                    <td className={`num ${m.f >= 0 ? 'up' : 'down'}`}>{(m.f * 100).toFixed(4)}%</td>
                    <td className="num">{(m.f * 3 * 365 * 100).toFixed(1)}%</td>
                    <td className="pt__act">
                      <Link href={`/trade?s=${m.s}`} className="mk2__go">
                        {t('mk2.trade')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="pf__panel mk2__liq">
          <h2 className="pf__h">{t('bk.liqs')}</h2>
          <LiqFeed />
        </div>
      </section>
    </Shell>
  );
}
