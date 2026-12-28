import type { Metadata } from 'next';
import { LearnApp } from '@/components/pages/SmallPages';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Learn · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <LearnApp />
    </LiveProvider>
  );
}
