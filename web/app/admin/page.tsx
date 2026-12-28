import type { Metadata } from 'next';
import { AdminApp } from '@/components/pages/AdminApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Admin · LINTEL', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <LiveProvider>
      <AdminApp />
    </LiveProvider>
  );
}
