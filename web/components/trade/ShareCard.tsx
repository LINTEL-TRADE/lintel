'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { fmtFixed } from '@/lib/trade';
import type { ShareData } from './Positions';

const W = 1200;
const H = 630;

function img(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

/** Kartu PnL 1200×630 di atas lahar: siap diunduh atau disalin untuk dibagikan. */
export function ShareCard({ data, onClose }: { data: ShareData | null; onClose: () => void }) {
  const { t } = useLang();
  const cv = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!data) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [data, onClose]);

  useEffect(() => {
    const c = cv.current;
    const ctx = c?.getContext('2d');
    if (!data || !c || !ctx) return;
    let stop = false;
    (async () => {
      const css = getComputedStyle(document.body);
      const sans = css.getPropertyValue('--font-sans') || 'sans-serif';
      const mono = css.getPropertyValue('--font-mono') || 'monospace';
      const logo = document.querySelector('.tb__logo svg');
      const [bg, mark] = await Promise.all([
        img('/video/closing-poster.jpg').catch(() => null),
        logo ? img(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(logo))}`).catch(() => null) : null,
      ]);
      if (stop) return;
      ctx.fillStyle = '#0c0c0c';
      ctx.fillRect(0, 0, W, H);
      if (bg) {
        const s = Math.max(W / bg.width, H / bg.height);
        ctx.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s);
      }
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(12,12,12,0.96)');
      g.addColorStop(0.55, 'rgba(12,12,12,0.78)');
      g.addColorStop(1, 'rgba(12,12,12,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff5b1f';
      ctx.fillRect(0, H - 6, W, 6);
      if (mark) ctx.drawImage(mark, 72, 64, 200, (200 * mark.height) / mark.width);

      const up = data.pnl >= 0;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f1efea';
      ctx.font = `600 44px ${sans}`;
      ctx.fillText(`${data.s}-PERP`, 72, 210);
      const chip = `${t(data.side === 1 ? 'tr.long' : 'tr.short')} ${data.lev}×`;
      ctx.font = `600 26px ${sans}`;
      const cw = ctx.measureText(chip).width + 32;
      const x0 = 72 + ctx.measureText(`${data.s}-PERP`).width * (44 / 26) + 24;
      ctx.fillStyle = data.side === 1 ? '#0e7a43' : '#c2331c';
      ctx.beginPath();
      ctx.roundRect(x0, 176, cw, 44, 10);
      ctx.fill();
      ctx.fillStyle = '#f1efea';
      ctx.fillText(chip, x0 + 16, 207);

      ctx.fillStyle = up ? '#7ddba3' : '#ff7361';
      ctx.font = `500 150px ${sans}`;
      ctx.fillText(`${up ? '+' : ''}${data.roe.toFixed(2)}%`, 64, 370);
      ctx.font = `500 40px ${mono}`;
      ctx.fillText(`${up ? '+' : '−'}$${fmtFixed(Math.abs(data.pnl), 2)}`, 72, 430);

      const dp = data.entry >= 1000 ? 1 : data.entry >= 1 ? 3 : 6;
      ctx.font = `400 24px ${sans}`;
      ctx.fillStyle = 'rgba(241,239,234,0.6)';
      ctx.fillText(t('tr.lEntry'), 72, 500);
      ctx.fillText(data.open ? t('tr.mark') : t('tr.h.exit'), 340, 500);
      ctx.font = `500 32px ${mono}`;
      ctx.fillStyle = '#f1efea';
      ctx.fillText(fmtFixed(data.entry, dp), 72, 542);
      ctx.fillText(fmtFixed(data.exit, dp), 340, 542);

      ctx.font = `400 22px ${sans}`;
      ctx.fillStyle = 'rgba(241,239,234,0.55)';
      const foot = `${data.practice ? `${t('sh.practice')} · ` : ''}${data.open ? t('sh.open') : t('sh.closed')} · ${new Date().toLocaleDateString('en-GB')} · Perps on X Layer`;
      ctx.fillText(foot, 72, 596);
    })();
    return () => {
      stop = true;
    };
  }, [data, t]);

  const blob = () => new Promise<Blob | null>((res) => cv.current?.toBlob(res, 'image/png'));

  return (
    <div className="wm" data-open={data ? '1' : '0'} inert={!data}>
      <div className="wm__bg" onClick={onClose} />
      <div className="wm__panel sh" role="dialog" aria-modal="true" aria-label={t('sh.title')}>
        <div className="wm__head">
          <h2>{t('sh.title')}</h2>
          <button type="button" className="wm__x" aria-label={t('tr.close')} onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <canvas ref={cv} width={W} height={H} className="sh__cv" />
        <div className="sh__btns">
          <button
            type="button"
            className="btn btn--hot btn--sm"
            onClick={async () => {
              const b = await blob();
              if (!b) return;
              const a = document.createElement('a');
              a.href = URL.createObjectURL(b);
              a.download = `lintel-${data?.s ?? 'trade'}.png`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            }}
          >
            {t('sh.download')}
          </button>
          <button
            type="button"
            className="btn btn--line btn--sm"
            onClick={async () => {
              try {
                const b = await blob();
                if (!b) return;
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              } catch {}
            }}
          >
            {copied ? t('sh.copied') : t('sh.copy')}
          </button>
        </div>
      </div>
    </div>
  );
}
