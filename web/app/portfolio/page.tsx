import type { Metadata } from 'next';
import { PortfolioApp } from '@/components/pages/PortfolioApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Portfolio · LINTEL' };

export default function Portfolio() {
  return (
    <LiveProvider>
      <PortfolioApp />
    </LiveProvider>
  );
}
