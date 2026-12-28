'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useLang } from '@/lib/i18n';
import { Wordmark } from './Logo';
import { XLogo } from './Social';
import { hrefOf, LINKS } from '@/lib/social';

export function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h9.5M8.5 3.5 13 8l-4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Nav({ solid = false }: { solid?: boolean }) {
  const { lang, setLang, t } = useLang();
  const ref = useRef<HTMLElement | null>(null);

  // Menu tembus di atas video, lalu menjadi padat setelah digulir.
  useEffect(() => {
    if (solid) return;
    const el = ref.current;
    if (!el) return;
    let was = false;
    const f = () => {
      const now = window.scrollY > 24;
      if (now !== was) {
        was = now;
        el.dataset.solid = now ? '1' : '0';
      }
    };
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, [solid]);

  return (
    <header className="nav" ref={ref} data-solid={solid ? '1' : '0'}>
      <Link href="/" className="nav__logo" aria-label="LINTEL">
        <Wordmark />
      </Link>
      <div className="nav__right">
        <a className="nav__x" href={hrefOf(LINKS.x)} aria-label="X" {...(LINKS.x ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <XLogo size={17} />
        </a>
        <div className="lang" role="group" aria-label="Language">
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            EN
          </button>
          <button type="button" aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>
            中文
          </button>
        </div>
        <Link href="/trade" className="btn btn--chalk btn--sm">
          {t('cta.trade')}
        </Link>
      </div>
    </header>
  );
}
