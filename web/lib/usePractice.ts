'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLang, type Key } from './i18n';
import { useLive } from './live';
import { fmtUsd } from './format';
import { fmtFixed, type MarketDetail } from './trade';
import { account, getPractice, setPractice, tick, type Ctx, type Event, type Infos, type Prices } from './practice';
import { recordEquity } from './eqhist';
import { toast } from './toast';

/** Harga mark semua pasar (5 detik) ditimpa harga pasar yang sedang dibuka (1 detik). */
export function usePrices(d?: MarketDetail | null): { px: Prices; rates: Record<string, number> } {
  const live = useLive();
  return useMemo(() => {
    const px: Prices = {};
    const rates: Record<string, number> = {};
    for (const m of live?.markets ?? []) {
      px[m.s] = m.p;
      rates[m.s] = m.f;
    }
    if (d?.mark) {
      px[d.s] = d.mark;
      rates[d.s] = d.funding;
    }
    return { px, rates };
  }, [live, d]);
}

/** Ubah pesan mesin latihan menjadi teks notifikasi dalam bahasa yang dipilih. */
export function useEventText() {
  const { t } = useLang();
  return useCallback(
    (e: Event) => {
      const v = e.vars ?? {};
      const p = Number(v.p ?? 0);
      const dp = p >= 1000 ? 1 : p >= 1 ? 3 : 6;
      return t(e.text as Key, {
        side: v.side === undefined ? '' : t(Number(v.side) === 1 ? 'tr.long' : 'tr.short'),
        q: v.q === undefined ? '' : Number(v.q).toPrecision(4).replace(/\.?0+$/, ''),
        s: e.s,
        p: fmtFixed(p, dp),
        n: e.text === 'pe.funding' ? fmtUsd(Number(v.n ?? 0)) : String(v.n ?? ''),
        tif: String(v.tif ?? ''),
      });
    },
    [t],
  );
}

export const tone = (e: Event): 'up' | 'down' | 'hot' | 'plain' =>
  e.kind === 'liq' || e.kind === 'reject'
    ? 'hot'
    : e.kind === 'tp'
      ? 'up'
      : e.kind === 'sl'
        ? 'down'
        : e.kind === 'fill'
          ? Number(e.vars?.side) === 1
            ? 'up'
            : 'down'
          : 'plain';

/** Menjalankan mesin latihan setiap ada harga baru. */
export function usePracticeEngine(px: Prices, rates: Record<string, number>, infos: Infos, d?: MarketDetail | null) {
  const say = useEventText();
  const busy = useRef(false);
  useEffect(() => {
    const st = getPractice();
    if (busy.current || (!st.pos.length && !st.ord.length && st.lastFund)) return;
    busy.current = true;
    const c: Ctx = { px, rates, infos, book: d ? { s: d.s, asks: d.asks, bids: d.bids } : null, now: Date.now() };
    const r = tick(st, c);
    if (r.st !== st) setPractice(r.st);
    if (r.st.on && (r.st.pos.length || r.st.closed.length)) recordEquity(account(r.st, px, infos).equity);
    r.ev.forEach((e) => toast(say(e), tone(e)));
    busy.current = false;
  }, [px, rates, infos, d, say]);
}
