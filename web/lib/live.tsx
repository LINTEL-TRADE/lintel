'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Live } from './markets';

const LiveCtx = createContext<Live | null>(null);

/** Satu polling untuk seluruh halaman; berhenti saat tab disembunyikan. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (stop) return;
      if (!document.hidden) {
        try {
          const r = await fetch('/api/live', { cache: 'no-store' });
          if (r.ok) {
            const j: Live = await r.json();
            if (!stop && j.markets.length) setLive(j);
          }
        } catch {}
      }
      timer = setTimeout(tick, 5000);
    };
    tick();
    const wake = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        tick();
      }
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  return <LiveCtx.Provider value={live}>{children}</LiveCtx.Provider>;
}

export const useLive = () => useContext(LiveCtx);
