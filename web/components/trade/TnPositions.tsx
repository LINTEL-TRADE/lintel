'use client';

import { useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { fmtUsd } from '@/lib/format';
import { decimals, fmtFixed } from '@/lib/trade';
import { useOrderly } from '@/lib/orderly/useOrderly';
import * as T from '@/lib/orderly/trade';
import { toast } from '@/lib/toast';
import type { Infos } from '@/lib/practice';
import { Coin } from '../Coin';

type Tab = 'pos' | 'ord' | 'hist' | 'fills' | 'fund';
const when = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function Mkt({ sym, side, lev }: { sym: string; side: 1 | -1; lev?: number }) {
  const { t } = useLang();
  const b = T.baseOf(sym);
  return (
    <span className="pt__mkt">
      <Coin base={b} size={18} />
      <b>{b}</b>
      <em data-side={side}>
        {t(side === 1 ? 'tr.long' : 'tr.short')}
        {lev ? ` ${lev}×` : ''}
      </em>
    </span>
  );
}

/** Panel bawah untuk akun Live (data sungguhan dari Orderly). */
export function TnPositions({ infos }: { infos: Infos }) {
  const { t } = useLang();
  const o = useOrderly();
  const [tab, setTab] = useState<Tab>('pos');
  const d = o.data;
  const dp = (sym: string) => decimals(infos[T.baseOf(sym)]?.tick ?? 0.01);
  const rows = (d.pos?.rows ?? []).filter((r) => r.position_qty !== 0);
  const open = [...d.orders, ...d.algos.map((a) => ({ ...a, order_id: a.algo_order_id, type: a.algo_type, price: a.price ?? null, executed_quantity: 0, status: 'ALGO', reduce_only: false }))];

  const close = (r: T.OPos) => {
    const a = o.acc();
    if (!a) return;
    o.run('close', async () => {
      await T.placeOrder(a, { symbol: r.symbol, order_type: 'MARKET', side: r.position_qty > 0 ? 'SELL' : 'BUY', order_quantity: Math.abs(r.position_qty), reduce_only: true });
      toast(t('tn.closing'), 'plain');
      o.refresh();
    });
  };
  const cancel = (x: (typeof open)[number]) => {
    const a = o.acc();
    if (!a) return;
    o.run('cancel', async () => {
      if (x.status === 'ALGO') await T.cancelAlgo(a, x.order_id, x.symbol);
      else await T.cancelOrder(a, x.order_id, x.symbol);
      toast(t('tn.cancelled'));
      o.refresh();
    });
  };

  const tabs: [Tab, Key, number?][] = [
    ['pos', 'tr.positions', rows.length],
    ['ord', 'tr.orders', open.length],
    ['hist', 'tr.history'],
    ['fills', 'tr.fills'],
    ['fund', 'tr.fundh'],
  ];

  let body: React.ReactNode = <div className="ps__body"><p>{o.phase === 'ready' ? t('tr.empty') : t('tn.here')}</p></div>;
  if (o.phase === 'ready' && tab === 'pos' && rows.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.lEntry')}</th>
            <th>{t('tr.mark')}</th>
            <th>{t('tr.h.liq')}</th>
            <th>{t('tn.unsettled')}</th>
            <th aria-label={t('tr.h.close')} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.symbol}>
              <td>
                <Mkt sym={r.symbol} side={r.position_qty > 0 ? 1 : -1} lev={r.leverage} />
              </td>
              <td className="num">
                {Math.abs(r.position_qty)}
                <small>${fmtFixed(Math.abs(r.position_qty) * r.mark_price, 2)}</small>
              </td>
              <td className="num">{fmtFixed(r.average_open_price, dp(r.symbol))}</td>
              <td className="num">{fmtFixed(r.mark_price, dp(r.symbol))}</td>
              <td className="num pt__liq">{r.est_liq_price ? fmtFixed(r.est_liq_price, dp(r.symbol)) : '—'}</td>
              <td className={`num ${r.unsettled_pnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(r.unsettled_pnl)}</td>
              <td className="pt__act">
                <button type="button" data-k="close" disabled={!!o.busy} onClick={() => close(r)}>
                  {t('tr.h.close')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (o.phase === 'ready' && tab === 'ord' && open.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.h.type')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.price')}</th>
            <th>{t('tr.h.trigger')}</th>
            <th>{t('tr.time')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {open.map((x) => (
            <tr key={`${x.status}${x.order_id}`}>
              <td>
                <Mkt sym={x.symbol} side={x.side === 'BUY' ? 1 : -1} />
              </td>
              <td>{x.type}</td>
              <td className="num">{x.quantity}</td>
              <td className="num">{x.price ? fmtFixed(x.price, dp(x.symbol)) : '—'}</td>
              <td className="num">{'trigger_price' in x && typeof x.trigger_price === 'number' && x.trigger_price ? fmtFixed(x.trigger_price, dp(x.symbol)) : '—'}</td>
              <td className="num">{when(x.created_time)}</td>
              <td className="pt__act">
                <button type="button" data-k="close" disabled={!!o.busy} onClick={() => cancel(x)}>
                  {t('tr.h.cancel')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (o.phase === 'ready' && tab === 'hist' && d.hist.length)
    body = (
      <table className="pt">
        <thead>
          <tr>
            <th>{t('fx.mkt')}</th>
            <th>{t('tr.size')}</th>
            <th>{t('tr.lEntry')}</th>
            <th>{t('tr.h.exit')}</th>
            <th>{t('tr.pnl')}</th>
            <th>{t('tr.time')}</th>
          </tr>
        </thead>
        <tbody>
          {d.hist.map((h) => (
            <tr key={h.position_id}>
              <td>
                <Mkt sym={h.symbol} side={h.side === 'LONG' ? 1 : -1} lev={h.leverage} />
              </td>
              <td className="num">{h.closed_position_qty}</td>
              <td className="num">{fmtFixed(h.avg_open_price, dp(h.symbol))}</td>
              <td className="num">{h.avg_close_price ? fmtFixed(h.avg_close_price, dp(h.symbol)) : '—'}</td>
              <td className={`num ${h.realized_pnl >= 0 ? 'up' : 'down'}`}>{fmtUsd(h.realized_pnl)}</td>
              <td className="num">{when(h.close_timestamp || h.open_timestamp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (o.phase === 'ready' && tab === 'fills' && d.trades.length)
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
          </tr>
        </thead>
        <tbody>
          {d.trades.map((x) => (
            <tr key={x.id}>
              <td className="num">{when(x.executed_timestamp)}</td>
              <td>
                <Mkt sym={x.symbol} side={x.side === 'BUY' ? 1 : -1} />
              </td>
              <td className="num">{x.executed_quantity}</td>
              <td className="num">{fmtFixed(x.executed_price, dp(x.symbol))}</td>
              <td className="num">${fmtFixed(x.fee, 4)}</td>
              <td className={`num ${x.realized_pnl > 0 ? 'up' : x.realized_pnl < 0 ? 'down' : ''}`}>{x.realized_pnl ? fmtUsd(x.realized_pnl) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (o.phase === 'ready' && tab === 'fund' && d.fund.length)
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
          {d.fund.map((f, i) => (
            <tr key={`${f.created_time}${f.symbol}${i}`}>
              <td className="num">{when(f.created_time)}</td>
              <td>{T.baseOf(f.symbol)}</td>
              <td className="num">{(f.funding_rate * 100).toFixed(4)}%</td>
              <td className={`num ${f.payment_type === 'Receive' ? 'up' : 'down'}`}>{fmtUsd(f.payment_type === 'Receive' ? Math.abs(f.funding_fee) : -Math.abs(f.funding_fee))}</td>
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
        <span className="ps__tn">{t('tr.livemode')}</span>
      </div>
      <div className="ps__scroll" role="tabpanel">
        {body}
      </div>
    </div>
  );
}
