import type { Metadata } from 'next';
import { BridgeApp } from '@/components/pages/BridgeApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Bridge · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <BridgeApp />
    </LiveProvider>
  );
}
