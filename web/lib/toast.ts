'use client';

import { useSyncExternalStore } from 'react';

// Notifikasi kecil di pojok (order terisi, TP/SL, likuidasi, alert harga).
export type Toast = { id: number; tone: 'up' | 'down' | 'hot' | 'plain'; text: string };

let list: Toast[] = [];
let n = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(text: string, tone: Toast['tone'] = 'plain') {
  const id = ++n;
  list = [{ id, tone, text }, ...list].slice(0, 4);
  emit();
  setTimeout(() => {
    list = list.filter((x) => x.id !== id);
    emit();
  }, 4200);
}

export function dismiss(id: number) {
  list = list.filter((x) => x.id !== id);
  emit();
}

const EMPTY: Toast[] = [];
export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => list,
    () => EMPTY,
  );
}
