'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/lib/hooks';

/** Video latar: file kecil untuk HP, berhenti saat di luar layar atau tab disembunyikan. */
export function BgVideo({ name, active, className }: { name: 'hero' | 'closing'; active: boolean; className: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const run = () => {
      if (active && !reduced && !document.hidden) {
        if (!v.src) v.src = `/video/${name}-${window.matchMedia('(max-width: 760px)').matches ? 720 : 1080}.mp4`;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    };
    run();
    document.addEventListener('visibilitychange', run);
    return () => document.removeEventListener('visibilitychange', run);
  }, [active, reduced, name]);

  return (
    <video
      ref={ref}
      className={className}
      poster={`/video/${name}-poster.jpg`}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}
