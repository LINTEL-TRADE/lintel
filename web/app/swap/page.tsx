import type { Metadata } from 'next';
import { SwapApp } from '@/components/pages/SwapApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Swap · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <SwapApp />
    </LiveProvider>
  );
}
