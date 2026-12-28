'use client';

import { useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet } from '@/lib/wallet';
import { fmtUsd } from '@/lib/format';
import { decimals, fmtFixed } from '@/lib/trade';
import { cancelOrder, closePos, posLiq, setPractice, setTpsl, upnl, usePractice, type Ctx, type Infos, type Prices, type Side } from '@/lib/practice';
import { toast } from '@/lib/toast';
import { tone, useEventText } from '@/lib/usePractice';
import { Coin } from '../Coin';

export type ShareData = { s: string; side: Side; lev: number; entry: number; exit: number; pnl: number; roe: number; open: boolean; practice: boolean };
type Tab = 'pos' | 'ord' | 'closed' | 'fills' | 'fund';

const when = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const qfmt = (q: number) => (q >= 100 ? q.toFixed(1) : q >= 1 ? q.toFixed(3) : q.toPrecision(3));

function Mkt({ s, side, lev, mode }: { s: string; side: Side; lev?: number; mode?: string }) {
  const { t } = useLang();
  return (
    <span className="pt__mkt">
      <Coin base={s} size={18} />
      <b>{s}</b>
      <em data-side={side}>
        {t(side === 1 ? 'tr.long' : 'tr.short')}
        {lev ? ` ${lev}×` : ''}
      </em>
      {mode === 'isolated' && <i>{t('tr.isolated')}</i>}
    </span>
  );
}

/** Panel bawah: posisi, order, riwayat dari akun latihan (atau kosong untuk akun sungguhan). */
export function Positions({ px, infos, ctx, onShare }: { px: Prices; infos: Infos; ctx: () => Ctx; onShare: (d: ShareData) => void }) {
  const { t } = useLang();
  const w = useWallet();
  const st = usePractice();
  const say = useEventText();
  const [tab, setTab] = useState<Tab>('pos');
  const [edit, setEdit] = useState<{ s: string; tp: string; sl: string } | null>(null);
  const dp = (s: string) => decimals(infos[s]?.tick ?? 0.01);

  const run = (r: { st: typeof st; ev: Parameters<typeof say>[0][] }) => {
    setPractice(r.st);
    r.ev.forEach((e) => toast(say(e), tone(e)));
  };

  const tabs: [Tab, Key, number?][] = [
    ['pos', 'tr.positions', st.on ? st.pos.length : undefined],
    ['ord', 'tr.orders', st.on ? st.ord.length : undefined],
    ['closed', 'tr.history'],
    ['fills', 'tr.fills'],
    ['fund', 'tr.fundh'],
  ];

  const empty = (
    <div className="ps__body">
      {st.on || w.address ? (
        <p>{t('tr.empty')}</p>
      ) : (
        <>
          <p>{t('tr.connectsee')}</p>
          <button type="button" className="btn btn--line btn--sm" onClick={() => w.setOpen(true)}>
            {t('tr.connect')}
          </button>
        </>
      )}
    </div>
  );

  let body = empty;
  if (st.on && tab === 'pos' && st.pos.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.lEntry')}</th>
            <th>{t('tr.mark')}</th>
            <th>{t('tr.h.liq')}</th>
            <th>{t('tr.h.margin')}</th>
            <th>{t('tr.h.pnl')}</th>
            <th>{t('tr.h.tpsl')}</th>
            <th aria-label={t('tr.h.close')} />
          </tr>
        </thead>
        <tbody>
          {st.pos.map((p) => {
            const m = px[p.s] ?? p.entry;
            const u = upnl(p, m);
            const margin = p.mode === 'isolated' ? p.margin : (p.qty * p.entry) / p.lev;
            const roe = margin > 0 ? (u / margin) * 100 : 0;
            const liq = posLiq(st, p, px, infos);
            const d = dp(p.s);
            const share = () => onShare({ s: p.s, side: p.side, lev: p.lev, entry: p.entry, exit: m, pnl: u, roe, open: true, practice: true });
            return (
              <tr key={p.s}>
                <td>
                  <Mkt s={p.s} side={p.side} lev={p.lev} mode={p.mode} />
                </td>
                <td className="num">
                  {qfmt(p.qty)}
                  <small>${fmtFixed(p.qty * m, 2)}</small>
                </td>
                <td className="num">{fmtFixed(p.entry, d)}</td>
                <td className="num">{fmtFixed(m, d)}</td>
                <td className="num pt__liq">{liq ? fmtFixed(liq, d) : '—'}</td>
                <td className="num">${fmtFixed(margin, 2)}</td>
                <td className={`num ${u >= 0 ? 'up' : 'down'}`}>
                  {fmtUsd(u)}
                  <small>
                    {roe >= 0 ? '+' : ''}
                    {roe.toFixed(2)}%
                  </small>
                </td>
                <td className="num">
                  {edit?.s === p.s ? (
                    <span className="pt__edit">
                      <input inputMode="decimal" placeholder={t('tr.lTp')} value={edit.tp} onChange={(e) => setEdit({ ...edit, tp: e.target.value })} />
                      <input inputMode="decimal" placeholder={t('tr.lSl')} value={edit.sl} onChange={(e) => setEdit({ ...edit, sl: e.target.value })} />
                      <button
                        type="button"
                        onClick={() => {
                          setPractice(setTpsl(st, p.s, Number(edit.tp) || undefined, Number(edit.sl) || undefined));
                          toast(t('pe.saved'));
                          setEdit(null);
                        }}
                      >
                        {t('tr.save')}
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="pt__tpsl" onClick={() => setEdit({ s: p.s, tp: p.tp ? String(p.tp) : '', sl: p.sl ? String(p.sl) : '' })}>
                      <span className="up">{p.tp ? fmtFixed(p.tp, d) : '—'}</span> / <span className="down">{p.sl ? fmtFixed(p.sl, d) : '—'}</span>
                    </button>
                  )}
                </td>
                <td className="pt__act">
                  <button type="button" onClick={share}>
                    {t('tr.h.share')}
                  </button>
                  <button type="button" onClick={() => run(closePos(st, p.s, ctx(), 0.5))}>
                    {t('tr.half')}
                  </button>
                  <button type="button" data-k="close" onClick={() => run(closePos(st, p.s, ctx()))}>
                    {t('tr.h.close')}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );

  const typeName = (ty: string, trig?: number): Key =>
    ty === 'limit' ? 'w.limit' : ty === 'stop' ? 'w.stop' : ty === 'stoplimit' ? 'w.stoplimit' : ty === 'trail' ? 'w.trail' : trig ? 'w.stop' : 'w.market';

  if (st.on && tab === 'ord' && st.ord.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.h.type')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.price')}</th>
            <th>{t('tr.h.trigger')}</th>
            <th>{t('tr.reduce')}</th>
            <th>{t('tr.time')}</th>
            <th>
              <button type="button" className="pt__all" onClick={() => setPractice({ ...st, ord: [] })}>
                {t('tr.cancelall')}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {st.ord.map((o) => (
            <tr key={o.id}>
              <td>
                <Mkt s={o.s} side={o.side} lev={o.lev} mode={o.mode} />
              </td>
              <td>
                {t(typeName(o.type))}
                {o.type === 'limit' && o.tif !== 'GTC' ? ` · ${o.tif}` : ''}
              </td>
              <td className="num">{qfmt(o.qty)}</td>
              <td className="num">{o.price ? fmtFixed(o.price, dp(o.s)) : '—'}</td>
              <td className="num">{o.type === 'trail' ? `${o.trail}%` : o.trigger ? fmtFixed(o.trigger, dp(o.s)) : '—'}</td>
              <td>{o.reduce ? '✓' : '—'}</td>
              <td className="num">{when(o.t)}</td>
              <td className="pt__act">
                <button
                  type="button"
                  data-k="close"
                  onClick={() => {
                    setPractice(cancelOrder(st, o.id));
                    toast(t('pe.cancelled'));
                  }}
                >
                  {t('tr.h.cancel')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );

  if (st.on && tab === 'closed' && st.closed.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.lEntry')}</th>
            <th>{t('tr.h.exit')}</th>
            <th>{t('tr.pnl')}</th>
            <th>{t('tr.h.reason')}</th>
            <th>{t('tr.time')}</th>
            <th aria-label={t('tr.h.share')} />
          </tr>
        </thead>
        <tbody>
          {st.closed.slice(0, 100).map((c) => {
            const margin = (c.qty * c.entry) / c.lev;
            const roe = margin > 0 ? (c.pnl / margin) * 100 : 0;
            return (
              <tr key={c.id}>
                <td>
                  <Mkt s={c.s} side={c.side} lev={c.lev} />
                </td>
                <td className="num">{qfmt(c.qty)}</td>
                <td className="num">{fmtFixed(c.entry, dp(c.s))}</td>
                <td className="num">{fmtFixed(c.exit, dp(c.s))}</td>
                <td className={`num ${c.pnl >= 0 ? 'up' : 'down'}`}>
                  {fmtUsd(c.pnl)}
                  <small>
                    {roe >= 0 ? '+' : ''}
                    {roe.toFixed(2)}%
                  </small>
                </td>
                <td>{t(`w.${c.why}` as Key)}</td>
                <td className="num">{when(c.t1)}</td>
                <td className="pt__act">
                  <button type="button" onClick={() => onShare({ s: c.s, side: c.side, lev: c.lev, entry: c.entry, exit: c.exit, pnl: c.pnl, roe, open: false, practice: true })}>
                    {t('tr.h.share')}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );

  if (st.on && tab === 'fills' && st.fills.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('tr.time')}</th>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.price')}</th>
            <th>{t('tr.fee')}</th>
            <th>{t('tr.pnl')}</th>
            <th>{t('tr.h.type')}</th>
          </tr>
        </thead>
        <tbody>
          {st.fills.slice(0, 100).map((f) => (
            <tr key={f.id}>
              <td className="num">{when(f.t)}</td>
              <td>
                <Mkt s={f.s} side={f.side} />
              </td>
              <td className="num">{qfmt(f.qty)}</td>
              <td className="num">{fmtFixed(f.price, dp(f.s))}</td>
              <td className="num">${fmtFixed(f.fee, 2)}</td>
              <td className={`num ${f.pnl > 0 ? 'up' : f.pnl < 0 ? 'down' : ''}`}>{f.pnl ? fmtUsd(f.pnl) : '—'}</td>
              <td>
                {t(`w.${f.why}` as Key)}
                {f.maker ? ' · maker' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );

  if (st.on && tab === 'fund' && st.funding.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('tr.time')}</th>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.h.rate')}</th>
            <th>{t('tr.h.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {st.funding.map((f, i) => (
            <tr key={`${f.t}${f.s}${i}`}>
              <td className="num">{when(f.t)}</td>
              <td>
                <span className="pt__mkt">
                  <Coin base={f.s} size={18} />
                  <b>{f.s}</b>
                </span>
              </td>
              <td className="num">{(f.rate * 100).toFixed(4)}%</td>
              <td className={`num ${f.amt >= 0 ? 'up' : 'down'}`}>{fmtUsd(f.amt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );

  return (
    <div className="ps">
      <div className="ps__tabs" role="tablist">
        {tabs.map(([k, label, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t(label)}
            {n ? <span className="ps__n">{n}</span> : null}
          </button>
        ))}
        {st.on && tab === 'pos' && st.pos.length > 1 && (
          <button
            type="button"
            className="ps__all"
            onClick={() => {
              let cur = st;
              for (const p of st.pos) {
                const r = closePos(cur, p.s, ctx());
                cur = r.st;
                r.ev.forEach((e) => toast(say(e), tone(e)));
              }
              setPractice(cur);
            }}
          >
            {t('tr.closeall')}
          </button>
        )}
      </div>
      <div className="ps__scroll" role="tabpanel">
        {body}
      </div>
    </div>
  );
}
