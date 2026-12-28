'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Wordmark } from '../Logo';
import { WalletButton } from './WalletUI';
import { MobileNav } from './MobileNav';

export type Item = { href: string; k: Key; d?: Key };
export type Group = { k: Key; href?: string; items?: Item[] };
export const NAV: Group[] = [
  {
    k: 'nav.trade',
    items: [
      { href: '/trade', k: 'nav.perps', d: 'nav.perpsd' },
      { href: '/swap', k: 'nav.swap', d: 'nav.swapd' },
      { href: '/bridge', k: 'nav.bridge', d: 'nav.bridged' },
    ],
  },
  { k: 'nav.markets', href: '/markets' },
  { k: 'nav.portfolio', href: '/portfolio' },
  {
    k: 'nav.rewards',
    items: [
      { href: '/leaderboard', k: 'nav.leaderboard', d: 'nav.lbd' },
      { href: '/referral', k: 'nav.referral', d: 'nav.refd' },
      { href: '/rewards', k: 'nav.seasons', d: 'nav.ssd' },
    ],
  },
  {
    k: 'nav.more',
    items: [
      { href: '/alerts', k: 'nav.alerts', d: 'nav.alertsd' },
      { href: '/tools', k: 'nav.tools', d: 'nav.toolsd' },
      { href: '/learn', k: 'nav.learn', d: 'nav.learnd' },
      { href: '/docs', k: 'nav.docs', d: 'nav.docsd' },
    ],
  },
];

/** Bar menu app: menu dengan dropdown, info X Layer langsung, bahasa, dompet. */
export function TopBar() {
  const { lang, setLang, t } = useLang();
  const live = useLive();
  const path = usePathname();
  const [open, setOpen] = useState<Key | null>(null);
  const [drawer, setDrawer] = useState(false);
  const bar = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !bar.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  useEffect(() => setOpen(null), [path]);

  const active = (g: Group) => (g.href ? path === g.href : g.items?.some((i) => i.href === path));
  const gas = live?.gas;

  return (
    <header className="tb" ref={bar}>
      <Link href="/" className="tb__logo" aria-label="LINTEL">
        <Wordmark />
      </Link>
      <nav className="tb__nav" aria-label="Main">
        {NAV.map((g) =>
          g.href ? (
            <Link key={g.k} href={g.href} className="tb__item" aria-current={active(g) ? 'page' : undefined}>
              {t(g.k)}
            </Link>
          ) : (
            <div key={g.k} className="tb__grp">
              <button type="button" className="tb__item" aria-expanded={open === g.k} data-on={active(g) ? '1' : undefined} onClick={() => setOpen(open === g.k ? null : g.k)}>
                {t(g.k)}
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M2 3.5 5 6.5l3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                </svg>
              </button>
              {open === g.k && (
                <div className="tb__menu" role="menu">
                  {g.items!.map((i) => (
                    <Link key={i.href} href={i.href} role="menuitem" aria-current={path === i.href ? 'page' : undefined}>
                      <b>{t(i.k)}</b>
                      {i.d && <small>{t(i.d)}</small>}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
      </nav>
      <div className="tb__end">
        <span className="tb__chain" title="X Layer">
          <img src="/logos/xlayer.png" alt="" width={16} height={16} />
          <span className="num">#{live?.block ? live.block.toLocaleString('en-US') : '—'}</span>
          <i aria-hidden="true" />
          <span className="num">
            {t('nav.gas')} {gas ? `${gas < 0.1 ? gas.toFixed(3) : gas.toFixed(2)} gwei` : '—'}
          </span>
        </span>
        <button type="button" className="tb__lang" aria-label={t('nav.lang')} onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}>
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
            <path d="M1.5 8h13M8 1.5c2 2.2 2 10.8 0 13M8 1.5c-2 2.2-2 10.8 0 13" stroke="currentColor" strokeWidth="1.3" fill="none" />
          </svg>
          <span>{lang === 'en' ? 'EN' : '中文'}</span>
        </button>
        <WalletButton onMenu={() => setDrawer(true)} />
      </div>
      <MobileNav open={drawer} setOpen={setDrawer} />
    </header>
  );
}
