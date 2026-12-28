'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { TOKEN } from '@/lib/token';
import { fmtUsdCompact } from '@/lib/format';
import { CaCopy } from './CaCopy';
import { Arrow } from './Nav';

/** Pita CA resmi di bawah hero halaman depan: alamat + salin, harga dan market cap, tombol ke halaman CA. */
export function CaStrip() {
  const { t } = useLang();
  const [m, setM] = useState<{ priceUsd: number; mcapUsd: number; change: number } | null>(null);
  useEffect(() => {
    let stop = false;
    const load = () =>
      fetch('/api/ltt?tf=3600')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => !stop && j && setM({ priceUsd: j.priceUsd, mcapUsd: j.mcapUsd, change: j.change }))
        .catch(() => {});
    load();
    const id = setInterval(() => !document.hidden && load(), 30000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);
  return (
    <section className="cas" aria-label={t('ca.title')}>
      <div className="cas__id">
        <img src="/ltt.png" alt="" width={44} height={44} />
        <div>
          <p className="cas__k">
            <i aria-hidden="true" />
            {t('cas.k')}
          </p>
          <p className="cas__h">
            {TOKEN.name} <span>${TOKEN.symbol}</span>
          </p>
        </div>
      </div>
      <CaCopy className="cas__copy" />
      {m && (
        <dl className="cas__m">
          <div>
            <dt>{t('lt.price')}</dt>
            <dd className="num">${m.priceUsd.toFixed(Math.min(12, Math.max(4, Math.ceil(-Math.log10(m.priceUsd || 1e-12)) + 3)))}</dd>
          </div>
          <div>
            <dt>{t('lt.mcap')}</dt>
            <dd className="num">
              {fmtUsdCompact(m.mcapUsd)} <small className={m.change >= 0 ? 'cas__up' : 'cas__dn'}>{m.change >= 0 ? '+' : ''}{m.change.toFixed(1)}%</small>
            </dd>
          </div>
        </dl>
      )}
      <Link href="/ca" className="btn btn--hot cas__go">
        {t('cas.go')}
        <Arrow />
      </Link>
    </section>
  );
}
