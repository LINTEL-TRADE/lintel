'use client';

import { ed25519 } from '@noble/curves/ed25519';
import { base58, base64url } from '@scure/base';

/*
 * Kunci trading Orderly (ed25519). Dibuat dan disimpan di browser pengguna.
 * Kunci ini hanya bisa mengirim/membatalkan order; menarik dana tetap butuh tanda tangan dompet.
 */
export type OKey = { pub: string; sec: string; exp: number };

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array(h.match(/.{2}/g)!.map((x) => parseInt(x, 16)));

export function newKey(days = 365): OKey {
  const sec = ed25519.utils.randomPrivateKey();
  const pub = ed25519.getPublicKey(sec);
  return { pub: `ed25519:${base58.encode(pub)}`, sec: toHex(sec), exp: Date.now() + days * 86400e3 };
}

/** Tanda tangan pesan untuk header orderly-signature (base64url). */
export function signMsg(k: OKey, msg: string): string {
  const sig = ed25519.sign(new TextEncoder().encode(msg), fromHex(k.sec));
  return base64url.encode(sig);
}

const slot = (net: string, account: string) => `lintel.okey.${net}.${account.toLowerCase()}`;

export function loadKey(net: string, account: string): OKey | null {
  try {
    const v = JSON.parse(localStorage.getItem(slot(net, account)) || 'null') as OKey | null;
    return v && v.exp > Date.now() ? v : null;
  } catch {
    return null;
  }
}

export function saveKey(net: string, account: string, k: OKey) {
  try {
    localStorage.setItem(slot(net, account), JSON.stringify(k));
  } catch {}
}

export function dropKey(net: string, account: string) {
  try {
    localStorage.removeItem(slot(net, account));
  } catch {}
}
