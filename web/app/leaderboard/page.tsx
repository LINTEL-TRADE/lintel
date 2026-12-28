import type { Metadata } from 'next';
import { LeaderboardApp } from '@/components/pages/SmallPages';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Leaderboard · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <LeaderboardApp />
    </LiveProvider>
  );
}
