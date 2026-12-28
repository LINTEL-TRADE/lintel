'use client';

import { useMemo, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { XL } from '@/lib/lifi';
import { useBalance, useLifiQuote } from '@/lib/useLifi';
import { fmtFixed } from '@/lib/trade';
import { Coin } from '../Coin';
import { Shell } from './Shell';
import { XRun } from './XRun';

// Nilai sebagai jaminan di Orderly (OKB hanya 75%).
const WEIGHT: Record<string, number> = { OKB: 0.75, USDT0: 1, USDC: 1, USDG: 0.98 };
const XLAYER = 196;

function SwapBody() {
  const { t } = useLang();
  const live = useLive();
  const [from, setFrom] = useState('OKB');
  const [to, setTo] = useState('USDT0');
  const [amt, setAmt] = useState('1');
  const [tick, setTick] = useState(0);
  const n = Number(amt) || 0;
  const fT = XL.find((x) => x.sym === from)!;
  const tT = XL.find((x) => x.sym === to)!;
  const params = useMemo(() => (n > 0 && from !== to ? { fromChain: XLAYER, toChain: XLAYER, from: fT, to: tT, amount: amt } : null), [n, from, to, fT, tT, amt]);
  const { q, busy, err, refresh } = useLifiQuote(params);
  const bal = useBalance(XLAYER, fT, tick);
  const okb = live?.markets.find((m) => m.s === 'OKB')?.p ?? 0;
  const usd = (s: string, v: number) => (s === 'OKB' ? v * okb : v);
  const wFrom = WEIGHT[from];
  const wTo = WEIGHT[to];
  const before = usd(from, n) * wFrom;
  const after = q ? usd(to, q.out) * wTo : 0;

  const picker = (val: string, set: (v: string) => void, other: string) => (
    <div className="sw__tokens" role="group">
      {XL.map((x) => (
        <button key={x.sym} type="button" aria-pressed={val === x.sym} disabled={x.sym === other} onClick={() => set(x.sym)}>
          {x.logo ? <Coin base={x.sym} src={x.logo} size={18} /> : <span className="coin coin--none" style={{ width: 18, height: 18 }} aria-hidden="true" />}
          {x.sym}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <section className="sw">
        <div className="pf__panel sw__card">
          <div className="sw__box">
            <div className="sw__row">
              <span className="pf__k">{t('sw.from')}</span>
              {picker(from, setFrom, to)}
            </div>
            <input className="sw__amt num" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
            <span className="sw__usd num">
              ≈ ${fmtFixed(usd(from, n), 2)}
              {bal !== null && (
                <button type="button" className="sw__bal" onClick={() => setAmt(String(Math.max(0, from === 'OKB' ? bal - 0.002 : bal).toFixed(from === 'OKB' ? 4 : 2)))}>
                  {t('x.bal')} {fmtFixed(bal, from === 'OKB' ? 4 : 2)} · {t('x.max')}
                </button>
              )}
            </span>
          </div>
          <button
            type="button"
            className="sw__flip"
            aria-label={t('sw.flip')}
            onClick={() => {
              setFrom(to);
              setTo(from);
              if (q) setAmt(String(Number(q.out.toFixed(4))));
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 2v11M5 13l-3-3M5 13l3-3M11 14V3M11 3 8 6M11 3l3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </svg>
          </button>
          <div className="sw__box">
            <div className="sw__row">
              <span className="pf__k">{t('sw.to')}</span>
              {picker(to, setTo, from)}
            </div>
            <p className="sw__amt num" data-busy={busy ? '1' : undefined}>
              {q ? fmtFixed(q.out, to === 'OKB' ? 4 : 2) : err && !busy ? t('sw.noroute') : '—'}
            </p>
            <span className="sw__usd num">{q ? `≈ $${fmtFixed(usd(to, q.out), 2)}` : ''}</span>
          </div>
          <dl className="sw__sum">
            <div>
              <dt>{t('sw.rate')}</dt>
              <dd className="num">{q && n ? `1 ${from} ≈ ${fmtFixed(q.out / n, to === 'OKB' ? 6 : 4)} ${to}` : '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.route')}</dt>
              <dd>{q?.route || '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.gas')}</dt>
              <dd className="num">{q ? `$${q.gasUsd.toFixed(4)}` : '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.fee')}</dt>
              <dd className="num">{q ? `$${q.feeUsd.toFixed(2)}` : '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.impact')}</dt>
              <dd className={`num ${q && q.impact < -1 ? 'down' : ''}`}>{q ? `${q.impact.toFixed(2)}%` : '—'}</dd>
            </div>
          </dl>
          <XRun label={t('sw.go')} from={fT} amount={n} bal={bal} q={q} quoting={busy} toChain={XLAYER} refresh={refresh} onDone={() => setTick((x) => x + 1)} />
          <p className="sw__src">{t('sw.src')}</p>
        </div>
        <div className="pf__panel sw__side">
          <h2 className="pf__h">{t('sw.margin')}</h2>
          <div className="sw__cmp">
            <div>
              <p className="pf__k">{t('sw.before')}</p>
              <p className="num sw__big">${fmtFixed(before, 2)}</p>
              <i style={{ ['--w' as string]: before && after ? Math.min(1, before / Math.max(before, after)) : 0.75 }} />
            </div>
            <div data-hot="1">
              <p className="pf__k">{t('sw.after')}</p>
              <p className="num sw__big">{after ? `$${fmtFixed(after, 2)}` : '—'}</p>
              <i style={{ ['--w' as string]: after ? Math.min(1, after / Math.max(before, after)) : 1 }} />
            </div>
          </div>
          <p className="dp__note">{t('dp.swapd')}</p>
        </div>
      </section>
    </>
  );
}

export function SwapApp() {
  const { t } = useLang();
  return (
    <Shell title={t('sw.title')} lead={t('sw.lead')} center>
      <SwapBody />
    </Shell>
  );
}
