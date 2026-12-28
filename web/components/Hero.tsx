'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useOnScreen } from '@/lib/hooks';
import { BgVideo } from './BgVideo';
import { Arrow } from './Nav';
import { Ticker } from './Ticker';

export function Hero() {
  const { t } = useLang();
  const live = useLive();
  const [ref, on] = useOnScreen<HTMLElement>();

  useEffect(() => {
    // Kembali ke beranda selalu mulai dari hero, dan pembukaan penuh hanya sekali.
    try {
      history.scrollRestoration = 'manual';
    } catch {}
    return () => {
      document.documentElement.dataset.intro = 'repeat';
    };
  }, []);

  return (
    <section className="hero" ref={ref}>
      <BgVideo name="hero" active={on} className="hero__v" />
      <div className="hero__scrim" aria-hidden="true" />
      <div className="hero__body">
        <div className="hero__copy">
          <h1 className="hero__h">
            <span className="hero__l hero__l--a">{t('hero.a')}</span>
            <span className="hero__l hero__l--b">{t('hero.b')}</span>
          </h1>
          <p className="hero__sub">{t('hero.sub')}</p>
          <div className="hero__cta">
            <Link href="/trade" className="btn btn--hot">
              {t('cta.trade')}
              <Arrow />
            </Link>
            <a href="#markets" className="btn btn--line">
              {t('cta.markets')}
            </a>
          </div>
        </div>
        <div className="hero__chain">
          <img src="/logos/xlayer.png" width={20} height={20} alt="" />
          <span>{t('hero.block')}</span>
          <span className="num">{live?.block ? live.block.toLocaleString('en-US') : '—'}</span>
          <i className="pulse" aria-hidden="true" />
        </div>
      </div>
      <Ticker />
    </section>
  );
}
