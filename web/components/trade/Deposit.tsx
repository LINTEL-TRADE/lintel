'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { setPractice, START_BAL, usePractice } from '@/lib/practice';
import { fmtFixed } from '@/lib/trade';
import { Coin } from '../Coin';
import { useMode } from '@/lib/mode';
import { LiveFunds } from './LiveSetup';

type Tab = 'deposit' | 'swap' | 'bridge';
const TABS: [Tab, Key][] = [
  ['deposit', 'dp.deposit'],
  ['swap', 'dp.swap'],
  ['bridge', 'dp.bridge'],
];
const COLL = [
  { n: 'USDT0', src: '/logos/usdt0.png', w: 1, cap: '' },
  { n: 'USDC', src: '/logos/usdc.svg', w: 1, cap: '' },
  { n: 'USDG', src: '/logos/usdg.svg', w: 0.98, cap: '' },
  { n: 'OKB', src: '/logos/okb.png', w: 0.75, cap: '1,000 OKB' },
];
const CHAINS = ['Ethereum', 'Arbitrum', 'Base', 'BNB Chain', 'Optimism', 'Polygon', 'Solana'];
const VAULT = '0x816f722424B49Cf1275cc86DA9840Fbd5a6167e9';

/** Panel tambah dana: setor dari X Layer, tukar OKB ke USDT0, atau bridge dari chain lain. */
export function Deposit({ open, onClose, okb }: { open: boolean; onClose: () => void; okb: number }) {
  const { t } = useLang();
  const st = usePractice();
  const mode = useMode();
  const [tab, setTab] = useState<Tab>('deposit');
  const [amt, setAmt] = useState('10');
  const panel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    panel.current?.querySelector<HTMLElement>('[role=tab]')?.focus();
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  const n = Number(amt) || 0;
  const value = n * okb;

  return (
    <div className="wm" data-open={open ? '1' : '0'} inert={!open}>
      <div className="wm__bg" onClick={onClose} />
      <div className="wm__panel dp" ref={panel} role="dialog" aria-modal="true" aria-label={t('dp.title')}>
        <div className="wm__head">
          <h2>{t('dp.title')}</h2>
          <button type="button" className="wm__x" aria-label={t('tr.close')} onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {mode === 'live' ? (
          <div className="dp__body">
            <p className="dp__lead">
              <img src="/logos/xlayer.png" alt="" width={18} height={18} />
              {t('dp.from')}
            </p>
            <LiveFunds />
            <p className="dp__note">
              {t('dp.vault')}{' '}
              <a className="num" href={`https://www.oklink.com/xlayer/address/${VAULT}`} target="_blank" rel="noopener noreferrer">
                {VAULT.slice(0, 6)}…{VAULT.slice(-4)}
              </a>
            </p>
          </div>
        ) : (
          <>
        <div className="dp__tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {t(label)}
            </button>
          ))}
        </div>

        {tab === 'deposit' && (
          <div className="dp__body">
            <p className="dp__lead">
              <img src="/logos/xlayer.png" alt="" width={18} height={18} />
              {t('dp.from')}
            </p>
            <table className="dp__tbl">
              <thead>
                <tr>
                  <th>{t('dp.asset')}</th>
                  <th>{t('dp.weight')}</th>
                  <th>{t('dp.cap')}</th>
                </tr>
              </thead>
              <tbody>
                {COLL.map((c) => (
                  <tr key={c.n}>
                    <td>
                      {c.src ? <Coin base={c.n} src={c.src} size={20} /> : <span className="coin coin--none" style={{ width: 20, height: 20 }} aria-hidden="true" />}
                      {c.n}
                    </td>
                    <td className="num">
                      <i className="dp__w" style={{ ['--w' as string]: c.w }} aria-hidden="true" />
                      {Math.round(c.w * 100)}%
                    </td>
                    <td className="num">{c.cap || t('dp.nocap')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="dp__note">
              {t('dp.vault')}{' '}
              <a className="num" href={`https://www.oklink.com/xlayer/address/${VAULT}`} target="_blank" rel="noopener noreferrer">
                {VAULT.slice(0, 6)}…{VAULT.slice(-4)}
              </a>
            </p>
            <p className="dp__note">{t('dp.fee')}</p>
          </div>
        )}

        {tab === 'swap' && (
          <div className="dp__body">
            <p className="dp__lead">{t('dp.swapd')}</p>
            <label className="dp__in">
              <span>{t('dp.pay')}</span>
              <input className="num" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
              <em>
                <Coin base="OKB" src="/logos/okb.png" size={18} /> OKB
              </em>
            </label>
            <div className="dp__in dp__out">
              <span>{t('dp.get')}</span>
              <b className="num">{value ? fmtFixed(value, 2) : '—'}</b>
              <em>
                <Coin base="USDT0" src="/logos/usdt0.png" size={18} /> USDT0
              </em>
            </div>
            <dl className="dp__sum">
              <div>
                <dt>{t('dp.rate')}</dt>
                <dd className="num">1 OKB ≈ ${okb ? fmtFixed(okb, 2) : '—'}</dd>
              </div>
              <div>
                <dt>{t('dp.more')}</dt>
                <dd className="num up">{value ? `+$${fmtFixed(value * 0.25, 2)} (+33%)` : '—'}</dd>
              </div>
            </dl>
          </div>
        )}

        {tab === 'bridge' && (
          <div className="dp__body">
            <p className="dp__lead">{t('dp.bridged')}</p>
            <p className="dp__k">{t('dp.chains')}</p>
            <ul className="dp__chains">
              {CHAINS.map((c) => (
                <li key={c}>{c}</li>
              ))}
              <li data-to="1">
                <img src="/logos/xlayer.png" alt="" width={16} height={16} /> X Layer
              </li>
            </ul>
          </div>
        )}

        {st.on ? (
          <button
            type="button"
            className="btn btn--hot dp__go"
            onClick={() => {
              setPractice({ ...st, bal: Math.max(st.bal, START_BAL) });
              onClose();
            }}
          >
            {t('dp.topup')}
          </button>
        ) : (
          <button type="button" className="btn btn--line dp__go" disabled>
            {t('tr.soon')}
          </button>
        )}
        <p className="dp__soon">{t('dp.soon')}</p>
          </>
        )}
      </div>
    </div>
  );
}
