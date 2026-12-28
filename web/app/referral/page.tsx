import type { Metadata } from 'next';
import { ReferralApp } from '@/components/pages/ReferralApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Referral · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <ReferralApp />
    </LiveProvider>
  );
}
