'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { addAlert, removeAlert, useAlerts } from '@/lib/alerts';
import { decimals, fmtFixed } from '@/lib/trade';
import { Coin } from '../Coin';

/** Lonceng alert di bar pasar: tambah harga, lihat dan hapus alert. */
export function AlertBell({ base, mark, tick }: { base: string; mark: number; tick: number }) {
  const { t } = useLang();
  const alerts = useAlerts();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const box = useRef<HTMLDivElement | null>(null);
  const dp = decimals(tick);

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const add = () => {
    const p = Number(val);
    if (!(p > 0) || !mark) return;
    addAlert(base, p, mark);
    setVal('');
  };

  return (
    <div className="ab" ref={box}>
      <button
        type="button"
        className="ab__btn"
        aria-label={t('al.title')}
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          if (!val && mark) setVal(mark.toFixed(dp));
        }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2a4 4 0 0 0-4 4v2.5L2.8 11h10.4L12 8.5V6a4 4 0 0 0-4-4Zm-1.6 11a1.6 1.6 0 0 0 3.2 0" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
        </svg>
        {alerts.length > 0 && <span className="num">{alerts.length}</span>}
      </button>
      {open && (
        <div className="ab__pop" role="dialog" aria-label={t('al.title')}>
          <p className="ab__k">{t('al.when', { s: base })}</p>
          <div className="ab__add">
            <input className="num" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^0-9.]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && add()} />
            <button type="button" className="btn btn--hot btn--sm" onClick={add}>
              {t('al.add')}
            </button>
          </div>
          <ul className="ab__list">
            {alerts.map((a) => (
              <li key={a.id}>
                <Coin base={a.s} size={16} />
                <b>{a.s}</b>
                <span className={a.dir === 1 ? 'up' : 'down'}>{t(a.dir === 1 ? 'al.above' : 'al.below')}</span>
                <span className="num">{fmtFixed(a.price, a.s === base ? dp : a.price >= 100 ? 2 : 4)}</span>
                <button type="button" aria-label={t('al.del')} onClick={() => removeAlert(a.id)}>
                  ×
                </button>
              </li>
            ))}
            {!alerts.length && <li className="ab__none">{t('al.none')}</li>}
          </ul>
          <p className="ab__note">{t('al.note')}</p>
        </div>
      )}
    </div>
  );
}
