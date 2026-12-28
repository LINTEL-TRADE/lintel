'use client';

import { useLang } from '@/lib/i18n';
import { fmtUsd } from '@/lib/format';
import { fmtFixed } from '@/lib/trade';
import { useMode } from '@/lib/mode';
import { useOrderly } from '@/lib/orderly/useOrderly';
import { account, usePractice, type Infos, type Prices } from '@/lib/practice';

/** Ringkasan akun di bawah formulir order, plus tombol setor/tarik. */
export function AccountCard({ px, infos, onDeposit }: { px: Prices; infos: Infos; onDeposit: () => void }) {
  const { t } = useLang();
  const st = usePractice();
  const mode = useMode();
  const o = useOrderly();
  const a = st.on ? account(st, px, infos) : null;
  const tn = mode === 'live' && o.phase === 'ready' ? o.data.pos : null;
  const walletUsd = Object.entries(o.data.wallet).reduce((s, [k, v]) => s + v * (k === 'OKB' ? (px.OKB ?? 0) : 1), 0);
  const upnl = tn ? tn.rows.reduce((s, r) => s + (r.unsettled_pnl || 0), 0) : 0;
  const usd = (v: number) => `$${fmtFixed(v, 2)}`;
  const rows: [string, string, string?][] = tn
    ? [
        [t('tn.collat'), usd(tn.total_collateral_value)],
        [t('tn.unsettled'), fmtUsd(upnl), upnl >= 0 ? 'up' : 'down'],
        [t('tr.free'), usd(tn.free_collateral)],
        [t('tr.ratio'), tn.rows.length ? `${(tn.margin_ratio * 100).toFixed(2)}%` : '—', tn.rows.length && tn.margin_ratio < 0.1 ? 'down' : undefined],
        [t('tn.walletusd'), usd(walletUsd)],
      ]
    : [
        [t('tr.equity'), a ? usd(a.equity) : '—'],
        [t('pf.upnl'), a ? fmtUsd(a.upnl) : '—', a ? (a.upnl >= 0 ? 'up' : 'down') : undefined],
        [t('tr.free'), a ? usd(a.free) : '—'],
        [t('tr.ratio'), a ? `${(a.ratio * 100).toFixed(2)}%` : '—', a && a.ratio > 0.6 ? 'down' : undefined],
      ];
  return (
    <div className="ac">
      <p className="ac__k">
        {t('tr.acct')}
        {mode === 'live' ? <span data-tn="1">{t('tr.livemode')}</span> : st.on && <span>{t('tr.practice')}</span>}
      </p>
      <dl>
        {rows.map(([k, v, c]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={`num ${c ?? ''}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="ac__btns">
        <button type="button" className="btn btn--chalk btn--sm" onClick={onDeposit}>
          {t('tr.deposit')}
        </button>
        <button type="button" className="btn btn--line btn--sm" disabled={!tn} onClick={onDeposit}>
          {t('tr.withdraw')}
        </button>
      </div>
    </div>
  );
}
