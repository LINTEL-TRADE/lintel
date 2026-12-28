import type { Metadata } from 'next';
import { TradeApp } from '@/components/trade/TradeApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Trade · LINTEL' };

export default async function Trade({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const q = (await searchParams).s;
  const s = typeof q === 'string' && /^[A-Za-z0-9]{1,16}$/.test(q) ? q.toUpperCase() : 'BTC';
  return (
    <LiveProvider>
      <TradeApp initial={s} />
    </LiveProvider>
  );
}
