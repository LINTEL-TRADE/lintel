'use client';

import Link from 'next/link';
import { useLang } from '@/lib/i18n';
import { useOnScreen, useReveal } from '@/lib/hooks';
import { BgVideo } from './BgVideo';
import { Wordmark } from './Logo';
import { Arrow } from './Nav';
import { SocialRow } from './Social';
import { CaCopy } from './CaCopy';
import { hrefOf, LINKS } from '@/lib/social';

export function Closing() {
  const { t } = useLang();
  const [ref, on] = useOnScreen<HTMLElement>('200px');
  const reveal = useReveal<HTMLDivElement>();

  return (
    <section className="end" ref={ref}>
      <BgVideo name="closing" active={on} className="end__v" />
      <div className="end__scrim" aria-hidden="true" />

      <div className="end__mid" ref={reveal}>
        <h2 className="end__h rv">{t('end.title')}</h2>
        <div className="rv rv--b">
          <Link href="/trade" className="btn btn--hot btn--xl">
            {t('cta.trade')}
            <Arrow />
          </Link>
        </div>
      </div>

      <footer className="ft">
        <div className="ft__brand">
          <Link href="/" className="ft__logo" aria-label="LINTEL">
            <Wordmark />
          </Link>
          <p className="ft__tag">{t('ft.tag')}</p>
          <div className="ft__ca">
            <p className="ft__h">{t('ft.ca')}</p>
            <CaCopy />
            <Link href="/ca" className="ft__calink">
              {t('cas.go')} →
            </Link>
          </div>
          <SocialRow />
        </div>
        <nav className="ft__cols" aria-label="Footer">
          <div>
            <p className="ft__h">{t('ft.product')}</p>
            <Link href="/trade">{t('nav.perps')}</Link>
            <Link href="/swap">{t('nav.swap')}</Link>
            <Link href="/bridge">{t('nav.bridge')}</Link>
            <Link href="/portfolio">{t('nav.portfolio')}</Link>
          </div>
          <div>
            <p className="ft__h">{t('ft.resources')}</p>
            <Link href="/docs">{t('nav.docs')}</Link>
            <Link href="/learn">{t('nav.learn')}</Link>
            <Link href="/referral">{t('nav.referral')}</Link>
          </div>
          <div>
            <p className="ft__h">{t('ft.legal')}</p>
            <a href={hrefOf(LINKS.terms)}>{t('ft.terms')}</a>
            <a href={hrefOf(LINKS.privacy)}>{t('ft.privacy')}</a>
            <Link href="/docs#risk">{t('ft.riskl')}</Link>
          </div>
        </nav>
        <div className="ft__base">
          <p className="ft__built">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/order.png" alt="" width={18} height={18} loading="lazy" />
            {t('ft.built')}
          </p>
          <p className="ft__copy num">© 2026 LINTEL</p>
          <p className="ft__risk">{t('ft.risk')}</p>
        </div>
      </footer>
    </section>
  );
}
