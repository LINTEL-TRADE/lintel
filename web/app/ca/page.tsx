import type { Metadata } from 'next';
import { CaApp } from '@/components/pages/CaApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = {
  title: 'Official CA · LINTEL',
  description: 'The official Lintel Trade ($LTT) contract address on X Layer: 0xBE77779C322C63797899F1073027dDf5d1Fa7777.',
};

export default function Page() {
  return (
    <LiveProvider>
      <CaApp />
    </LiveProvider>
  );
}
