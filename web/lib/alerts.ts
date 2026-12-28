'use client';

import { useSyncExternalStore } from 'react';

// Alert di browser: harga, perubahan 24 jam, atau tarif funding. Berbunyi selama LINTEL terbuka.
export type AlertKind = 'price' | 'change' | 'funding';
export type PriceAlert = { id: string; s: string; kind?: AlertKind; price: number; dir: 1 | -1; t: number; hit?: number; at?: number };

const KEY = 'lintel.alerts';
const HKEY = 'lintel.alerts.hist';
const SKEY = 'lintel.alerts.sound';
let list: PriceAlert[] = [];
let hist: PriceAlert[] = [];
let sound = true;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    list = JSON.parse(localStorage.getItem(KEY) || '[]');
    hist = JSON.parse(localStorage.getItem(HKEY) || '[]');
    sound = localStorage.getItem(SKEY) !== '0';
  } catch {
    list = [];
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    localStorage.setItem(HKEY, JSON.stringify(hist.slice(0, 30)));
    localStorage.setItem(SKEY, sound ? '1' : '0');
  } catch {}
  snap = { list, hist, sound };
  subs.forEach((f) => f());
}

export function addAlert(s: string, value: number, now: number, kind: AlertKind = 'price', dir?: 1 | -1) {
  load();
  const d: 1 | -1 = dir ?? (value >= now ? 1 : -1);
  list = [{ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, s, kind, price: value, dir: d, t: Date.now() }, ...list].slice(0, 50);
  save();
  try {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  } catch {}
}

export function removeAlert(id: string) {
  load();
  list = list.filter((a) => a.id !== id);
  save();
}

export function clearHistory() {
  load();
  hist = [];
  save();
}

export function setSound(on: boolean) {
  load();
  sound = on;
  save();
}

/** Nilai yang dipantau alert: harga, perubahan 24 jam (%), atau funding (%). */
export function valueOf(a: PriceAlert, px: Record<string, number>, chg: Record<string, number>, fund: Record<string, number>): number | undefined {
  const k = a.kind ?? 'price';
  if (k === 'price') return px[a.s];
  if (k === 'change') return chg[a.s];
  return fund[a.s] === undefined ? undefined : fund[a.s] * 100;
}

/** Cek semua alert; yang tercapai dipindah ke riwayat dan dikembalikan. */
export function checkAlerts(px: Record<string, number>, chg: Record<string, number> = {}, fund: Record<string, number> = {}): PriceAlert[] {
  load();
  const hits: PriceAlert[] = [];
  for (const a of list) {
    const v = valueOf(a, px, chg, fund);
    if (v === undefined || !Number.isFinite(v)) continue;
    if (a.dir === 1 ? v >= a.price : v <= a.price) hits.push({ ...a, hit: Date.now(), at: v });
  }
  if (hits.length) {
    const ids = new Set(hits.map((h) => h.id));
    list = list.filter((a) => !ids.has(a.id));
    hist = [...hits, ...hist].slice(0, 30);
    save();
    if (sound) beep();
  }
  return hits;
}

/** Bunyi pendek dua nada lewat Web Audio (tanpa file suara). */
export function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12);
      o.stop(ctx.currentTime + i * 0.12 + 0.2);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

type Snap = { list: PriceAlert[]; hist: PriceAlert[]; sound: boolean };
let snap: Snap = { list, hist, sound };
const EMPTY: Snap = { list: [], hist: [], sound: true };
function useSnap(): Snap {
  return useSyncExternalStore(
    (f) => {
      if (!loaded) {
        load();
        snap = { list, hist, sound };
      }
      subs.add(f);
      return () => subs.delete(f);
    },
    () => {
      if (!loaded) {
        load();
        snap = { list, hist, sound };
      }
      return snap;
    },
    () => EMPTY,
  );
}

export const useAlerts = () => useSnap().list;
export const useAlertState = useSnap;
