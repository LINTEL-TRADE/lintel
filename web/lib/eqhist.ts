'use client';

// Catatan nilai akun latihan tiap menit, supaya kurva di Portfolio ikut naik-turun sesuai harga.
const KEY = 'lintel.eq';
let last = 0;

export function readEquity(): [number, number][] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function recordEquity(eq: number) {
  const now = Date.now();
  if (now - last < 60000 || !Number.isFinite(eq)) return;
  last = now;
  try {
    const h = readEquity();
    h.push([now, Number(eq.toFixed(2))]);
    localStorage.setItem(KEY, JSON.stringify(h.slice(-1500)));
  } catch {}
}

export function clearEquity() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
