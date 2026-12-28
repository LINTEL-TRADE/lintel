'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useFavs } from '@/lib/favs';
import { fmtUsd } from '@/lib/format';
import { decimals, FEES, fmtFixed, liqPrice, mmrFor } from '@/lib/trade';
import { useInfos } from '../trade/TradeApp';
import { Coin } from '../Coin';
import { Shell } from './Shell';

const clean = (v: string) => v.replace(/[^0-9.]/g, '');

function F({ label, v, set, unit }: { label: string; v: string; set: (s: string) => void; unit?: string }) {
  return (
    <label className="tt__field">
      <span className="tt__lab">{label}</span>
      <input className="num" inputMode="decimal" value={v} onChange={(e) => set(clean(e.target.value))} />
      <em>{unit ?? ''}</em>
    </label>
  );
}

function Side({ side, set }: { side: 1 | -1; set: (s: 1 | -1) => void }) {
  const { t } = useLang();
  return (
    <div className="tt__side">
      <button type="button" data-k="long" aria-pressed={side === 1} onClick={() => set(1)}>
        {t('tr.long')}
      </button>
      <button type="button" data-k="short" aria-pressed={side === -1} onClick={() => set(-1)}>
        {t('tr.short')}
      </button>
    </div>
  );
}

function Out({ rows }: { rows: [string, string, string?][] }) {
  return (
    <dl className="tt__sum tl__out">
      {rows.map(([k, v, c]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={`num ${c ?? ''}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ToolsApp() {
  const { t } = useLang();
  const live = useLive();
  const favs = useFavs();
  const infos = useInfos();
  const [s, setS] = useState('BTC');
  const m = live?.markets.find((x) => x.s === s);
  const info = infos[s];
  const dp = decimals(info?.tick ?? 0.01);
  const mark = m?.p ?? 0;

  const [l1, setL1] = useState({ side: 1 as 1 | -1, entry: '', lev: '10' });
  const [l2, setL2] = useState({ bal: '1000', risk: '1', entry: '', stop: '', lev: '10' });
  const [l3, setL3] = useState({ side: 1 as 1 | -1, entry: '', exit: '', qty: '0.1', lev: '10' });
  const [l4, setL4] = useState({ side: 1 as 1 | -1, notional: '10000', rate: '', hours: '24' });

  // Isi harga sekarang sebagai titik awal setiap kali pasar berganti.
  useEffect(() => {
    if (!mark) return;
    const p = mark.toFixed(dp);
    setL1((x) => ({ ...x, entry: p }));
    setL2((x) => ({ ...x, entry: p, stop: (mark * 0.98).toFixed(dp) }));
    setL3((x) => ({ ...x, entry: p, exit: (mark * 1.02).toFixed(dp) }));
    setL4((x) => ({ ...x, rate: m ? (m.f * 100).toFixed(4) : x.rate }));
  }, [s, Boolean(mark)]); // eslint-disable-line react-hooks/exhaustive-deps

  const N = (v: string) => Number(v) || 0;
  const mmr = (notional: number) => (info ? mmrFor(info, notional) : 0.01);

  const e1 = N(l1.entry);
  const lev1 = Math.min(20, Math.max(1, N(l1.lev)));
  const liq1 = liqPrice(l1.side, e1, 1, e1 / lev1, mmr(e1));

  const e2 = N(l2.entry);
  const stop2 = N(l2.stop);
  const lossAmt = (N(l2.bal) * N(l2.risk)) / 100;
  const qty2 = e2 && stop2 && e2 !== stop2 ? lossAmt / Math.abs(e2 - stop2) : 0;

  const e3 = N(l3.entry);
  const x3 = N(l3.exit);
  const q3 = N(l3.qty);
  const gross = l3.side * q3 * (x3 - e3);
  const fees3 = q3 * (e3 + x3) * FEES.taker;
  const net = gross - fees3;
  const roe = e3 && q3 ? (net / ((q3 * e3) / Math.max(1, N(l3.lev)))) * 100 : 0;

  const fund = (N(l4.notional) * N(l4.rate)) / 100 * (N(l4.hours) / 8) * -l4.side;

  return (
    <Shell title={t('tl.title')} lead={t('tl.lead')}>
      <div className="tl__mkts fv__list">
        {favs.map((x) => (
          <button key={x} type="button" aria-current={x === s} onClick={() => setS(x)}>
            <Coin base={x} size={14} />
            <span>{x}USDC</span>
          </button>
        ))}
      </div>
      <section className="tl">
        <div className="pf__panel tl__card">
          <h2 className="pf__h">{t('tl.liq')}</h2>
          <Side side={l1.side} set={(v) => setL1({ ...l1, side: v })} />
          <F label={t('tl.entry')} v={l1.entry} set={(v) => setL1({ ...l1, entry: v })} unit="USDC" />
          <F label={t('tl.lev')} v={l1.lev} set={(v) => setL1({ ...l1, lev: v })} unit="×" />
          <Out rows={[[t('tr.liq'), liq1 ? fmtFixed(liq1, dp) : '—', 'hot'], [t('tl.dist'), liq1 && e1 ? `${(((liq1 - e1) / e1) * 100).toFixed(2)}%` : '—']]} />
        </div>
        <div className="pf__panel tl__card">
          <h2 className="pf__h">{t('tl.size')}</h2>
          <F label={t('tl.bal')} v={l2.bal} set={(v) => setL2({ ...l2, bal: v })} unit="USDC" />
          <F label={t('tl.riskp')} v={l2.risk} set={(v) => setL2({ ...l2, risk: v })} unit="%" />
          <F label={t('tl.entry')} v={l2.entry} set={(v) => setL2({ ...l2, entry: v })} unit="USDC" />
          <F label={t('tl.stop')} v={l2.stop} set={(v) => setL2({ ...l2, stop: v })} unit="USDC" />
          <Out
            rows={[
              [t('tl.qty'), qty2 ? `${qty2.toPrecision(4)} ${s}` : '—'],
              [t('tl.notional'), qty2 ? `$${fmtFixed(qty2 * e2, 2)}` : '—'],
              [t('tl.marginat', { lev: l2.lev || 10 }), qty2 ? `$${fmtFixed((qty2 * e2) / Math.max(1, N(l2.lev)), 2)}` : '—'],
              [t('tl.loss'), lossAmt ? `−$${fmtFixed(lossAmt, 2)}` : '—', 'down'],
            ]}
          />
        </div>
        <div className="pf__panel tl__card">
          <h2 className="pf__h">{t('tl.pnl')}</h2>
          <Side side={l3.side} set={(v) => setL3({ ...l3, side: v })} />
          <F label={t('tl.entry')} v={l3.entry} set={(v) => setL3({ ...l3, entry: v })} unit="USDC" />
          <F label={t('tl.exit')} v={l3.exit} set={(v) => setL3({ ...l3, exit: v })} unit="USDC" />
          <F label={t('tl.qty')} v={l3.qty} set={(v) => setL3({ ...l3, qty: v })} unit={s} />
          <F label={t('tl.lev')} v={l3.lev} set={(v) => setL3({ ...l3, lev: v })} unit="×" />
          <Out rows={[[t('tr.pnl'), fmtUsd(net), net >= 0 ? 'up' : 'down'], [t('tr.roe'), `${roe.toFixed(2)}%`, roe >= 0 ? 'up' : 'down'], [t('tr.fee'), `$${fmtFixed(fees3, 2)}`]]} />
        </div>
        <div className="pf__panel tl__card">
          <h2 className="pf__h">{t('tl.fund')}</h2>
          <Side side={l4.side} set={(v) => setL4({ ...l4, side: v })} />
          <F label={t('tl.notional')} v={l4.notional} set={(v) => setL4({ ...l4, notional: v })} unit="USDC" />
          <F label={t('tl.rate')} v={l4.rate} set={(v) => setL4({ ...l4, rate: v })} unit="%" />
          <F label={t('tl.hours')} v={l4.hours} set={(v) => setL4({ ...l4, hours: v })} unit="h" />
          <Out rows={[[fund >= 0 ? t('tl.got') : t('tl.paid'), fmtUsd(fund), fund >= 0 ? 'up' : 'down']]} />
        </div>
      </section>
      <p className="sw__src">{t('tl.note')}</p>
    </Shell>
  );
}
