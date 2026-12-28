'use client';

import { useMemo, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { CHAINS, SRC, XL } from '@/lib/lifi';
import { useBalance, useLifiQuote } from '@/lib/useLifi';
import { fmtFixed } from '@/lib/trade';
import { Coin } from '../Coin';
import { Shell } from './Shell';
import { XRun } from './XRun';

const XLAYER = 196;
const FROM = [42161, 8453, 1, 10, 137, 56];
const DEST = XL.filter((x) => x.sym === 'USDC' || x.sym === 'USDT0');
const NATIVE_SYM = ['ETH', 'BNB', 'POL'];

const Glyph = ({ src, base, size }: { src: string; base: string; size: number }) =>
  src ? <Coin base={base} src={src} size={size} /> : <span className="coin coin--none" style={{ width: size, height: size }} aria-hidden="true" />;

function BridgeBody() {
  const { t } = useLang();
  const [chain, setChain] = useState(42161);
  const [sym, setSym] = useState('USDC');
  const [dest, setDest] = useState('USDC');
  const [amt, setAmt] = useState('20');
  const [tick, setTick] = useState(0);
  const n = Number(amt) || 0;
  const tokens = SRC[chain];
  const fT = tokens.find((x) => x.sym === sym) ?? tokens[0];
  const tT = DEST.find((x) => x.sym === dest)!;
  const params = useMemo(() => (n > 0 ? { fromChain: chain, toChain: XLAYER, from: fT, to: tT, amount: amt } : null), [n, chain, fT, tT, amt]);
  const { q, busy, err, refresh } = useLifiQuote(params);
  const bal = useBalance(chain, fT, tick);
  const native = NATIVE_SYM.includes(fT.sym);
  const dp = native ? 5 : 2;
  const name = CHAINS[chain].name;

  return (
    <>
      <section className="sw">
        <div className="pf__panel sw__card">
          <p className="pf__k">{t('br.chain')}</p>
          <div className="br__chains" role="group">
            {FROM.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={chain === c}
                onClick={() => {
                  setChain(c);
                  if (!SRC[c].some((x) => x.sym === sym)) setSym('USDC');
                }}
              >
                <img className="coin" src={CHAINS[c].logo} alt="" width={16} height={16} />
                {CHAINS[c].name}
              </button>
            ))}
          </div>
          <div className="sw__box">
            <div className="sw__row">
              <span className="pf__k">{t('br.amount')}</span>
              <div className="sw__tokens" role="group">
                {tokens.map((x) => (
                  <button key={x.sym} type="button" aria-pressed={fT.sym === x.sym} onClick={() => setSym(x.sym)}>
                    <Glyph src={x.logo} base={x.sym} size={18} />
                    {x.sym}
                  </button>
                ))}
              </div>
            </div>
            <input className="sw__amt num" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
            <span className="sw__usd num">
              {fT.sym} · {name}
              {bal !== null && (
                <button type="button" className="sw__bal" onClick={() => setAmt(String(Math.max(0, native ? bal - 0.001 : bal).toFixed(dp)))}>
                  {t('x.bal')} {fmtFixed(bal, dp)} · {t('x.max')}
                </button>
              )}
            </span>
          </div>
          <div className="br__arrow" aria-hidden="true">
            <i />
          </div>
          <div className="sw__box">
            <div className="sw__row">
              <span className="pf__k">{t('br.get')}</span>
              <div className="sw__tokens" role="group">
                {DEST.map((x) => (
                  <button key={x.sym} type="button" aria-pressed={dest === x.sym} onClick={() => setDest(x.sym)}>
                    <Glyph src={x.logo} base={x.sym} size={18} />
                    {x.sym}
                  </button>
                ))}
              </div>
            </div>
            <p className="sw__amt num" data-busy={busy ? '1' : undefined}>
              {q ? fmtFixed(q.out, 2) : err && !busy ? t('sw.noroute') : '—'}
            </p>
            <span className="sw__usd num">
              <img src="/logos/xlayer.png" alt="" width={14} height={14} /> {tT.sym} · X Layer
            </span>
          </div>
          <dl className="sw__sum">
            <div>
              <dt>{t('br.time')}</dt>
              <dd className="num">{q ? t('br.secs', { n: q.secs || 1 }) : '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.route')}</dt>
              <dd>{q?.route || '—'}</dd>
            </div>
            <div>
              <dt>{t('sw.gas')}</dt>
              <dd className="num">{q ? `$${q.gasUsd.toFixed(3)}` : '—'}</dd>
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
          <XRun label={t('br.go')} from={fT} amount={n} bal={bal} q={q} quoting={busy} toChain={XLAYER} refresh={refresh} onDone={() => setTick((x) => x + 1)} />
          <p className="sw__src">{t('br.src')}</p>
        </div>
        <div className="pf__panel sw__side">
          <ol className="br__steps">
            {[t('br.s1', { c: name }), t('br.s2'), t('br.s3')].map((s, i) => (
              <li key={i}>
                <span className="num">{i + 1}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
          <p className="dp__note">{t('br.gasnote', { c: name })}</p>
        </div>
      </section>
    </>
  );
}

export function BridgeApp() {
  const { t } = useLang();
  return (
    <Shell title={t('br.title')} lead={t('br.lead')} center>
      <BridgeBody />
    </Shell>
  );
}
