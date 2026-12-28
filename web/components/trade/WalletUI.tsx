'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { short, useWallet, XLAYER } from '@/lib/wallet';

const INSTALL = [
  { n: 'MetaMask', src: '/logos/metamask.svg', href: 'https://metamask.io/download' },
  { n: 'OKX Wallet', src: '/logos/okx.svg', href: 'https://web3.okx.com/download' },
  { n: 'Rabby', src: '/logos/rabby.svg', href: 'https://rabby.io' },
];

/** Tombol dompet di bar atas: sambungkan, atau alamat + jaringan + menu kecil. */
/** Tombol dompet. Di HP, setelah tersambung, tombol ini membuka menu samping (onMenu). */
export function WalletButton({ onMenu }: { onMenu?: () => void }) {
  const { t } = useLang();
  const w = useWallet();
  const [menu, setMenu] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  if (!w.address)
    return (
      <>
        <button type="button" className="btn btn--hot btn--sm" onClick={() => w.setOpen(true)}>
          {t('tr.connect')}
        </button>
        {onMenu && (
          <button type="button" className="wb__menubtn" aria-label={t('nav.menu')} onClick={onMenu}>
            <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </>
    );

  const wrong = w.chainId !== XLAYER;
  return (
    <div className="wb" ref={box}>
      <button
        type="button"
        className="wb__btn"
        aria-expanded={menu}
        aria-label={onMenu ? t('nav.menu') : undefined}
        onClick={() => (onMenu && window.innerWidth < 900 ? onMenu() : setMenu((m) => !m))}
      >
        {w.active && <img src={w.active.info.icon} alt="" width={18} height={18} />}
        <span className="num">{short(w.address)}</span>
        <i className="wb__net" data-ok={wrong ? '0' : '1'} aria-hidden="true" />
        {onMenu && (
          <svg className="wb__menuico" width="14" height="14" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <div className="wb__menu" data-open={menu ? '1' : '0'} role="menu">
        <p className="wb__chain">
          <img src="/logos/xlayer.png" alt="" width={16} height={16} />
          {wrong ? t('tr.wrongnet') : 'X Layer'}
        </p>
        {wrong && (
          <button type="button" role="menuitem" onClick={() => w.switchNet()}>
            {t('tr.wrongnet')}
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setMenu(false);
            w.disconnect();
          }}
        >
          {t('tr.disconnect')}
        </button>
      </div>
    </div>
  );
}

/** Jendela pilih dompet. Logo dompet datang dari dompet itu sendiri (EIP-6963). */
export function WalletModal() {
  const { t } = useLang();
  const w = useWallet();
  const panel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!w.open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && w.setOpen(false);
    document.addEventListener('keydown', esc);
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    return () => document.removeEventListener('keydown', esc);
  }, [w.open, w]);

  return (
    <div className="wm" data-open={w.open ? '1' : '0'} inert={!w.open}>
      <div className="wm__bg" onClick={() => w.setOpen(false)} />
      <div className="wm__panel" ref={panel} role="dialog" aria-modal="true" aria-label={t('tr.pick')}>
        <div className="wm__head">
          <h2>{t('tr.pick')}</h2>
          <button type="button" className="wm__x" aria-label={t('tr.close')} onClick={() => w.setOpen(false)}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {w.wallets.length ? (
          <ul className="wm__list">
            {w.wallets.map((f) => (
              <li key={f.info.uuid}>
                <button type="button" disabled={!!w.busy} onClick={() => w.connect(f.info.uuid)}>
                  <img src={f.info.icon} alt="" width={32} height={32} />
                  <span>{f.info.name}</span>
                  {w.busy === f.info.uuid && <em>{t('tr.waiting')}</em>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="wm__note">{t('tr.nowallet')}</p>
            <ul className="wm__list">
              {INSTALL.map((x) => (
                <li key={x.n}>
                  <a href={x.href} target="_blank" rel="noopener noreferrer">
                    <img src={x.src} alt="" width={32} height={32} />
                    <span>{x.n}</span>
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M4 10 10 4M5 4h5v5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="wm__soon">
          <img src="/logos/walletconnect.svg" alt="" width={20} height={14} />
          {t('tr.wc')}
        </p>
      </div>
    </div>
  );
}
