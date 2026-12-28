'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

// Sambungan dompet tanpa paket tambahan: dompet di browser mengumumkan dirinya lewat EIP-6963.
type Info = { uuid: string; name: string; icon: string; rdns: string };
type Listener = (...a: unknown[]) => void;
type Eip1193 = {
  request(a: { method: string; params?: unknown }): Promise<unknown>;
  on?(e: string, f: Listener): void;
  removeListener?(e: string, f: Listener): void;
};
export type Found = { info: Info; provider: Eip1193 };

type Ctx = {
  wallets: Found[];
  active: Found | null;
  address: string | null;
  chainId: number | null;
  busy: string | null;
  open: boolean;
  setOpen(v: boolean): void;
  connect(uuid: string): Promise<void>;
  disconnect(): void;
  switchNet(): Promise<void>;
};

export const XLAYER = 196;
const KEY = 'lintel.wallet';
const WalletCtx = createContext<Ctx | null>(null);

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<Found[]>([]);
  const [active, setActive] = useState<Found | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const tried = useRef(false);

  // Kumpulkan dompet yang terpasang; sambung ulang diam-diam ke dompet terakhir (tanpa pop-up).
  useEffect(() => {
    const last = read(KEY);
    const onAnnounce = (e: Event) => {
      const f = (e as CustomEvent<Found>).detail;
      if (!f?.info?.uuid || !f.provider) return;
      setWallets((w) => (w.some((x) => x.info.uuid === f.info.uuid) ? w : [...w, f]));
      if (last && f.info.rdns === last && !tried.current) {
        tried.current = true;
        Promise.all([f.provider.request({ method: 'eth_accounts' }), f.provider.request({ method: 'eth_chainId' })])
          .then(([acc, ch]) => {
            const a = (acc as string[])[0];
            if (!a) return;
            setActive(f);
            setAddress(a);
            setChainId(parseInt(ch as string, 16));
          })
          .catch(() => {});
      }
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    return () => window.removeEventListener('eip6963:announceProvider', onAnnounce);
  }, []);

  // Ikuti pergantian akun dan jaringan di dompet.
  useEffect(() => {
    const p = active?.provider;
    if (!p?.on) return;
    const onAcc: Listener = (a) => {
      const acc = (a as string[])[0] ?? null;
      setAddress(acc);
      if (!acc) setActive(null);
    };
    const onChain: Listener = (c) => setChainId(parseInt(c as string, 16));
    p.on('accountsChanged', onAcc);
    p.on('chainChanged', onChain);
    return () => {
      p.removeListener?.('accountsChanged', onAcc);
      p.removeListener?.('chainChanged', onChain);
    };
  }, [active]);

  const connect = useCallback(
    async (uuid: string) => {
      const f = wallets.find((w) => w.info.uuid === uuid);
      if (!f) return;
      setBusy(uuid);
      try {
        const acc = (await f.provider.request({ method: 'eth_requestAccounts' })) as string[];
        const ch = (await f.provider.request({ method: 'eth_chainId' })) as string;
        if (acc[0]) {
          setActive(f);
          setAddress(acc[0]);
          setChainId(parseInt(ch, 16));
          write(KEY, f.info.rdns);
          setOpen(false);
        }
      } catch {
        // Ditolak di dompet: cukup kembali ke daftar.
      } finally {
        setBusy(null);
      }
    },
    [wallets],
  );

  const disconnect = useCallback(() => {
    active?.provider.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {});
    setActive(null);
    setAddress(null);
    setChainId(null);
    write(KEY, null);
  }, [active]);

  const switchNet = useCallback(async () => {
    const p = active?.provider;
    if (!p) return;
    try {
      await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0xc4' }] });
    } catch (e) {
      if ((e as { code?: number })?.code !== 4902) return;
      await p
        .request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: '0xc4',
              chainName: 'X Layer',
              nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
              rpcUrls: ['https://rpc.xlayer.tech'],
              blockExplorerUrls: ['https://www.oklink.com/xlayer'],
            },
          ],
        })
        .catch(() => {});
    }
  }, [active]);

  return (
    <WalletCtx.Provider value={{ wallets, active, address, chainId, busy, open, setOpen, connect, disconnect, switchNet }}>
      {children}
    </WalletCtx.Provider>
  );
}

export function useWallet() {
  const c = useContext(WalletCtx);
  if (!c) throw new Error('WalletProvider missing');
  return c;
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
