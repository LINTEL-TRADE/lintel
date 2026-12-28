'use client';

import { useEffect } from 'react';

// Kode referral dari tautan (?ref=KODE) disimpan sampai pengguna mendaftar dan mengikatnya.
const KEY = 'lintel.ref';
const CODE = /^[A-Za-z0-9_-]{2,32}$/;

export function getRef(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setRef(code: string | null) {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {}
}

export function useRefCapture() {
  useEffect(() => {
    const v = new URLSearchParams(location.search).get('ref');
    if (v && CODE.test(v)) setRef(v);
  }, []);
}

const bound = (acct: string) => `lintel.refbound.${acct.toLowerCase()}`;
export const wasBound = (acct: string) => {
  try {
    return localStorage.getItem(bound(acct)) === '1';
  } catch {
    return false;
  }
};
export const markBound = (acct: string) => {
  try {
    localStorage.setItem(bound(acct), '1');
  } catch {}
};
