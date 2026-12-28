'use client';

import type { ReactNode } from 'react';
import { WalletProvider } from '@/lib/wallet';
import { OrderlyProvider } from '@/lib/orderly/useOrderly';
import { useAlertWatch } from '@/lib/useAlertWatch';
import { useRefCapture } from '@/lib/ref';
import { Toasts } from '../trade/Toasts';
import { TopBar } from '../trade/TopBar';
import { WalletModal } from '../trade/WalletUI';

/** Kerangka halaman app: bar menu, judul, isi, jendela dompet, notifikasi. */
function Watch() {
  useAlertWatch();
  useRefCapture();
  return null;
}

export function Shell({ title, lead, children, wide, center }: { title: string; lead?: string; children: ReactNode; wide?: boolean; center?: boolean }) {
  return (
    <WalletProvider>
      <OrderlyProvider>
      <div className="pg">
        <TopBar />
        <main className={`pg__main${wide ? ' pg__main--wide' : ''}${center ? ' pg__main--center' : ''}`}>
          <header className="pg__head">
            <h1 className="pg__h">{title}</h1>
            {lead && <p className="pg__lead">{lead}</p>}
          </header>
          {children}
        </main>
        <WalletModal />
        <Toasts />
        <Watch />
      </div>
      </OrderlyProvider>
    </WalletProvider>
  );
}
