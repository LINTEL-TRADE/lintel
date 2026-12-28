import type { Metadata } from 'next';
import { MarketsApp } from '@/components/pages/MarketsApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Markets · LINTEL' };

export default function Markets() {
  return (
    <LiveProvider>
      <MarketsApp />
    </LiveProvider>
  );
}
