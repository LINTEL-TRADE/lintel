'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Address } from 'viem';
import { useWallet } from '../wallet';
import { useMode } from '../mode';
import { toast } from '../toast';
import { getRef, markBound, wasBound } from '../ref';
import { NET, tokOf, type NetCfg } from './config';
import { addKey, deposit, ensureChain, findAccount, register, walletBalances, withdraw, type Step } from './client';
import { dropKey, loadKey, type OKey } from './key';
import * as T from './trade';

export type Phase = 'off' | 'wallet' | 'chain' | 'register' | 'key' | 'ready';
export type OData = {
  pos: T.OPositions | null;
  orders: T.OOrder[];
  algos: T.OAlgo[];
  holding: T.OHolding[];
  info: T.OInfo | null;
  trades: T.OTrade[];
  hist: T.OHist[];
  fund: T.OFund[];
  assets: T.OAsset[];
  wallet: Record<string, number>;
};
const EMPTY: OData = { pos: null, orders: [], algos: [], holding: [], info: null, trades: [], hist: [], fund: [], assets: [], wallet: {} };

type Ctx = {
  cfg: NetCfg;
  phase: Phase;
  accountId: string | null;
  data: OData;
  busy: string | null;
  step: Step | null;
  run: <R>(label: string, fn: () => Promise<R>) => Promise<R | undefined>;
  acc: () => { c: NetCfg; k: OKey; id: string } | null;
  refresh: () => void;
  act: {
    chain: () => Promise<void>;
    register: () => Promise<void>;
    key: () => Promise<void>;
    deposit: (sym: string, amount: number) => Promise<void>;
    withdraw: (sym: string, amount: number) => Promise<void>;
    forget: () => void;
  };
};
const OCtx = createContext<Ctx | null>(null);

/** Penyedia mode Live: menentukan langkah onboarding dan memuat data akun Orderly. */
export function OrderlyProvider({ children }: { children: ReactNode }) {
  const mode = useMode();
  const w = useWallet();
  const cfg = NET;
  const [accountId, setAccountId] = useState<string | null>(null);
  const [key, setKey] = useState<OKey | null>(null);
  const [data, setData] = useState<OData>(EMPTY);
  const [busy, setBusy] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [tick, setTick] = useState(0);
  const address = w.address as Address | null;
  const on = mode === 'live';

  // Cari akun dan kunci yang sudah ada setiap kali dompet berganti.
  useEffect(() => {
    if (!on || !address) {
      setAccountId(null);
      setKey(null);
      return;
    }
    let stop = false;
    findAccount(cfg, address).then((id) => {
      if (stop) return;
      setAccountId(id);
      setKey(id ? loadKey(cfg.key, id) : null);
    });
    return () => {
      stop = true;
    };
  }, [on, address, cfg]);

  const phase: Phase = !on ? 'off' : !address ? 'wallet' : w.chainId !== cfg.chainId ? 'chain' : !accountId ? 'register' : !key ? 'key' : 'ready';
  const accRef = useRef<{ c: NetCfg; k: OKey; id: string } | null>(null);
  accRef.current = phase === 'ready' && key && accountId ? { c: cfg, k: key, id: accountId } : null;
  const acc = useCallback(() => accRef.current, []);
  const refresh = useCallback(() => setTick((x) => x + 1), []);

  // Data akun: posisi/order/saldo tiap 3 detik, riwayat tiap 15 detik.
  useEffect(() => {
    const a = accRef.current;
    if (phase !== 'ready' || !a || !address) return;
    let stop = false;
    let n = 0;
    const fast = async () => {
      if (document.hidden) return;
      try {
        const [pos, orders, algos, holding] = await Promise.all([T.positions(a), T.orders(a), T.algos(a).catch(() => []), T.holding(a)]);
        if (!stop) setData((d) => ({ ...d, pos, orders, algos, holding }));
      } catch (e) {
        if ((e as { code?: number }).code === -1004 || /orderly key/i.test(String(e))) {
          dropKey(cfg.key, a.id);
          setKey(null);
        }
      }
      if (n++ % 5 === 0) {
        const [info, trades, hist, fund, wallet] = await Promise.all([
          T.info(a).catch(() => null),
          T.trades(a).catch(() => []),
          T.history(a).catch(() => []),
          T.funding(a).catch(() => []),
          walletBalances(cfg, address).catch(() => ({})),
        ]);
        if (!stop) setData((d) => ({ ...d, info, trades, hist, fund, wallet }));
      }
      // Riwayat setor/tarik dibatasi 10 permintaan per menit, jadi cukup tiap 30 detik.
      if (n % 10 === 1) {
        const assets = await T.assets(a).catch(() => null);
        if (!stop && assets) {
          setData((d) => ({ ...d, assets }));
          // Kode referral hanya bisa diikat sebelum setoran pertama.
          const code = getRef();
          if (code && !wasBound(a.id) && !assets.some((x) => x.side === 'DEPOSIT')) {
            T.bindRef(a, code)
              .then(() => toast(`Referral ${code} applied`, 'up'))
              .catch(() => {})
              .finally(() => markBound(a.id));
          }
        }
      }
    };
    fast();
    const id = setInterval(fast, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [phase, address, cfg, tick]);

  const run = useCallback(async <R,>(label: string, fn: () => Promise<R>): Promise<R | undefined> => {
    setBusy(label);
    try {
      return await fn();
    } catch (e) {
      const msg = (e as { shortMessage?: string; message?: string }).shortMessage || (e as Error).message || 'Error';
      if (!/rejected|denied|cancel/i.test(msg)) toast(msg, 'hot');
      return undefined;
    } finally {
      setBusy(null);
      setStep(null);
    }
  }, []);

  const provider = w.active?.provider;
  const act = useMemo(
    () => ({
      chain: async () => {
        if (provider) await run('chain', () => ensureChain(cfg, provider as never));
      },
      register: async () => {
        if (!provider || !address) return;
        const id = await run('register', () => register(cfg, provider as never, address));
        if (id) setAccountId(id);
      },
      key: async () => {
        if (!provider || !address || !accountId) return;
        const k = await run('key', () => addKey(cfg, provider as never, address, accountId));
        if (k) setKey(k);
      },
      deposit: async (sym: string, amount: number) => {
        if (!provider || !address || !accountId) return;
        const t = tokOf(sym);
        // Ikat kode referral dulu bila ada, karena setelah setoran pertama tidak bisa lagi.
        const acc = accRef.current;
        const code = getRef();
        if (acc && code && !wasBound(acc.id) && !data.assets.some((x) => x.side === 'DEPOSIT')) {
          await T.bindRef(acc, code).catch(() => {});
          markBound(acc.id);
        }
        const tx = await run('deposit', () => deposit(cfg, provider as never, address, accountId, t, amount, (s) => setStep(s)));
        if (tx) toast(`Deposited ${amount} ${t.name}`, 'up');
        refresh();
      },
      withdraw: async (sym: string, amount: number) => {
        const a = accRef.current;
        if (!provider || !address || !a) return;
        const t = tokOf(sym);
        const unsettled = (data.pos?.rows ?? []).reduce((s, r) => s + (r.unsettled_pnl || 0), 0);
        const r = await run('withdraw', () => withdraw(cfg, provider as never, address, a.k, a.id, t, amount, unsettled));
        if (r) toast(`Withdrawal of ${amount} ${t.name} requested`, 'up');
        refresh();
      },
      forget: () => {
        if (accountId) dropKey(cfg.key, accountId);
        setKey(null);
      },
    }),
    [provider, address, accountId, cfg, run, refresh, data.pos, data.assets],
  );

  return <OCtx.Provider value={{ cfg, phase, accountId, data, busy, step, run, acc, refresh, act }}>{children}</OCtx.Provider>;
}

export function useOrderly() {
  const c = useContext(OCtx);
  if (!c) throw new Error('OrderlyProvider missing');
  return c;
}
