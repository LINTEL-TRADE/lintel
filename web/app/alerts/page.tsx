import type { Metadata } from 'next';
import { AlertsApp } from '@/components/pages/AlertsApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Alerts · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <AlertsApp />
    </LiveProvider>
  );
}
