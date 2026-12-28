'use client';

import { useEffect, useMemo } from 'react';
import { useLang } from './i18n';
import { useLive } from './live';
import { change } from './markets';
import { checkAlerts, type PriceAlert } from './alerts';
import { toast } from './toast';

export function alertText(a: PriceAlert, t: ReturnType<typeof useLang>['t']) {
  const k = a.kind ?? 'price';
  const v = k === 'price' ? (a.price >= 100 ? a.price.toFixed(2) : a.price.toPrecision(4)) : `${a.price}%`;
  return `${a.s} · ${t(k === 'price' ? 'al2.price' : k === 'change' ? 'al2.chg' : 'al2.fund')} ${t(a.dir === 1 ? 'al2.above' : 'al2.below')} ${v}`;
}

/** Pantau alert di halaman mana pun: notifikasi di halaman + notifikasi browser bila tab di belakang. */
export function useAlertWatch(extraPx?: Record<string, number>) {
  const { t } = useLang();
  const live = useLive();
  const maps = useMemo(() => {
    const px: Record<string, number> = {};
    const chg: Record<string, number> = {};
    const fund: Record<string, number> = {};
    for (const m of live?.markets ?? []) {
      px[m.s] = m.p;
      chg[m.s] = change(m);
      fund[m.s] = m.f;
    }
    return { px: { ...px, ...extraPx }, chg, fund };
  }, [live, extraPx]);
  useEffect(() => {
    for (const a of checkAlerts(maps.px, maps.chg, maps.fund)) {
      const text = alertText(a, t);
      toast(text, 'hot');
      try {
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('LINTEL', { body: text, icon: '/icon.svg' });
      } catch {}
    }
  }, [maps, t]);
}
