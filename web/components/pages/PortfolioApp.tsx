'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { fmtUsd, fmtUsdCompact } from '@/lib/format';
import { fmtFixed } from '@/lib/trade';
import { account, noteTrade, setPractice, START_BAL, upnl, usePractice, type Ctx, type Practice } from '@/lib/practice';
import { daily, stats } from '@/lib/stats';
import { readEquity } from '@/lib/eqhist';
import { usePracticeEngine, usePrices } from '@/lib/usePractice';
import { useInfos } from '../trade/TradeApp';
import { Positions, type ShareData } from '../trade/Positions';
import { ShareCard } from '../trade/ShareCard';
import { Coin } from '../Coin';
import { AreaChart, Donut, PnlBars, Ring } from './PortfolioParts';
import { Shell } from './Shell';
import { PortfolioLive } from './PortfolioLive';
import { setMode as setAppMode, useMode } from '@/lib/mode';

const TAGS: Key[] = ['pf.t1', 'pf.t2', 'pf.t3', 'pf.t4'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const RANGES = [
  ['24H', 86400e3],
  ['7D', 7 * 86400e3],
  ['30D', 30 * 86400e3],
  ['All', 0],
] as const;

function Calendar({ map }: { map: Map<string, number> }) {
  const { t } = useLang();
  const [off, setOff] = useState(0);
  const base = new Date();
  const d0 = new Date(base.getFullYear(), base.getMonth() + off, 1);
  const y = d0.getFullYear();
  const m = d0.getMonth();
  const first = (d0.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const vals = [...map.values()];
  const max = Math.max(1, ...vals.map(Math.abs));
  const month = [...map.entries()].filter(([k]) => k.startsWith(`${y}-${m + 1}-`)).reduce((a, [, v]) => a + v, 0);
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div className="cal">
      <div className="cal__top">
        <button type="button" aria-label={t('pf2.prev')} onClick={() => setOff(off - 1)}>
          ‹
        </button>
        <p className="cal__m">{d0.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
        <button type="button" aria-label={t('pf2.next')} disabled={off >= 0} onClick={() => setOff(off + 1)}>
          ›
        </button>
        <span className={`num ${month >= 0 ? 'up' : 'down'}`}>{fmtUsd(month)}</span>
      </div>
      <div className="cal__g">
        {DAYS.map((d, i) => (
          <span key={i} className="cal__h">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const v = map.get(`${y}-${m + 1}-${d}`);
          const k = v === undefined ? 0 : Math.min(1, Math.abs(v) / max);
          const today = off === 0 && d === base.getDate();
          return (
            <span key={d} className="cal__d" data-s={v === undefined ? '0' : v >= 0 ? '1' : '-1'} data-today={today ? '1' : undefined} style={{ ['--k' as string]: (0.2 + k * 0.6).toFixed(2) }} title={v === undefined ? '' : fmtUsd(v)}>
              <b>{d}</b>
              {v !== undefined && <small className="num">{fmtUsd(v).replace('.00', '')}</small>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Kurva ekuitas dari saldo awal + hasil tiap posisi yang ditutup. */
function series(st: Practice, equity: number, now: number) {
  const pts: [number, number][] = [[st.start || now - 86400e3, START_BAL]];
  let v = START_BAL;
  for (const c of [...st.closed].reverse()) {
    v += c.pnl;
    pts.push([c.t1, v]);
  }
  // Ditambah catatan nilai akun per menit (termasuk untung/rugi posisi yang masih terbuka).
  for (const p of readEquity()) if (p[0] >= (st.start || 0)) pts.push(p);
  pts.sort((a, b) => a[0] - b[0]);
  pts.push([now, equity]);
  return pts;
}

function insights(st: Practice, t: ReturnType<typeof useLang>['t']): string[] {
  if (st.closed.length < 2) return [t('pf2.i_none')];
  const by = new Map<string, number>();
  const tags = new Map<string, number>();
  let longs = 0;
  let shorts = 0;
  for (const c of st.closed) {
    by.set(c.s, (by.get(c.s) ?? 0) + c.pnl);
    if (c.tag) tags.set(c.tag, (tags.get(c.tag) ?? 0) + c.pnl);
    if (c.side === 1) longs += c.pnl;
    else shorts += c.pnl;
  }
  const sorted = [...by.entries()].sort((a, b) => b[1] - a[1]);
  const out = [t('pf2.i_best', { s: sorted[0][0], v: fmtUsd(sorted[0][1]) })];
  const worst = sorted[sorted.length - 1];
  if (worst[1] < 0) out.push(t('pf2.i_worst', { s: worst[0], v: fmtUsd(worst[1]) }));
  out.push(t('pf2.i_side', { a: fmtUsd(longs), b: fmtUsd(shorts) }));
  for (const [k, v] of tags) out.push(t('pf2.i_tag', { tag: t(k as Key), v: fmtUsd(v) }));
  return out;
}

export function PortfolioApp() {
  const { t } = useLang();
  const st = usePractice();
  const infos = useInfos();
  const { px, rates } = usePrices(null);
  const [share, setShare] = useState<ShareData | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<'value' | 'pnl'>('value');
  const appMode = useMode();
  const [range, setRange] = useState<(typeof RANGES)[number][0]>('All');
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  usePracticeEngine(px, rates, infos, null);

  const acc = account(st, px, infos);
  const s = stats(st);
  const all = useMemo(() => (ready ? series(st, acc.equity, Date.now()) : []), [st, acc.equity, ready]);
  const pts = useMemo(() => {
    const span = RANGES.find((r) => r[0] === range)![1];
    let p = all;
    if (span && all.length) {
      const from = Date.now() - span;
      const before = [...all].reverse().find((x) => x[0] <= from);
      p = [[from, before ? before[1] : all[0][1]] as [number, number], ...all.filter((x) => x[0] > from)];
    }
    return mode === 'pnl' ? p.map(([tt, v]) => [tt, v - START_BAL] as [number, number]) : p;
  }, [all, range, mode]);
  let peak = START_BAL;
  let dd = 0;
  for (const [, v] of all) {
    peak = Math.max(peak, v);
    dd = Math.max(dd, peak > 0 ? (peak - v) / peak : 0);
  }
  const wins = st.closed.filter((c) => c.pnl > 0);
  const losses = st.closed.filter((c) => c.pnl <= 0);
  const gw = wins.reduce((a, c) => a + c.pnl, 0);
  const gl = -losses.reduce((a, c) => a + c.pnl, 0);
  let streak = 0;
  let run = 0;
  for (const c of [...st.closed].reverse()) {
    run = c.pnl > 0 ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  const longPnl = st.closed.filter((c) => c.side === 1).reduce((a, c) => a + c.pnl, 0);
  const shortPnl = st.closed.filter((c) => c.side === -1).reduce((a, c) => a + c.pnl, 0);
  const expo = st.pos.map((p) => ({ s: p.s, v: p.qty * (px[p.s] ?? p.entry), side: p.side })).sort((a, b) => b.v - a.v);
  const byMkt = [...st.closed.reduce((m, c) => m.set(c.s, (m.get(c.s) ?? 0) + c.pnl), new Map<string, number>()).entries()]
    .map(([k, v]) => ({ s: k, v }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 6);
  const cal = useMemo(() => daily(st), [st]);
  const ret = ((acc.equity - START_BAL) / START_BAL) * 100;
  const ctx = useCallback((): Ctx => ({ px, rates, infos, book: null, now: Date.now() }), [px, rates, infos]);
  const closeShare = useCallback(() => setShare(null), []);
  const upnlNow = st.pos.reduce((a, p) => a + upnl(p, px[p.s] ?? p.entry), 0);

  const kpis: [Key, string, string?][] = [
    ['pf2.pf', gl > 0 ? (gw / gl).toFixed(2) : gw > 0 ? '∞' : '—'],
    ['pf2.dd', `${(dd * 100).toFixed(2)}%`, dd > 0.1 ? 'down' : undefined],
    ['pf2.avgw', wins.length ? fmtUsd(gw / wins.length) : '—', 'up'],
    ['pf2.avgl', losses.length ? fmtUsd(-gl / losses.length) : '—', 'down'],
    ['pf.vol', s.volume ? fmtUsdCompact(s.volume) : '$0'],
    ['pf.fees', `$${fmtFixed(s.fees, 2)}`],
  ];

  return (
    <Shell title={t('pf.title')} wide>
      <div className="tt__modes p2__modes" role="group">
        <button type="button" aria-pressed={appMode === 'practice'} onClick={() => setAppMode('practice')}>
          {t('tr.practice')}
        </button>
        <button type="button" aria-pressed={appMode === 'live'} onClick={() => setAppMode('live')}>
          {t('tr.livemode')}
        </button>
      </div>
      {appMode === 'live' ? (
        <PortfolioLive Calendar={Calendar} />
      ) : (
        <>
      <section className="p2__hero">
        <div className="p2__value">
          <div className="p2__lava" aria-hidden="true" />
          <p className="pf__k">
            {t('pf2.value')} {st.on && <span className="p2__mode">{t('tr.practice')}</span>}
          </p>
          <p className="p2__big num">${fmtFixed(acc.equity, 2)}</p>
          <p className={`num ${ret >= 0 ? 'up' : 'down'}`}>
            {ret >= 0 ? '+' : ''}
            {ret.toFixed(2)}%{ready && st.start ? ` · ${t('pf.since', { d: new Date(st.start).toLocaleDateString('en-GB') })}` : ''}
          </p>
          <dl className="p2__mini">
            <div>
              <dt>{t('pf.upnl')}</dt>
              <dd className={`num ${upnlNow >= 0 ? 'up' : 'down'}`}>{fmtUsd(upnlNow)}</dd>
            </div>
            <div>
              <dt>{t('pf.rpnl')}</dt>
              <dd className={`num ${s.realized >= 0 ? 'up' : 'down'}`}>{fmtUsd(s.realized)}</dd>
            </div>
            <div>
              <dt>{t('tr.free')}</dt>
              <dd className="num">${fmtFixed(acc.free, 2)}</dd>
            </div>
          </dl>
          <div className="p2__btns">
            <Link href="/trade" className="btn btn--hot btn--sm">
              {t('pf.go')}
            </Link>
            <Link href="/swap" className="btn btn--line btn--sm">
              {t('nav.swap')}
            </Link>
          </div>
        </div>
        <div className="pf__panel p2__chart">
          <div className="p2__ctop">
            <div className="tt__seg">
              <button type="button" aria-pressed={mode === 'value'} onClick={() => setMode('value')}>
                {t('pf2.value')}
              </button>
              <button type="button" aria-pressed={mode === 'pnl'} onClick={() => setMode('pnl')}>
                {t('tr.pnl')}
              </button>
            </div>
            <div className="tt__seg">
              {RANGES.map(([k]) => (
                <button key={k} type="button" aria-pressed={range === k} onClick={() => setRange(k)}>
                  {k}
                </button>
              ))}
            </div>
          </div>
          <AreaChart pts={pts} fmt={(v) => (mode === 'pnl' ? fmtUsd(v) : `$${fmtFixed(v, 2)}`)} />
        </div>
      </section>

      <section className="p2__kpis">
        <div className="p2__kpi p2__kpi--ring">
          <Ring v={s.winRate} label={t('pf.win')} />
          <p className="num">
            <span className="up">{wins.length}</span> / <span className="down">{losses.length}</span>
          </p>
        </div>
        {kpis.map(([k, v, c]) => (
          <div key={k} className="p2__kpi">
            <p className="pf__k">{t(k)}</p>
            <p className={`num p2__kv ${c ?? ''}`}>{v}</p>
          </div>
        ))}
      </section>

      <section className="p2__row">
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf2.expo')}</h2>
          <Donut rows={expo} empty={t('pf2.noexpo')} />
        </div>
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf2.bymkt')}</h2>
          <PnlBars rows={byMkt} empty={t('pf.empty')} />
        </div>
        <div className="pf__panel p2__wl">
          <h2 className="pf__h">{t('pf2.wl')}</h2>
          <dl>
            <div>
              <dt>{t('pf2.longs')}</dt>
              <dd className={`num ${longPnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(longPnl)}</dd>
            </div>
            <div>
              <dt>{t('pf2.shorts')}</dt>
              <dd className={`num ${shortPnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(shortPnl)}</dd>
            </div>
            <div>
              <dt>{t('pf2.streak')}</dt>
              <dd className="num">{streak}</dd>
            </div>
            <div>
              <dt>{t('pf.best')}</dt>
              <dd className="num up">{s.best ? `${s.best.s} ${fmtUsd(s.best.pnl)}` : '—'}</dd>
            </div>
            <div>
              <dt>{t('pf.worst')}</dt>
              <dd className="num down">{s.worst ? `${s.worst.s} ${fmtUsd(s.worst.pnl)}` : '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="pf__panel pf__pos">
        <Positions px={px} infos={infos} ctx={ctx} onShare={setShare} />
      </section>

      <section className="p2__low">
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf.cal')}</h2>
          {ready && <Calendar map={cal} />}
        </div>
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf.journal')}</h2>
          {st.closed.length ? (
            <ul className="jr">
              {st.closed.slice(0, 30).map((c) => (
                <li key={c.id}>
                  <div className="jr__top">
                    <Coin base={c.s} size={20} />
                    <b>{c.s}</b>
                    <em data-side={c.side}>
                      {t(c.side === 1 ? 'tr.long' : 'tr.short')} {c.lev}×
                    </em>
                    <span className={`num ${c.pnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(c.pnl)}</span>
                    <small className="num">{ready ? new Date(c.t1).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : ''}</small>
                  </div>
                  <div className="jr__tags">
                    {TAGS.map((k) => (
                      <button key={k} type="button" aria-pressed={c.tag === k} onClick={() => setPractice(noteTrade(st, c.id, c.note ?? '', c.tag === k ? undefined : k))}>
                        {t(k)}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    placeholder={t('pf.notep')}
                    value={draft[c.id] ?? c.note ?? ''}
                    onChange={(e) => setDraft({ ...draft, [c.id]: e.target.value })}
                    onBlur={() => draft[c.id] !== undefined && setPractice(noteTrade(st, c.id, draft[c.id], c.tag))}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="pf__empty">
              <p>{t('pf.empty')}</p>
              <Link href="/trade" className="btn btn--hot btn--sm">
                {t('pf.go')}
              </Link>
            </div>
          )}
        </div>
        <div className="p2__side">
          <div className="pf__panel p2__ins">
            <h2 className="pf__h">{t('pf2.insights')}</h2>
            <ul>
              {insights(st, t).map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="pf__panel pf__tg">
            <h2 className="pf__h">{t('pf.tg')}</h2>
            <p>{t('pf.tgd')}</p>
            <button type="button" className="btn btn--line btn--sm" disabled>
              {t('pf.soon')}
            </button>
          </div>
        </div>
      </section>
        </>
      )}
      <ShareCard data={share} onClose={closeShare} />
    </Shell>
  );
}
