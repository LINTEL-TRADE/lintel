'use client';

/**
 * Skrip kecil yang jalan sebelum gambar pertama. Di browser tipenya diganti text/plain
 * supaya React tidak memperingatkan tag script (saran dokumentasi Next 16).
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
