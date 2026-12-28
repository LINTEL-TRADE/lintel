'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useReveal } from '@/lib/hooks';
import { NAMES, change, pick } from '@/lib/markets';
import { fmtPct, fmtUsdCompact } from '@/lib/format';
import { Coin } from './Coin';
import { Arrow } from './Nav';
import { Chg, Price } from './Price';

type Tab = 'top' | 'crypto' | 'stocks' | 'commod';
const TABS: { id: Tab; k: Key }[] = [
  { id: 'top', k: 'mk.top' },
  { id: 'crypto', k: 'mk.crypto' },
  { id: 'stocks', k: 'mk.stocks' },
  { id: 'commod', k: 'mk.commod' },
];

export function Markets() {
  const { t } = useLang();
  const live = useLive();
  const ref = useReveal<HTMLElement>();
  const [tab, setTab] = useState<Tab>('top');
  const rows = live ? pick(live.markets, tab, 8) : [];

  return (
    <section className="mk" id="markets" ref={ref}>
      <div className="mk__head">
        <div className="rv">
          <p className="mk__live">
            <i className="pulse" aria-hidden="true" />
            {t('mk.live')}
          </p>
          <h2 className="display">{t('mk.title', { n: live?.count ?? '130+' })}</h2>
        </div>
        <div className="mk__tabs rv rv--b" role="tablist">
          {TABS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>
              {t(x.k)}
            </button>
          ))}
        </div>
      </div>

      <div className="mk__table rv rv--b">
        <div className="mk__row mk__row--head">
          <span>{t('mk.market')}</span>
          <span>{t('mk.price')}</span>
          <span>24h</span>
          <span className="mk__c-range">{t('mk.range')}</span>
          <span className="mk__c-fund">{t('mk.funding')}</span>
          <span className="mk__c-vol">{t('mk.volume')}</span>
          <span />
        </div>
        {rows.length === 0 &&
          Array.from({ length: 8 }, (_, i) => (
            <div className="mk__row mk__row--wait" key={i}>
              <span className="mk__m">
                <span className="coin coin--none" style={{ width: 36, height: 36 }} />
              </span>
            </div>
          ))}
        {rows.map((m) => {
          const pos = m.h > m.l ? Math.min(100, Math.max(0, ((m.p - m.l) / (m.h - m.l)) * 100)) : 50;
          return (
            <Link href="/trade" className="mk__row" key={m.s}>
              <span className="mk__m">
                <Coin base={m.s} size={36} />
                <b>{m.s}</b>
                <i>{NAMES[m.s] ?? ''}</i>
              </span>
              <Price v={m.p} className="mk__p" />
              <Chg v={change(m)} />
              <span className="mk__range mk__c-range" aria-hidden="true">
                <i style={{ transform: `translateX(${pos.toFixed(1)}%)` }} />
              </span>
              <span className="num mk__c-fund">{fmtPct(m.f * 100, 4)}</span>
              <span className="num mk__c-vol">{fmtUsdCompact(m.v)}</span>
              <span className="mk__go">
                <Arrow />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
