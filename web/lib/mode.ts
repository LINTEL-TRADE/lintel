'use client';

import { useSyncExternalStore } from 'react';
import { getPractice, setPractice } from './practice';

/* Mode akun di app: Latihan (uang mainan) atau Live (order sungguhan di Orderly, X Layer). */
export type Mode = 'practice' | 'live';
const KEY = 'lintel.mode';
let mode: Mode = 'practice';
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'practice' || v === 'live') mode = v;
    else if (v === 'testnet') mode = 'live';
    else mode = getPractice().on ? 'practice' : 'live';
  } catch {}
  // Samakan saklar latihan lama dengan mode yang tersimpan, di luar render.
  queueMicrotask(() => {
    const st = getPractice();
    if (st.on !== (mode === 'practice')) setPractice({ ...st, on: mode === 'practice' });
  });
}

export function setMode(m: Mode) {
  load();
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {}
  const st = getPractice();
  if (st.on !== (m === 'practice')) setPractice({ ...st, on: m === 'practice' });
  subs.forEach((f) => f());
}

export function getMode(): Mode {
  load();
  return mode;
}

export function useMode(): Mode {
  return useSyncExternalStore(
    (f) => {
      load();
      subs.add(f);
      return () => subs.delete(f);
    },
    getMode,
    () => 'practice',
  );
}
