'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { shortCa, TOKEN } from '@/lib/token';

/*
 * Pengumuman CA resmi di atas semua halaman. Klik membuka /ca, tombol silang menutupnya
 * (diingat per alamat CA). Pesan berganti pelan; latar berisi teks berjalan.
 * Status buka/tutup dipasang sebelum gambar pertama oleh skrip di layout (html[data-ab]).
 */
export const AB_KEY = 'lintel.ab';
const MSGS: Key[] = ['ab.m1', 'ab.m2', 'ab.m3'];
const EVERY = 3800;

export function AnnounceBar() {
  const { t } = useLang();
  const [i, setI] = useState(0);
  const [closing, setClosing] = useState(false);
  const [gone, setGone] = useState(false);
  const hold = useRef(false);

  // Ganti pesan tiap beberapa detik; berhenti saat disorot atau tab tersembunyi.
  useEffect(() => {
    const id = setInterval(() => {
      if (!hold.current && !document.hidden) setI((x) => (x + 1) % MSGS.length);
    }, EVERY);
    return () => clearInterval(id);
  }, []);

  const close = () => {
    setClosing(true);
    try {
      localStorage.setItem(AB_KEY, TOKEN.address);
    } catch {}
    // Keluar cepat (200 ms), lalu ruangnya dilepas.
    setTimeout(() => {
      setGone(true);
      document.documentElement.dataset.ab = 'off';
    }, 200);
  };

  if (gone) return null;
  const reel = `${t('ab.official')} · ${TOKEN.address} · $${TOKEN.symbol} · ${TOKEN.chainName} · `;
  return (
    <div
      className="ab"
      data-closing={closing ? '1' : undefined}
      onPointerEnter={() => (hold.current = true)}
      onPointerLeave={() => (hold.current = false)}
      onFocus={() => (hold.current = true)}
      onBlur={() => (hold.current = false)}
    >
      <div className="ab__fx" aria-hidden="true">
        <i />
        <i />
        <i />
        <b />
      </div>
      <div className="ab__reel" aria-hidden="true">
        <span>{reel.repeat(4)}</span>
        <span>{reel.repeat(4)}</span>
      </div>
      <Link href="/ca" className="ab__link">
        <span className="ab__live">
          <i aria-hidden="true" />
          {t('ab.live')}
        </span>
        <span className="ab__msgs" aria-live="polite">
          {MSGS.map((k, j) => (
            <span key={k} className="ab__msg" data-s={j === i ? 'now' : j === (i + MSGS.length - 1) % MSGS.length ? 'out' : 'next'} aria-hidden={j !== i}>
              {t(k, { s: TOKEN.symbol, ca: shortCa() })}
            </span>
          ))}
        </span>
        <span className="ab__cta">
          {t('ab.cta')}
          <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h9.5M8.5 3.5 13 8l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </Link>
      <button type="button" className="ab__x" aria-label={t('ab.close')} onClick={close}>
        <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
