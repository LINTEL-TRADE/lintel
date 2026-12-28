'use client';

import Link from 'next/link';
import { useLang, type Key } from '@/lib/i18n';
import { Nav } from './Nav';

/** Halaman sementara yang jujur sampai halaman aslinya dibangun. */
export function Soon({ k }: { k: Key }) {
  const { t } = useLang();
  return (
    <>
      <Nav solid />
      <main className="soon">
        <h1 className="display">{t(k)}</h1>
        <Link href="/" className="btn btn--line">
          {t('soon.back')}
        </Link>
      </main>
    </>
  );
}
