import type { Metadata } from 'next';
import { ToolsApp } from '@/components/pages/ToolsApp';
import { LiveProvider } from '@/lib/live';

export const metadata: Metadata = { title: 'Tools · LINTEL' };

export default function Page() {
  return (
    <LiveProvider>
      <ToolsApp />
    </LiveProvider>
  );
}
