'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { short, useWallet, XLAYER } from '@/lib/wallet';
import { Wordmark } from '../Logo';
import { SocialRow } from '../Social';
import { NAV } from './TopBar';

/*
 * Menu samping untuk HP, muncul dari kanan (dekat tombol dompet/menu yang membukanya).
 * Dibuka dengan tombol atau geser dari tepi kanan layar; ditutup dengan geser ke kanan
 * (cukup sentakan cepat), ketuk latar, atau Escape.
 * Saat digeser, panel mengikuti jari langsung; saat dilepas, transisi CSS yang menyelesaikan.
 */
const EDGE = 22;
const FLICK = 0.11; // px per ms

/** Gerakan geser untuk membuka/menutup panel. */
function useSwipe(panel: React.RefObject<HTMLDivElement | null>, bg: React.RefObject<HTMLDivElement | null>, openRef: React.RefObject<boolean>, setOpen: (v: boolean) => void) {
  useEffect(() => {
    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let t0 = 0;
    let mode: 'open' | 'close' | null = null;
    let axis: 'x' | 'y' | null = null;
    let dx = 0;
    const w = () => panel.current?.offsetWidth || 320;
    const paint = (off: number) => {
      const p = panel.current;
      const b = bg.current;
      if (!p || !b) return;
      p.style.transition = 'none';
      b.style.transition = 'none';
      p.style.transform = `translateX(${off}px)`;
      b.style.opacity = String(Math.max(0, Math.min(1, 1 - off / w())));
      b.style.visibility = 'visible';
    };
    const clear = () => {
      for (const el of [panel.current, bg.current]) {
        if (!el) continue;
        el.style.transition = '';
        el.style.transform = '';
        el.style.opacity = '';
        el.style.visibility = '';
      }
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || window.innerWidth >= 900 || id !== null) return;
      const inside = panel.current?.contains(e.target as Node) || bg.current?.contains(e.target as Node);
      if (openRef.current && inside) mode = 'close';
      else if (!openRef.current && e.clientX >= window.innerWidth - EDGE) mode = 'open';
      else return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      t0 = performance.now();
      axis = null;
      dx = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id || !mode) return;
      const mx = e.clientX - x0;
      const my = e.clientY - y0;
      if (!axis) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
        if (axis === 'y') {
          id = null;
          mode = null;
          return;
        }
      }
      dx = mx;
      // Panel di kanan: geser ke kanan = menutup. Menarik melewati batas diberi hambatan.
      const off = mode === 'close' ? (dx < 0 ? dx * 0.15 : dx) : Math.max(0, w() + dx);
      paint(Math.max(off, -24));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id || !mode) return;
      const v = Math.abs(dx) / Math.max(1, performance.now() - t0);
      const m = mode;
      id = null;
      mode = null;
      clear();
      if (axis !== 'x') return;
      if (m === 'close') setOpen(!(dx > 0 && (v > FLICK || dx > w() * 0.35)));
      else setOpen(dx < 0 && (v > FLICK || -dx > w() * 0.35));
    };
    document.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
    };
  }, [panel, bg, openRef, setOpen]);
}

export function MobileNav({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { lang, setLang, t } = useLang();
  const live = useLive();
  const w = useWallet();
  const path = usePathname();
  const [copied, setCopied] = useState(false);
  const panel = useRef<HTMLDivElement | null>(null);
  const bg = useRef<HTMLDivElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useSwipe(panel, bg, openRef, setOpen);

  // Tutup saat pindah halaman.
  useEffect(() => setOpen(false), [path, setOpen]);

  // Kunci gulir halaman, Escape untuk menutup, fokus ke tautan pertama.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', esc);
    panel.current?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = prev;
      document.removeEventListener('keydown', esc);
    };
  }, [open, setOpen]);

  if (!mounted) return null;
  const gas = live?.gas;
  return createPortal(
    <div className="md" data-open={open ? '1' : '0'}>
      <div className="md__bg" ref={bg} onClick={() => setOpen(false)} />
      <div className="md__panel" ref={panel} role="dialog" aria-modal="true" aria-label={t('nav.menu')} inert={!open}>
        <div className="md__top">
          <Link href="/" aria-label="LINTEL" className="md__logo">
            <Wordmark />
          </Link>
          <button type="button" className="md__x" aria-label={t('tr.close')} onClick={() => setOpen(false)}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="md__wallet">
          {w.address ? (
            <>
              <div className="md__who">
                {w.active && <img src={w.active.info.icon} alt="" width={28} height={28} />}
                <div>
                  <small>{t('md.connected', { w: w.active?.info.name ?? 'wallet' })}</small>
                  <b className="num">{short(w.address)}</b>
                </div>
                <i className="wb__net" data-ok={w.chainId === XLAYER ? '1' : '0'} aria-hidden="true" />
              </div>
              <div className="md__wbtns">
                {w.chainId !== XLAYER ? (
                  <button type="button" className="btn btn--hot btn--sm" onClick={() => w.switchNet()}>
                    {t('tr.wrongnet')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--line btn--sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(w.address!).catch(() => {});
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1400);
                    }}
                  >
                    {copied ? t('rf.copied') : t('md.copy')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--line btn--sm md__dis"
                  onClick={() => {
                    w.disconnect();
                    setOpen(false);
                  }}
                >
                  {t('tr.disconnect')}
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn--hot btn--sm md__conn"
              onClick={() => {
                setOpen(false);
                w.setOpen(true);
              }}
            >
              {t('tr.connect')}
            </button>
          )}
        </div>
        <nav className="md__nav" aria-label="Main">
          {NAV.map((g) =>
            g.href ? (
              <Link key={g.k} href={g.href} className="md__one" aria-current={path === g.href ? 'page' : undefined}>
                {t(g.k)}
              </Link>
            ) : (
              <div key={g.k} className="md__grp">
                <p className="md__h">{t(g.k)}</p>
                {g.items!.map((i) => (
                  <Link key={i.href} href={i.href} aria-current={path === i.href ? 'page' : undefined}>
                    <b>{t(i.k)}</b>
                    {i.d && <small>{t(i.d)}</small>}
                  </Link>
                ))}
              </div>
            ),
          )}
        </nav>
        <div className="md__foot">
          <span className="md__chain">
            <img src="/logos/xlayer.png" alt="" width={16} height={16} />
            <span className="num">#{live?.block ? live.block.toLocaleString('en-US') : '—'}</span>
            <span className="num">{gas ? `${gas < 0.1 ? gas.toFixed(3) : gas.toFixed(2)} gwei` : ''}</span>
          </span>
          <div className="md__row">
            <div className="md__lang" role="group" aria-label={t('nav.lang')}>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
                EN
              </button>
              <button type="button" aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>
                中文
              </button>
            </div>
            <SocialRow />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
