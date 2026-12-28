'use client';

import { useState } from 'react';
import { logoFor } from '@/lib/markets';

/** Logo asli pasar. Bila gambar gagal dimuat: lingkaran netral, bukan huruf. */
export function Coin({ base, size = 28, src, eager }: { base: string; size?: number; src?: string; eager?: boolean }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span className="coin coin--none" style={{ width: size, height: size }} aria-hidden="true" />;
  return (
    <img
      className="coin"
      src={src ?? logoFor(base)}
      width={size}
      height={size}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setBad(true)}
    />
  );
}
