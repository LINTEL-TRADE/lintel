import { Closing } from '@/components/Closing';
import { FlowLive } from '@/components/FlowLive';
import { Hero } from '@/components/Hero';
import { CaStrip } from '@/components/CaStrip';
import { Markets } from '@/components/Markets';
import { Nav } from '@/components/Nav';
import { Rewards } from '@/components/Rewards';
import { Simulator } from '@/components/Simulator';
import { LiveProvider } from '@/lib/live';

export default function Home() {
  return (
    <LiveProvider>
      <Nav />
      <main>
        <Hero />
        <CaStrip />
        <Markets />
        <Simulator />
        <FlowLive />
        <Rewards />
        <Closing />
      </main>
    </LiveProvider>
  );
}
