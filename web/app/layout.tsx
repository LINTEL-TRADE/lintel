import type { Metadata, Viewport } from 'next';
import { Mona_Sans, Spline_Sans_Mono } from 'next/font/google';
import { InlineScript } from '@/components/InlineScript';
import { Providers } from '@/components/Providers';
import { AnnounceBar } from '@/components/AnnounceBar';
import './globals.css';
import './nav.css';
import './hero.css';
import './markets.css';
import './sim.css';
import './flow.css';
import './flowlive.css';
import './rewards.css';
import './closing.css';
import './trade.css';
import './trade2.css';
import './pages.css';
import './pages2.css';
import './live.css';
import './docs.css';
import './announce.css';
import './ltt.css';

const sans = Mona_Sans({ subsets: ['latin'], axes: ['wdth'], variable: '--font-sans', display: 'swap' });
const mono = Spline_Sans_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'LINTEL · Perps on X Layer',
  description: 'Trade Bitcoin, stocks and gold perpetuals on X Layer. Long or short, up to 20x, straight from your wallet.',
};

export const viewport: Viewport = { themeColor: '#0c0c0c', width: 'device-width', initialScale: 1 };

// Dijalankan sebelum gambar pertama: pembukaan penuh hanya di kunjungan pertama.
const intro = `(function(){try{var d=document.documentElement,k='lintel.intro';if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.intro='calm';return}if(localStorage.getItem(k)){d.dataset.intro='repeat'}else{d.dataset.intro='first';localStorage.setItem(k,'1')}}catch(e){document.documentElement.dataset.intro='repeat'}})()`;

// Pengumuman CA: tampil kecuali pengguna sudah menutupnya untuk alamat CA yang sama.
const ab = `(function(){var d=document.documentElement;try{d.dataset.ab=localStorage.getItem('lintel.ab')==='0xBE77779C322C63797899F1073027dDf5d1Fa7777'?'off':'on'}catch(e){d.dataset.ab='on'}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <InlineScript html={intro} />
        <InlineScript html={ab} />
        <link rel="preconnect" href="https://oss.orderly.network" />
      </head>
      <body>
        <Providers>
          <AnnounceBar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
