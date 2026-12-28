'use client';

import { TICKER, change, type Market } from '@/lib/markets';
import { useLive } from '@/lib/live';
import { useOnScreen } from '@/lib/hooks';
import { Coin } from './Coin';
import { Chg, Price } from './Price';

export function Ticker() {
  const live = useLive();
  const [ref, on] = useOnScreen<HTMLDivElement>();
  const by = new Map<string, Market>((live?.markets ?? []).map((m) => [m.s, m]));

  const row = (copy: boolean) => (
    <ul className="tk__row" aria-hidden={copy || undefined}>
      {TICKER.map((s) => {
        const m = by.get(s);
        return (
          <li key={s}>
            <Coin base={s} size={22} eager />
            <b>{s}</b>
            <Price v={m?.p} className="tk__p" />
            <Chg v={m ? change(m) : undefined} />
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="tk" ref={ref} data-run={on ? '1' : '0'}>
      <div className="tk__track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
