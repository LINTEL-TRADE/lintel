'use client';

import { useState } from 'react';
import { useLang } from '@/lib/i18n';
import { shortCa, TOKEN } from '@/lib/token';

/** Alamat CA resmi dengan tombol salin. `short` = alamat dipendekkan (0xBE77…7777). */
export function CaCopy({ short = false, className = '' }: { short?: boolean; className?: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(TOKEN.address).catch(() => {});
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  const a = TOKEN.address;
  return (
    <button type="button" className={`cac ${className}`} onClick={copy} aria-label={`${t('ca.copyfull')}: ${a}`} data-done={done ? '1' : undefined}>
      <span className="cac__a num">
        {short ? (
          shortCa()
        ) : (
          <>
            {a.slice(0, -4)}
            <b>{a.slice(-4)}</b>
          </>
        )}
      </span>
      <span className="cac__btn">
        {done ? (
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3 8.5 3 3 7-7" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="5" y="5" width="8.5" height="8.5" rx="1.8" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M10.5 3V2.8A1.8 1.8 0 0 0 8.7 1H3.8A1.8 1.8 0 0 0 2 2.8v4.9a1.8 1.8 0 0 0 1.8 1.8H4" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
        )}
        {done ? t('rf.copied') : t('cac.copy')}
      </span>
    </button>
  );
}
