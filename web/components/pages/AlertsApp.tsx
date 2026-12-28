'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { addAlert, clearHistory, removeAlert, setSound, useAlertState, valueOf, type AlertKind, type PriceAlert } from '@/lib/alerts';
import { alertText } from '@/lib/useAlertWatch';
import { change, NAMES } from '@/lib/markets';
import { fmtFixed, type Candle } from '@/lib/trade';
import { Coin } from '../Coin';
import { Chg } from '../Price';
import { Shell } from './Shell';

const KINDS: [AlertKind, Key][] = [
  ['price', 'al2.price'],
  ['change', 'al2.chg'],
  ['funding', 'al2.fund'],
];
const dpOf = (p: number) => (p >= 1000 ? 1 : p >= 1 ? 3 : 6);
const ago = (t: number) => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Grafik mini 72 jam; klik untuk memasang harga alert. */
function Mini({ s, target, onPick }: { s: string; target: number; onPick: (p: number) => void }) {
  const [c, setC] = useState<Candle[]>([]);
  useEffect(() => {
    let stop = false;
    fetch(`/api/candles?s=${s}&r=60`)
      .then((r) => r.json())
      .then((j) => !stop && setC((j.candles ?? []).slice(-72)))
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [s]);
  if (c.length < 2) return <div className="al2__mini al2__mini--wait" />;
  const vals = c.map((x) => x.c);
  let lo = Math.min(...vals, target || Infinity);
  let hi = Math.max(...vals, target || -Infinity);
  const pad = (hi - lo) * 0.12 || hi * 0.01;
  lo -= pad;
  hi += pad;
  const y = (v: number) => 140 - ((v - lo) / (hi - lo)) * 140;
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * 600).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = vals[vals.length - 1];
  return (
    <svg
      className="al2__mini"
      viewBox="0 0 600 140"
      preserveAspectRatio="none"
      role="img"
      aria-label={`${s} 72h`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const v = hi - ((e.clientY - r.top) / r.height) * (hi - lo);
        onPick(Number(v.toFixed(dpOf(v))));
      }}
    >
      <defs>
        <linearGradient id="alg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5b1f" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff5b1f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,140 ${pts} 600,140`} fill="url(#alg)" />
      <polyline points={pts} fill="none" stroke="#ff5b1f" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      {target > 0 && <line x1="0" x2="600" y1={y(target)} y2={y(target)} stroke="#f1efea" strokeWidth="1" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />}
      <circle cx="600" cy={y(last)} r="4" fill="#ff5b1f" />
    </svg>
  );
}

function Card({ a, now }: { a: PriceAlert; now: number | undefined }) {
  const { t } = useLang();
  const k = a.kind ?? 'price';
  const unit = k === 'price' ? '' : '%';
  const dist = now === undefined ? null : k === 'price' ? (Math.abs(a.price - now) / now) * 100 : Math.abs(a.price - now);
  const close = dist === null ? 0 : Math.max(0.04, 1 - dist / (k === 'price' ? 10 : k === 'change' ? 20 : 0.1));
  return (
    <li className="al2__card">
      <Coin base={a.s} size={26} />
      <div className="al2__ci">
        <b>{alertText(a, t)}</b>
        <span className="num">
          {t('al2.target')} {k === 'price' ? fmtFixed(a.price, dpOf(a.price)) : `${a.price}%`} · {t('al2.cur')} {now === undefined ? '—' : k === 'price' ? fmtFixed(now, dpOf(now)) : `${now.toFixed(k === 'funding' ? 4 : 2)}${unit}`}
        </span>
        <i className="al2__bar" style={{ ['--c' as string]: close.toFixed(3) }} aria-hidden="true" />
      </div>
      <div className="al2__cr">
        <span className="num">{dist === null ? '—' : `${dist.toFixed(k === 'funding' ? 4 : 2)}${k === 'price' ? '%' : unit} ${t('al2.away')}`}</span>
        <small className="num">{ago(a.t)}</small>
      </div>
      <button type="button" className="al2__x" aria-label={t('al.del')} onClick={() => removeAlert(a.id)}>
        ×
      </button>
    </li>
  );
}

export function AlertsApp() {
  const { t } = useLang();
  const live = useLive();
  const st = useAlertState();
  const [sym, setSym] = useState('BTC');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<AlertKind>('price');
  const [dir, setDir] = useState<1 | -1>(1);
  const [val, setVal] = useState('');
  const [perm, setPerm] = useState<string>('default');
  useEffect(() => {
    try {
      setPerm('Notification' in window ? Notification.permission : 'denied');
    } catch {}
  }, []);

  const maps = useMemo(() => {
    const px: Record<string, number> = {};
    const chg: Record<string, number> = {};
    const fund: Record<string, number> = {};
    for (const m of live?.markets ?? []) {
      px[m.s] = m.p;
      chg[m.s] = change(m);
      fund[m.s] = m.f;
    }
    return { px, chg, fund };
  }, [live]);
  const m = live?.markets.find((x) => x.s === sym);
  const cur = kind === 'price' ? m?.p : kind === 'change' ? (m ? change(m) : undefined) : m ? m.f * 100 : undefined;
  const sugg = q ? (live?.markets ?? []).filter((x) => x.s.includes(q.toUpperCase()) || (NAMES[x.s] ?? '').toUpperCase().includes(q.toUpperCase())).slice(0, 6) : [];
  const n = Number(val);
  const presets: number[] = kind === 'price' ? [-5, -2, 2, 5] : kind === 'change' ? [-10, -5, 5, 10] : [-0.01, 0.01, 0.03, 0.05];

  const add = () => {
    if (!(Number.isFinite(n) && val !== '') || cur === undefined) return;
    addAlert(sym, n, cur, kind, kind === 'price' ? undefined : dir);
    setVal('');
    try {
      setPerm(Notification.permission);
    } catch {}
  };

  return (
    <Shell title={t('al.page')} lead={t('al.lead')}>
      <section className="al2">
        <div className="pf__panel al2__new">
          <h2 className="pf__h">{t('al2.create')}</h2>
          <div className="al__pick">
            <div className="al2__mkt">
              <Coin base={sym} size={30} />
              <span>
                <b>{sym}USDC</b>
                <small>{NAMES[sym] ?? ''}</small>
              </span>
              <span className="num al2__px">
                {m ? fmtFixed(m.p, dpOf(m.p)) : '—'}
                <Chg v={m ? change(m) : undefined} />
              </span>
            </div>
            <input placeholder={t('tr.search')} value={q} onChange={(e) => setQ(e.target.value)} />
            {sugg.length > 0 && (
              <ul className="al__sugg">
                {sugg.map((x) => (
                  <li key={x.s}>
                    <button
                      type="button"
                      onClick={() => {
                        setSym(x.s);
                        setQ('');
                        setVal('');
                      }}
                    >
                      <Coin base={x.s} size={16} />
                      {x.s}
                      <small>{NAMES[x.s] ?? ''}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="tt__seg al2__kinds" role="group" aria-label={t('al2.cond')}>
            {KINDS.map(([k, l]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => (setKind(k), setVal(''))}>
                {t(l)}
              </button>
            ))}
          </div>
          {kind === 'price' ? (
            <>
              <Mini s={sym} target={n || 0} onPick={(p) => setVal(String(p))} />
              <p className="al2__tip">{t('al2.clickchart')}</p>
            </>
          ) : (
            <div className="al2__now">
              <span className="pf__k">{t('al2.cur')}</span>
              <b className={`num ${(cur ?? 0) >= 0 ? 'up' : 'down'}`}>{cur === undefined ? '—' : `${cur.toFixed(kind === 'funding' ? 4 : 2)}%`}</b>
              <div className="tt__seg">
                <button type="button" aria-pressed={dir === 1} onClick={() => setDir(1)}>
                  {t('al2.above')}
                </button>
                <button type="button" aria-pressed={dir === -1} onClick={() => setDir(-1)}>
                  {t('al2.below')}
                </button>
              </div>
            </div>
          )}
          <label className="tt__field">
            <span className="tt__lab">{t('al2.target')}</span>
            <input className="num" inputMode="decimal" value={val} placeholder={cur === undefined ? '0' : kind === 'price' ? fmtFixed(cur, dpOf(cur)) : cur.toFixed(2)} onChange={(e) => setVal(e.target.value.replace(/[^0-9.-]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && add()} />
            <em>{kind === 'price' ? 'USDC' : '%'}</em>
          </label>
          <div className="tt__quick">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  if (cur === undefined) return;
                  if (kind === 'price') setVal((cur * (1 + p / 100)).toFixed(dpOf(cur)));
                  else {
                    setVal(String(p));
                    setDir(p >= 0 ? 1 : -1);
                  }
                }}
              >
                {p > 0 ? '+' : ''}
                {p}%
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--hot al2__add" onClick={add}>
            {t('al.add')}
          </button>
        </div>

        <div className="al2__side">
          <div className="pf__panel">
            <h2 className="pf__h">
              {t('al2.active')} <span className="ps__n">{st.list.length}</span>
            </h2>
            <ul className="al2__list">
              {st.list.map((a) => (
                <Card key={a.id} a={a} now={valueOf(a, maps.px, maps.chg, maps.fund)} />
              ))}
              {!st.list.length && <li className="ab__none">{t('al.none')}</li>}
            </ul>
          </div>
          <div className="pf__panel">
            <h2 className="pf__h al2__hh">
              {t('al2.hist')}
              {st.hist.length > 0 && (
                <button type="button" onClick={clearHistory}>
                  {t('ch.clear').split(' ')[0]}
                </button>
              )}
            </h2>
            <ul className="al2__hist">
              {st.hist.map((a) => (
                <li key={`${a.id}${a.hit}`}>
                  <Coin base={a.s} size={16} />
                  <span>{alertText(a, t)}</span>
                  <small className="num">{a.hit ? ago(a.hit) : ''}</small>
                </li>
              ))}
              {!st.hist.length && <li className="ab__none">{t('al2.nohist')}</li>}
            </ul>
          </div>
          <div className="pf__panel al2__ch">
            <h2 className="pf__h">{t('al2.channels')}</h2>
            <div className="al2__row">
              <span>{t('al2.browser')}</span>
              {perm === 'granted' ? (
                <em className="up">{t('al2.on')}</em>
              ) : perm === 'denied' ? (
                <em className="down">{t('al2.blocked')}</em>
              ) : (
                <button type="button" className="btn btn--line btn--sm" onClick={() => Notification.requestPermission().then(setPerm).catch(() => {})}>
                  {t('al2.enable')}
                </button>
              )}
            </div>
            <div className="al2__row">
              <span>{t('al2.sound')}</span>
              <button type="button" role="switch" aria-checked={st.sound} className="tt__switch" onClick={() => setSound(!st.sound)}>
                <i aria-hidden="true" />
                <b>{st.sound ? t('al2.on') : t('al2.off')}</b>
              </button>
            </div>
            <div className="al2__row al2__soon">
              <span>{t('al2.tgsoon')}</span>
            </div>
            <p className="ab__note">{t('al.note')}</p>
          </div>
        </div>
      </section>
    </Shell>
  );
}
