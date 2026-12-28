'use client';

import { useSyncExternalStore } from 'react';

// Pasar favorit (bintang), disimpan di browser.
const KEY = 'lintel.favs';
const DEFAULT = ['BTC', 'ETH', 'SOL', 'OKB', 'XAU', 'XAG', 'NVDA', 'TSLA', 'HYPE'];
let list: string[] = DEFAULT;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (Array.isArray(v)) list = v;
  } catch {}
}

export function toggleFav(s: string) {
  load();
  list = list.includes(s) ? list.filter((x) => x !== s) : [...list, s];
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  subs.forEach((f) => f());
}

export function useFavs(): string[] {
  return useSyncExternalStore(
    (f) => {
      load();
      subs.add(f);
      return () => subs.delete(f);
    },
    () => {
      load();
      return list;
    },
    () => DEFAULT,
  );
}
