'use client';

import { useEffect, useRef } from 'react';
import { useLang } from '@/lib/i18n';

// Simbol TradingView untuk tiap pasar Orderly. Kripto memakai perpetual OKX (dekat dengan dunia X Layer).
const MAP: Record<string, string> = {
  NVDA: 'NASDAQ:NVDA',
  TSLA: 'NASDAQ:TSLA',
  AAPL: 'NASDAQ:AAPL',
  MSFT: 'NASDAQ:MSFT',
  GOOGL: 'NASDAQ:GOOGL',
  META: 'NASDAQ:META',
  AMZN: 'NASDAQ:AMZN',
  COIN: 'NASDAQ:COIN',
  MSTR: 'NASDAQ:MSTR',
  PLTR: 'NASDAQ:PLTR',
  AMD: 'NASDAQ:AMD',
  INTC: 'NASDAQ:INTC',
  SPX500: 'SP:SPX',
  SPX: 'SP:SPX',
  NAS100: 'NASDAQ:NDX',
  QQQ: 'NASDAQ:QQQ',
  SPY: 'AMEX:SPY',
  XAU: 'OANDA:XAUUSD',
  XAG: 'OANDA:XAGUSD',
  PAXG: 'OANDA:XAUUSD',
  XAUT: 'OANDA:XAUUSD',
  CL: 'TVC:USOIL',
  BZ: 'TVC:UKOIL',
  NATGAS: 'NYMEX:NG1!',
  COPPER: 'COMEX:HG1!',
};

export function tvSymbol(base: string) {
  return MAP[base] ?? `OKX:${base.replace(/^1000/, '')}USDT.P`;
}

/** Widget grafik TradingView (indikator dan alat gambar lengkap). Dimuat hanya saat tab ini dibuka. */
export function TvWidget({ base }: { base: string }) {
  const { lang } = useLang();
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    s.async = true;
    s.type = 'text/javascript';
    s.text = JSON.stringify({
      autosize: true,
      symbol: tvSymbol(base),
      interval: '15',
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: '1',
      locale: lang === 'zh' ? 'zh_CN' : 'en',
      backgroundColor: '#121110',
      gridColor: 'rgba(241, 239, 234, 0.05)',
      allow_symbol_change: false,
      hide_side_toolbar: false,
      withdateranges: true,
      details: false,
      calendar: false,
      support_host: 'https://www.tradingview.com',
    });
    el.appendChild(s);
    return () => {
      el.innerHTML = '';
    };
  }, [base, lang]);

  return (
    <div className="tv">
      <div className="tv__box tradingview-widget-container" ref={box} />
      <p className="tv__src">
        <span>{tvSymbol(base)}</span>
        <a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">
          Chart by TradingView
        </a>
      </p>
    </div>
  );
}
