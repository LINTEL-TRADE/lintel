'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { fmtUsd, fmtUsdCompact } from '@/lib/format';
import { fmtFixed } from '@/lib/trade';
import { useOrderly } from '@/lib/orderly/useOrderly';
import * as T from '@/lib/orderly/trade';
import { useInfos } from '../trade/TradeApp';
import { TnPositions } from '../trade/TnPositions';
import { Onboard } from '../trade/LiveSetup';
import { Coin } from '../Coin';
import { AreaChart, Donut, PnlBars, Ring } from './PortfolioParts';

const RANGES = [
  ['7D', 7],
  ['30D', 30],
  ['90D', 90],
] as const;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const when = (t: number) => new Date(t).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
const sideOf = (s: string): 1 | -1 => (/short|sell/i.test(s) ? -1 : 1);

/** Portfolio akun Live: semua angka dari Orderly (nilai harian, posisi, riwayat, setor/tarik). */
export function PortfolioLive({ Calendar }: { Calendar: (p: { map: Map<string, number> }) => ReactNode }) {
  const { t } = useLang();
  const o = useOrderly();
  const infos = useInfos();
  const [range, setRange] = useState<(typeof RANGES)[number][0]>('30D');
  const [view, setView] = useState<'value' | 'pnl'>('value');
  const [days, setDays] = useState<T.ODaily[]>([]);
  const [st, setSt] = useState<T.OStats | null>(null);
  const { phase, acc } = o;

  // Statistik harian dibatasi 10 permintaan per menit: muat sekali, lalu tiap 5 menit.
  useEffect(() => {
    if (phase !== 'ready') return;
    let stop = false;
    const load = async () => {
      const a = acc();
      if (!a) return;
      const start = new Date(Date.now() - 90 * 86400e3);
      const [d, s] = await Promise.all([T.daily(a, ymd(start), ymd(new Date())).catch(() => []), T.stats(a).catch(() => null)]);
      if (stop) return;
      setDays([...d].sort((x, y) => x.date.localeCompare(y.date)));
      setSt(s);
    };
    load();
    const id = setInterval(load, 300000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [phase, acc]);

  const d = o.data;
  const rows = d.pos?.rows ?? [];
  const unsettled = rows.reduce((a, r) => a + (r.unsettled_pnl || 0), 0);
  const equity = (d.pos?.total_collateral_value ?? 0) + unsettled;
  const hist = d.hist;
  const wins = hist.filter((h) => h.realized_pnl > 0);
  const losses = hist.filter((h) => h.realized_pnl <= 0);
  const gw = wins.reduce((a, h) => a + h.realized_pnl, 0);
  const gl = -losses.reduce((a, h) => a + h.realized_pnl, 0);
  const realized = gw - gl;
  const fees = d.trades.reduce((a, x) => a + (x.fee || 0), 0);
  const vol30 = st?.perp_trading_volume_last_30_days ?? days.slice(-30).reduce((a, x) => a + (x.perp_volume || 0), 0);
  const winRate = hist.length ? wins.length / hist.length : 0;

  const pts = useMemo(() => {
    const n = RANGES.find((r) => r[0] === range)![1];
    const from = Date.now() - n * 86400e3;
    let cum = 0;
    const p: [number, number][] = [];
    for (const x of days) {
      const tt = x.snapshot_time || Date.parse(x.date);
      cum += x.pnl || 0;
      if (tt >= from) p.push([tt, view === 'pnl' ? cum : x.account_value]);
    }
    p.push([Date.now(), view === 'pnl' ? cum + unsettled : equity]);
    return p.length > 1 ? p : ([[from, p[0][1]], p[0]] as [number, number][]);
  }, [days, range, view, equity, unsettled]);

  let peak = 0;
  let dd = 0;
  for (const x of days) {
    peak = Math.max(peak, x.account_value);
    dd = Math.max(dd, peak > 0 ? (peak - x.account_value) / peak : 0);
  }
  const cal = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of days) {
      const [y, mo, da] = x.date.split('-').map(Number);
      if (x.pnl) m.set(`${y}-${mo}-${da}`, x.pnl);
    }
    return m;
  }, [days]);
  const expo = rows
    .filter((r) => r.position_qty !== 0)
    .map((r) => ({ s: T.baseOf(r.symbol), v: Math.abs(r.position_qty) * r.mark_price, side: (r.position_qty > 0 ? 1 : -1) as 1 | -1 }))
    .sort((a, b) => b.v - a.v);
  const byMkt = [...hist.reduce((m, h) => m.set(T.baseOf(h.symbol), (m.get(T.baseOf(h.symbol)) ?? 0) + h.realized_pnl), new Map<string, number>()).entries()]
    .map(([s, v]) => ({ s, v }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 6);
  const longPnl = hist.filter((h) => sideOf(h.side) === 1).reduce((a, h) => a + h.realized_pnl, 0);
  const shortPnl = hist.filter((h) => sideOf(h.side) === -1).reduce((a, h) => a + h.realized_pnl, 0);
  const best = hist.reduce<T.OHist | null>((b, h) => (!b || h.realized_pnl > b.realized_pnl ? h : b), null);
  const worst = hist.reduce<T.OHist | null>((b, h) => (!b || h.realized_pnl < b.realized_pnl ? h : b), null);

  const kpis: [Key, string, string?][] = [
    ['pf2.pf', gl > 0 ? (gw / gl).toFixed(2) : gw > 0 ? '∞' : '—'],
    ['pf2.dd', `${(dd * 100).toFixed(2)}%`, dd > 0.1 ? 'down' : undefined],
    ['pf2.avgw', wins.length ? fmtUsd(gw / wins.length) : '—', 'up'],
    ['pf2.avgl', losses.length ? fmtUsd(-gl / losses.length) : '—', 'down'],
    ['pf.vol30', vol30 ? fmtUsdCompact(vol30) : '$0'],
    ['pf.fees', `$${fmtFixed(fees, 2)}`],
  ];

  if (o.phase !== 'ready')
    return (
      <section className="p2__setup">
        <div className="pf__panel">
          <p className="p2__setlead">{t('pf.livesetup')}</p>
          <Onboard />
        </div>
      </section>
    );

  return (
    <>
      <section className="p2__hero">
        <div className="p2__value">
          <div className="p2__lava" aria-hidden="true" />
          <p className="pf__k">
            {t('pf2.value')} <span className="p2__mode">{t('tr.livemode')}</span>
          </p>
          <p className="p2__big num">${fmtFixed(equity, 2)}</p>
          <p className="num">{t('pf.days', { n: st?.days_since_registration ?? 0 })}</p>
          <dl className="p2__mini">
            <div>
              <dt>{t('tn.unsettled')}</dt>
              <dd className={`num ${unsettled >= 0 ? 'up' : 'down'}`}>{fmtUsd(unsettled)}</dd>
            </div>
            <div>
              <dt>{t('pf.rpnl')}</dt>
              <dd className={`num ${realized >= 0 ? 'up' : 'down'}`}>{fmtUsd(realized)}</dd>
            </div>
            <div>
              <dt>{t('tr.free')}</dt>
              <dd className="num">${fmtFixed(d.pos?.free_collateral ?? 0, 2)}</dd>
            </div>
          </dl>
          <div className="p2__btns">
            <Link href="/trade?deposit=1" className="btn btn--hot btn--sm">
              {t('tr.deposit')}
            </Link>
            <Link href="/trade" className="btn btn--line btn--sm">
              {t('pf.go')}
            </Link>
          </div>
        </div>
        <div className="pf__panel p2__chart">
          <div className="p2__ctop">
            <div className="tt__seg">
              <button type="button" aria-pressed={view === 'value'} onClick={() => setView('value')}>
                {t('pf2.value')}
              </button>
              <button type="button" aria-pressed={view === 'pnl'} onClick={() => setView('pnl')}>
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
          <AreaChart pts={pts} fmt={(v) => (view === 'pnl' ? fmtUsd(v) : `$${fmtFixed(v, 2)}`)} />
        </div>
      </section>

      <section className="p2__kpis">
        <div className="p2__kpi p2__kpi--ring">
          <Ring v={winRate} label={t('pf.win')} />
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
              <dt>{t('pf.best')}</dt>
              <dd className="num up">{best && best.realized_pnl > 0 ? `${T.baseOf(best.symbol)} ${fmtUsd(best.realized_pnl)}` : '—'}</dd>
            </div>
            <div>
              <dt>{t('pf.worst')}</dt>
              <dd className="num down">{worst && worst.realized_pnl < 0 ? `${T.baseOf(worst.symbol)} ${fmtUsd(worst.realized_pnl)}` : '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="pf__panel pf__pos">
        <TnPositions infos={infos} />
      </section>

      <section className="p2__low">
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf.cal')}</h2>
          <Calendar map={cal} />
        </div>
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf.closed')}</h2>
          {hist.length ? (
            <ul className="jr">
              {hist.slice(0, 30).map((h) => (
                <li key={h.position_id}>
                  <div className="jr__top">
                    <Coin base={T.baseOf(h.symbol)} size={20} />
                    <b>{T.baseOf(h.symbol)}</b>
                    <em data-side={sideOf(h.side)}>
                      {t(sideOf(h.side) === 1 ? 'tr.long' : 'tr.short')}
                      {h.leverage ? ` ${h.leverage}×` : ''}
                    </em>
                    <span className={`num ${h.realized_pnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(h.realized_pnl)}</span>
                    <small className="num">{h.close_timestamp ? when(h.close_timestamp) : ''}</small>
                  </div>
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
        <div className="pf__panel">
          <h2 className="pf__h">{t('pf.funds')}</h2>
          {d.assets.length ? (
            <ul className="fh">
              {d.assets.slice(0, 20).map((x) => (
                <li key={x.id}>
                  <span data-side={x.side === 'DEPOSIT' ? 1 : -1}>{t(x.side === 'DEPOSIT' ? 'tn.deposit' : 'tn.withdraw')}</span>
                  <b className="num">
                    {fmtFixed(x.amount, x.token === 'OKB' ? 4 : 2)} {x.token === 'USDT' ? 'USDT0' : x.token}
                  </b>
                  <small>{x.trans_status}</small>
                  <small className="num">{when(x.created_time)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <div className="pf__empty">
              <p>{t('pf.nofunds')}</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
