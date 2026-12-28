'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet } from '@/lib/wallet';
import { fmtUsd } from '@/lib/format';
import type { ChartLine } from '@/lib/chartdraw';
import { decimals, FEES, fmtFixed, liqPrice, MAX_LEV, mmrFor, type MarketDetail } from '@/lib/trade';
import { account, place, setPractice, START_BAL, usePractice, resetPractice, type Ctx, type Infos, type NewOrder, type Prices, type Tif } from '@/lib/practice';
import { toast } from '@/lib/toast';
import { clearEquity } from '@/lib/eqhist';
import { setMode as setAppMode, useMode, type Mode } from '@/lib/mode';
import { useOrderly } from '@/lib/orderly/useOrderly';
import * as OT from '@/lib/orderly/trade';
import { GeoNote, Onboard } from './LiveSetup';
import { useGeo } from '@/lib/geo';
import { tone, useEventText } from '@/lib/usePractice';

type Kind = 'market' | 'limit' | 'stop' | 'stoplimit' | 'trail' | 'scaled';
const PRO: [Kind, Key][] = [
  ['stop', 'tr.stopm'],
  ['stoplimit', 'tr.stopl'],
  ['trail', 'tr.trail'],
  ['scaled', 'tr.scaled'],
];
const TIFS: [Tif, string][] = [
  ['GTC', 'GTC'],
  ['IOC', 'IOC'],
  ['FOK', 'FOK'],
  ['POST', 'POST'],
];
const QUICK = [100, 500, 1000, 5000];
const PCT = [25, 50, 75, 100];
const TICKS = [1, 5, 10, 15, 20];
const RISK = [0.5, 1, 2, 5];
const TRAIL = [0.5, 1, 2, 5];
const clean = (v: string) => v.replace(/,/g, '.').replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
const usd = (n: number) => `$${fmtFixed(n, 2)}`;

/**
 * Formulir order lengkap. Mode Latihan mengisi order dengan harga asli;
 * mode sungguhan menunggu LINTEL diluncurkan.
 */
export function Ticket({
  base,
  d,
  infos,
  px,
  ctx,
  side,
  setSide,
  pick,
  onLines,
  onDeposit,
}: {
  base: string;
  d: MarketDetail | null;
  infos: Infos;
  px: Prices;
  ctx: () => Ctx;
  side: 1 | -1;
  setSide: (s: 1 | -1) => void;
  pick: { p: number; n: number } | null;
  onLines: (l: ChartLine[]) => void;
  onDeposit: () => void;
}) {
  const { t } = useLang();
  const w = useWallet();
  const st = usePractice();
  const appMode = useMode();
  const o = useOrderly();
  const tnReady = appMode === 'live' && o.phase === 'ready';
  const geo = useGeo(w.address);
  const say = useEventText();
  const info = infos[base] ?? null;
  const levSet = useRef<Record<string, number>>({});
  const [kind, setKind] = useState<Kind>('market');
  const [pro, setPro] = useState(false);
  const [tif, setTif] = useState<Tif>('GTC');
  const [mode, setMode] = useState<'cross' | 'isolated'>('cross');
  const [lev, setLev] = useState(10);
  const [unit, setUnit] = useState<'usd' | 'base'>('usd');
  const [amount, setAmount] = useState('');
  const [limit, setLimit] = useState('');
  const [trigger, setTrigger] = useState('');
  const [callback, setCallback] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [count, setCount] = useState(5);
  const [tpsl, setTpsl] = useState(false);
  const [tp, setTp] = useState('');
  const [sl, setSl] = useState('');
  const [reduce, setReduce] = useState(false);
  const proBox = useRef<HTMLDivElement | null>(null);

  const dp = decimals(info?.tick ?? 0.01);
  const qdp = decimals(info?.step ?? 0.0001);

  useEffect(() => {
    if (!pick) return;
    setKind('limit');
    setLimit(pick.p.toFixed(dp));
  }, [pick, dp]);

  useEffect(() => {
    setLimit('');
    setTrigger('');
    setFrom('');
    setTo('');
    setTp('');
    setSl('');
    if (unit === 'base') setAmount('');
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pro) return;
    const off = (e: PointerEvent) => !proBox.current?.contains(e.target as Node) && setPro(false);
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [pro]);

  const ask = d?.asks[0]?.[0];
  const bid = d?.bids[0]?.[0];
  const mark = d?.mark ?? px[base] ?? 0;
  const mid = ask && bid ? (ask + bid) / 2 : mark;
  const nTrig = Number(trigger) || 0;
  const nLim = Number(limit) || 0;
  const nFrom = Number(from) || 0;
  const nTo = Number(to) || 0;
  const price =
    kind === 'market'
      ? (side === 1 ? ask : bid) || mark
      : kind === 'limit'
        ? nLim || mid
        : kind === 'stop'
          ? nTrig || mark
          : kind === 'stoplimit'
            ? nLim || nTrig || mark
            : kind === 'scaled'
              ? nFrom && nTo
                ? (nFrom + nTo) / 2
                : mid
              : mark;
  const amt = Number(amount) || 0;
  const step = info?.step || 0;
  const rawQty = price > 0 ? (unit === 'usd' ? amt / price : amt) : 0;
  const qty = step ? Math.floor(rawQty / step + 1e-9) * step : rawQty;
  const notional = qty * price;
  const margin = notional / lev;
  const fee = notional * (kind === 'market' || kind === 'stop' || kind === 'trail' ? FEES.taker : FEES.maker);
  const mmr = info ? mmrFor(info, notional) : 0.01;
  const acc = account(st, px, infos);
  const avail = appMode === 'live' ? (o.data.pos?.free_collateral ?? 0) : mode === 'isolated' ? st.bal : acc.free;
  const liqMargin = st.on ? (mode === 'isolated' ? margin : Math.max(margin, acc.crossEq - acc.crossMM)) : margin;
  const liq = liqPrice(side, price, qty, liqMargin, mmr);
  const funding = d ? -side * notional * d.funding : 0;
  const tpN = tpsl ? Number(tp) || 0 : 0;
  const slN = tpsl ? Number(sl) || 0 : 0;
  const tpPnl = tpN && qty ? qty * (tpN - price) * side : null;
  const slPnl = slN && qty ? qty * (slN - price) * side : null;
  const tooSmall = amt > 0 && info && notional < info.minNotional && !reduce;

  const lines = useMemo<ChartLine[]>(() => {
    if (!(qty > 0 && price > 0)) return [];
    const out: ChartLine[] = [];
    if (kind === 'stop' || kind === 'stoplimit') nTrig && out.push({ price: nTrig, label: t('tr.h.trigger'), color: '#ffb36b' });
    if (kind === 'scaled' && nFrom && nTo) {
      out.push({ price: nFrom, label: t('tr.from'), color: '#f1efea' }, { price: nTo, label: t('tr.to'), color: '#f1efea' });
    } else out.push({ price, label: t('tr.lEntry'), color: '#f1efea' });
    if (liq) out.push({ price: liq, label: t('tr.lLiq'), color: '#ff5b1f' });
    if (tpN) out.push({ price: tpN, label: t('tr.lTp'), color: '#7ddba3' });
    if (slN) out.push({ price: slN, label: t('tr.lSl'), color: '#ff7361' });
    return out;
  }, [qty, price, liq, tpN, slN, kind, nTrig, nFrom, nTo, t]);
  const key = lines.map((l) => `${l.label}${l.price.toFixed(dp)}`).join('|');
  useEffect(() => onLines(lines), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const pctFill = (p: number) => {
    const n = (avail * lev * p) / 100 / (1 + FEES.taker * lev);
    setUnit('usd');
    setAmount(n > 0 ? n.toFixed(2) : '');
  };

  const riskFill = (r: number) => {
    if (!slN || !price || slN === price) {
      toast(t('tr.riskd'), 'hot');
      return;
    }
    const bal = st.on ? acc.equity : START_BAL;
    const q = (bal * r) / 100 / Math.abs(price - slN);
    setUnit('base');
    setAmount(q.toFixed(qdp));
  };

  const submit = () => {
    if (!(qty > 0)) return;
    const c = ctx();
    const common = { s: base, side, qty, lev, mode, reduce, tif, tp: tpN || undefined, sl: slN || undefined };
    const orders: NewOrder[] =
      kind === 'market'
        ? [{ ...common, type: 'limit', market: true }]
        : kind === 'limit'
          ? [{ ...common, type: 'limit', price: nLim || mid }]
          : kind === 'stop'
            ? [{ ...common, type: 'stop', trigger: nTrig }]
            : kind === 'stoplimit'
              ? [{ ...common, type: 'stoplimit', trigger: nTrig, price: nLim || nTrig }]
              : kind === 'trail'
                ? [{ ...common, type: 'trail', trail: callback }]
                : Array.from({ length: count }, (_, i) => ({
                    ...common,
                    type: 'limit' as const,
                    tif: 'GTC' as Tif,
                    qty: qty / count,
                    price: Number((nFrom + ((nTo - nFrom) * i) / Math.max(1, count - 1)).toFixed(dp)),
                  }));
    if ((kind === 'stop' || kind === 'stoplimit') && !nTrig) return toast(t('tr.trigger'), 'hot');
    if (kind === 'scaled' && !(nFrom && nTo)) return toast(`${t('tr.from')} / ${t('tr.to')}`, 'hot');
    let cur = st;
    for (const o of orders) {
      const r = place(cur, o, c);
      cur = r.st;
      r.ev.forEach((e) => toast(say(e), tone(e)));
    }
    if (cur !== st) setPractice(cur);
  };

  // Kirim order sungguhan ke Orderly (mainnet, broker lintel).
  const submitLive = () => {
    const a = o.acc();
    if (!a || !(qty > 0)) return;
    const sym = OT.perpSym(base);
    const sideS = side === 1 ? 'BUY' : 'SELL';
    const mm = mode === 'isolated' ? 'ISOLATED' : 'CROSS';
    const q = Number(qty.toFixed(qdp));
    const px = (v: number) => Number(v.toFixed(dp));
    o.run('order', async () => {
      if (levSet.current[`${sym}${mm}`] !== lev) {
        await OT.setLeverage(a, sym, lev, mm).catch(() => {});
        levSet.current[`${sym}${mm}`] = lev;
      }
      if (kind === 'market') await OT.placeOrder(a, { symbol: sym, order_type: 'MARKET', side: sideS, order_quantity: q, reduce_only: reduce, margin_mode: mm });
      else if (kind === 'limit') {
        const ot = tif === 'GTC' ? 'LIMIT' : tif === 'POST' ? 'POST_ONLY' : tif;
        await OT.placeOrder(a, { symbol: sym, order_type: ot, side: sideS, order_quantity: q, order_price: px(nLim || mid), reduce_only: reduce, margin_mode: mm });
      } else if (kind === 'stop' || kind === 'stoplimit') {
        await OT.placeAlgo(a, { symbol: sym, algo_type: 'STOP', type: kind === 'stop' ? 'MARKET' : 'LIMIT', side: sideS, quantity: q, trigger_price: px(nTrig), trigger_price_type: 'MARK_PRICE', ...(kind === 'stoplimit' ? { price: px(nLim || nTrig) } : {}), reduce_only: reduce, margin_mode: mm });
      } else if (kind === 'trail') {
        await OT.placeAlgo(a, { symbol: sym, algo_type: 'TRAILING_STOP', type: 'MARKET', side: sideS, quantity: q, callbackRate: callback / 100, reduce_only: reduce, margin_mode: mm });
      } else {
        for (let i = 0; i < count; i++) {
          const price = px(nFrom + ((nTo - nFrom) * i) / Math.max(1, count - 1));
          await OT.placeOrder(a, { symbol: sym, order_type: 'LIMIT', side: sideS, order_quantity: Number((q / count).toFixed(qdp)), order_price: price, reduce_only: reduce, margin_mode: mm });
        }
      }
      if (tpN || slN) await OT.placeAlgo(a, OT.positionTpsl(sym, side === 1 ? 'SELL' : 'BUY', tpN ? px(tpN) : undefined, slN ? px(slN) : undefined));
      toast(t('tn.placed'), side === 1 ? 'up' : 'down');
      o.refresh();
    });
  };

  const field = (label: string, value: string, set: (v: string) => void, unitLabel: string, extra?: React.ReactNode) => (
    <label className="tt__field">
      <span className="tt__lab">{label}</span>
      <input className="num" inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={(e) => set(clean(e.target.value))} />
      {extra}
      <em>{unitLabel}</em>
    </label>
  );
  const midBtn = (set: (v: string) => void) => (
    <button type="button" className="tt__mini" onClick={() => mid && set(mid.toFixed(dp))}>
      {t('tr.mid')}
    </button>
  );
  const heat = (lev - 1) / (MAX_LEV - 1);
  const proName = PRO.find(([k]) => k === kind)?.[1];

  return (
    <div className="tt" data-practice={st.on ? '1' : '0'}>
      <div className="tt__mode">
        <div className="tt__modes" role="group">
          {(
            [
              ['practice', 'tr.practice'],
              ['live', 'tr.livemode'],
            ] as [Mode, Key][]
          ).map(([m, l]) => (
            <button key={m} type="button" aria-pressed={appMode === m} data-m={m} onClick={() => setAppMode(m)}>
              {t(l)}
            </button>
          ))}
        </div>
        {appMode === 'practice' && (
          <span className="tt__bal">
            <b className="num">{usd(acc.equity)}</b>
            <button type="button" onClick={() => (clearEquity(), setPractice(resetPractice()))}>
              {t('tr.reset')}
            </button>
          </span>
        )}
        {tnReady && (
          <span className="tt__bal">
            <b className="num">{usd(o.data.pos?.total_collateral_value ?? 0)}</b>
          </span>
        )}
      </div>
      <p className="tt__md">{appMode === 'practice' ? t('tr.practiced') : t('tn.d')}</p>
      {appMode === 'live' && !tnReady && <Onboard />}

      <div className="tt__side" role="group" aria-label={`${t('tr.long')} / ${t('tr.short')}`}>
        <button type="button" data-k="long" aria-pressed={side === 1} onClick={() => setSide(1)}>
          {t('tr.long')}
        </button>
        <button type="button" data-k="short" aria-pressed={side === -1} onClick={() => setSide(-1)}>
          {t('tr.short')}
        </button>
      </div>

      <div className="tt__row">
        <div className="tt__types" role="tablist">
          {(['market', 'limit'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}>
              {t(k === 'market' ? 'tr.market' : 'tr.limit')}
            </button>
          ))}
          <div className="tt__pro" ref={proBox}>
            <button type="button" role="tab" aria-selected={!!proName} aria-expanded={pro} onClick={() => setPro((v) => !v)}>
              {proName ? t(proName) : t('tr.pro')}
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M2 3.5 5 6.5l3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </svg>
            </button>
            {pro && (
              <div className="tt__menu" role="menu">
                {PRO.map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="menuitem"
                    aria-current={kind === k}
                    onClick={() => {
                      setKind(k);
                      setPro(false);
                    }}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="tt__mm" role="group">
          {(['cross', 'isolated'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {t(m === 'cross' ? 'tr.cross' : 'tr.isolated')}
            </button>
          ))}
        </div>
      </div>

      {(kind === 'stop' || kind === 'stoplimit') && field(t('tr.trigger'), trigger, setTrigger, 'USDC', midBtn(setTrigger))}
      {(kind === 'limit' || kind === 'stoplimit') && field(t('tr.lprice'), limit, setLimit, 'USDC', midBtn(setLimit))}
      {kind === 'limit' && (
        <div className="tt__seg" role="group" aria-label={t('tr.tif')}>
          {TIFS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tif === k} onClick={() => setTif(k)}>
              {k === 'POST' ? t('tr.post') : label}
            </button>
          ))}
        </div>
      )}
      {kind === 'trail' && (
        <div className="tt__trail">
          <span className="tt__lab">{t('tr.callback')}</span>
          <div className="tt__seg">
            {TRAIL.map((x) => (
              <button key={x} type="button" aria-pressed={callback === x} onClick={() => setCallback(x)}>
                {x}%
              </button>
            ))}
          </div>
        </div>
      )}
      {kind === 'scaled' && (
        <div className="tt__scaled">
          {field(t('tr.from'), from, setFrom, '')}
          {field(t('tr.to'), to, setTo, '')}
          <label className="tt__field">
            <span className="tt__lab">{t('tr.count')}</span>
            <input className="num" type="number" min={2} max={10} value={count} onChange={(e) => setCount(Math.max(2, Math.min(10, Number(e.target.value) || 2)))} />
          </label>
        </div>
      )}

      {field(
        t('tr.amount'),
        amount,
        setAmount,
        '',
        <span className="tt__unit" role="group">
          {(['usd', 'base'] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={(e) => {
                e.preventDefault();
                if (u === unit) return;
                if (qty > 0) setAmount(u === 'usd' ? notional.toFixed(2) : qty.toFixed(qdp));
                setUnit(u);
              }}
            >
              {u === 'usd' ? 'USDC' : base}
            </button>
          ))}
        </span>,
      )}

      {st.on || tnReady ? (
        <div className="tt__quick">
          {PCT.map((p) => (
            <button key={p} type="button" onClick={() => pctFill(p)}>
              {p}%
            </button>
          ))}
        </div>
      ) : (
        <div className="tt__quick">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setUnit('usd');
                setAmount(String(q));
              }}
            >
              ${q >= 1000 ? `${q / 1000}K` : q}
            </button>
          ))}
        </div>
      )}
      {(st.on || tnReady) && (
        <p className="tt__avail">
          {t('tr.avail')} <b className="num">{usd(avail)}</b>
          <button type="button" onClick={onDeposit}>
            {t('tr.deposit')}
          </button>
        </p>
      )}

      <div className="tt__lev" style={{ ['--heat' as string]: heat }}>
        <div className="tt__levtop">
          <span className="tt__lab">{t('tr.lev')}</span>
          <b className="num" data-hot={lev >= 15 ? '2' : lev >= 8 ? '1' : '0'}>
            {lev}×
          </b>
        </div>
        <input type="range" min={1} max={MAX_LEV} step={1} value={lev} aria-label={t('tr.lev')} onChange={(e) => setLev(Number(e.target.value))} />
        <div className="tt__ticks">
          {TICKS.map((x) => (
            <button key={x} type="button" aria-pressed={lev === x} onClick={() => setLev(x)}>
              {x}×
            </button>
          ))}
        </div>
      </div>

      <label className="tt__check">
        <input type="checkbox" checked={tpsl} onChange={(e) => setTpsl(e.target.checked)} />
        <span>{t('tr.tpsl')}</span>
      </label>
      {tpsl && (
        <div className="tt__tpsl">
          {field(t('tr.tp'), tp, setTp, tpPnl !== null ? fmtUsd(tpPnl) : 'USDC')}
          {field(t('tr.sl'), sl, setSl, slPnl !== null ? fmtUsd(slPnl) : 'USDC')}
          <div className="tt__risk">
            <span className="tt__lab">{t('tr.byrisk')}</span>
            <div className="tt__seg">
              {RISK.map((r) => (
                <button key={r} type="button" onClick={() => riskFill(r)}>
                  {r}%
                </button>
              ))}
            </div>
            <p>{t('tr.riskd')}</p>
          </div>
        </div>
      )}
      <label className="tt__check">
        <input type="checkbox" checked={reduce} onChange={(e) => setReduce(e.target.checked)} />
        <span>{t('tr.reduce')}</span>
      </label>

      <dl className="tt__sum">
        <div>
          <dt>{t('tr.entry')}</dt>
          <dd className="num">{price ? fmtFixed(price, dp) : '—'}</dd>
        </div>
        <div data-k="liq">
          <dt>{t('tr.liq')}</dt>
          <dd className="num">{liq ? fmtFixed(liq, dp) : '—'}</dd>
        </div>
        <div>
          <dt>{t('tr.value')}</dt>
          <dd className="num">{notional ? usd(notional) : '—'}</dd>
        </div>
        <div>
          <dt>{t('tr.margin')}</dt>
          <dd className="num">{margin ? usd(margin) : '—'}</dd>
        </div>
        <div>
          <dt>
            {t('tr.fee')} {kind === 'market' || kind === 'stop' || kind === 'trail' ? '0.06%' : '0.02%'}
          </dt>
          <dd className="num">{fee ? usd(fee) : '—'}</dd>
        </div>
        <div>
          <dt>{t('tr.funding8')}</dt>
          <dd className="num">{notional ? fmtUsd(funding) : '—'}</dd>
        </div>
      </dl>

      {tooSmall && <p className="tt__err">{t('tr.min', { n: info!.minNotional })}</p>}

      {appMode === 'practice' ? (
        <button type="button" className="tt__go" data-k={side === 1 ? 'long' : 'short'} disabled={!(qty > 0) || !!tooSmall} onClick={submit}>
          {t(side === 1 ? 'tr.long' : 'tr.short')} {base}
          <small>{t('tr.placed')}</small>
        </button>
      ) : tnReady ? (
        geo.blocked && !reduce ? (
          <GeoNote />
        ) : (
          <button type="button" className="tt__go" data-k={side === 1 ? 'long' : 'short'} disabled={!(qty > 0) || !!tooSmall || !!o.busy} onClick={submitLive}>
            {o.busy === 'order' ? t('tn.working') : `${t(side === 1 ? 'tr.long' : 'tr.short')} ${base}`}
            <small>{t('tn.onorderly')}</small>
          </button>
        )
      ) : (
        <button type="button" className="tt__go" disabled>
          {t('tn.setup')}
        </button>
      )}
      <p className="tt__hint">{t('tr.onchart')}</p>
    </div>
  );
}
