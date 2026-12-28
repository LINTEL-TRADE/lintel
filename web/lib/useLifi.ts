'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Address, Hex } from 'viem';
import { useWallet } from './wallet';
import { toast } from './toast';
import { balanceOf, execute, quote, type LQuote, type Token, type XStep } from './lifi';

type QP = { fromChain: number; toChain: number; from: Token; to: Token; amount: string; slippage?: number };

/** Kutipan LI.FI setelah pengguna berhenti mengetik (tanpa polling, supaya hemat batas permintaan). */
export function useLifiQuote(p: QP | null) {
  const w = useWallet();
  const user = (w.address as Address | null) ?? null;
  const [s, setS] = useState<{ q: LQuote | null; busy: boolean; err: string | null }>({ q: null, busy: false, err: null });
  const key = p ? `${p.fromChain}:${p.toChain}:${p.from.addr}:${p.to.addr}:${p.amount}:${user ?? ''}` : '';
  const latest = useRef(p);
  latest.current = p;
  const load = useCallback(async (): Promise<LQuote | null> => {
    const cur = latest.current;
    if (!cur) return null;
    setS((x) => ({ ...x, busy: true }));
    try {
      const q = await quote({ ...cur, user });
      setS({ q, busy: false, err: null });
      return q;
    } catch (e) {
      setS({ q: null, busy: false, err: (e as Error).message || 'no route' });
      return null;
    }
  }, [user]);
  useEffect(() => {
    if (!key) {
      setS({ q: null, busy: false, err: null });
      return;
    }
    const id = setTimeout(load, 600);
    return () => clearTimeout(id);
  }, [key, load]);
  return { ...s, refresh: load };
}

/** Saldo token di chain asal untuk dompet yang tersambung. */
export function useBalance(chainId: number, token: Token, tick = 0) {
  const w = useWallet();
  const [b, setB] = useState<number | null>(null);
  useEffect(() => {
    const a = w.address as Address | null;
    if (!a) {
      setB(null);
      return;
    }
    let stop = false;
    setB(null);
    balanceOf(chainId, token, a)
      .then((v) => !stop && setB(v))
      .catch(() => !stop && setB(null));
    return () => {
      stop = true;
    };
  }, [w.address, chainId, token, tick]);
  return b;
}

/** Menjalankan swap/bridge dan mencatat langkahnya untuk ditampilkan. */
export function useExec() {
  const w = useWallet();
  const [step, setStep] = useState<XStep | null>(null);
  const [hash, setHash] = useState<Hex | null>(null);
  const run = useCallback(
    async (from: Token, amount: string, q: LQuote, toChain: number) => {
      const p = w.active?.provider;
      const a = w.address as Address | null;
      if (!p || !a) return null;
      setHash(null);
      try {
        const r = await execute(p as never, a, from, amount, q, toChain, (s, h) => {
          setStep(s);
          if (h) setHash(h);
        });
        return r;
      } catch (e) {
        const msg = (e as { shortMessage?: string; message?: string }).shortMessage || (e as Error).message || 'Error';
        if (!/rejected|denied|cancel/i.test(msg)) toast(msg, 'hot');
        setStep(null);
        return null;
      }
    },
    [w.active, w.address],
  );
  const reset = useCallback(() => {
    setStep(null);
    setHash(null);
  }, []);
  return { step, hash, run, reset, busy: step !== null && step !== 'done' && step !== 'failed' };
}
