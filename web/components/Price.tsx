'use client';

import { useEffect, useRef } from 'react';
import { fmtPct, fmtPrice } from '@/lib/format';

/** Angka harga: berkedip warna sebentar saat nilainya berubah (tanpa render ulang tambahan). */
export function Price({ v, className = '' }: { v: number | undefined; className?: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prev = useRef<number | undefined>(undefined);
  useEffect(() => {
    const el = ref.current;
    const p = prev.current;
    prev.current = v;
    if (!el || v === undefined || p === undefined || p === v) return;
    const c = v > p ? 'var(--flash-up)' : 'var(--flash-down)';
    try {
      el.animate([{ color: c }, { color: c, offset: 0.34 }], { duration: 450, easing: 'ease' });
    } catch {}
  }, [v]);
  return (
    <span ref={ref} className={`num ${className}`}>
      {v === undefined ? '—' : fmtPrice(v)}
    </span>
  );
}

export function Chg({ v, className = '' }: { v: number | undefined; className?: string }) {
  if (v === undefined) return <span className={`num ${className}`}>—</span>;
  return <span className={`num ${v >= 0 ? 'up' : 'down'} ${className}`}>{fmtPct(v)}</span>;
}
