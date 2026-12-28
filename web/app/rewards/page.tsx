import type { Metadata } from 'next';
import { RewardsApp } from '@/components/pages/RewardsApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Rewards · LINTEL' };

export default function Rewards() {
  return (
    <LiveProvider>
      <RewardsApp />
    </LiveProvider>
  );
}
