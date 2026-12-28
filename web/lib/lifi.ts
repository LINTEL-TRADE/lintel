'use client';

import { createPublicClient, createWalletClient, custom, defineChain, http, type Address, type Hex } from 'viem';

/*
 * Swap dan bridge lewat LI.FI, langsung dari browser pengguna (tanpa kunci, batas per alamat IP pengguna).
 * Server LINTEL tidak ikut campur: kutipan diambil di browser, transaksi ditandatangani di dompet pengguna.
 */
const API = 'https://li.quest/v1';
export const NATIVE = '0x0000000000000000000000000000000000000000' as const;

export type Chain = { id: number; name: string; hex: `0x${string}`; rpc: string; explorer: string; native: { name: string; symbol: string; decimals: number }; logo: string };
export const CHAINS: Record<number, Chain> = {
  196: { id: 196, name: 'X Layer', hex: '0xc4', rpc: 'https://rpc.xlayer.tech', explorer: 'https://www.oklink.com/xlayer', native: { name: 'OKB', symbol: 'OKB', decimals: 18 }, logo: '/logos/xlayer.png' },
  1: { id: 1, name: 'Ethereum', hex: '0x1', rpc: 'https://ethereum-rpc.publicnode.com', explorer: 'https://etherscan.io', native: { name: 'Ether', symbol: 'ETH', decimals: 18 }, logo: '/logos/eth.svg' },
  42161: { id: 42161, name: 'Arbitrum', hex: '0xa4b1', rpc: 'https://arb1.arbitrum.io/rpc', explorer: 'https://arbiscan.io', native: { name: 'Ether', symbol: 'ETH', decimals: 18 }, logo: '/logos/arbitrum.svg' },
  8453: { id: 8453, name: 'Base', hex: '0x2105', rpc: 'https://mainnet.base.org', explorer: 'https://basescan.org', native: { name: 'Ether', symbol: 'ETH', decimals: 18 }, logo: '/logos/base.svg' },
  10: { id: 10, name: 'Optimism', hex: '0xa', rpc: 'https://mainnet.optimism.io', explorer: 'https://optimistic.etherscan.io', native: { name: 'Ether', symbol: 'ETH', decimals: 18 }, logo: '/logos/optimism.svg' },
  137: { id: 137, name: 'Polygon', hex: '0x89', rpc: 'https://polygon-rpc.com', explorer: 'https://polygonscan.com', native: { name: 'POL', symbol: 'POL', decimals: 18 }, logo: '/logos/polygon.svg' },
  56: { id: 56, name: 'BNB Chain', hex: '0x38', rpc: 'https://bsc-dataseed.bnbchain.org', explorer: 'https://bscscan.com', native: { name: 'BNB', symbol: 'BNB', decimals: 18 }, logo: '/logos/bnb.png' },
};

export type Token = { sym: string; addr: Address; dec: number; logo: string };

/** Token di X Layer yang bisa ditukar (semuanya bisa jadi jaminan di LINTEL). */
export const XL: Token[] = [
  { sym: 'OKB', addr: NATIVE, dec: 18, logo: '/logos/okb.png' },
  { sym: 'USDT0', addr: '0x779Ded0c9e1022225f8E0630b35a9b54bE713736', dec: 6, logo: '/logos/usdt0.png' },
  { sym: 'USDC', addr: '0xB6CEceAB302E2E4948951eE7843FC24E92933061', dec: 6, logo: '/logos/usdc.svg' },
  { sym: 'USDG', addr: '0x4ae46a509f6b1d9056937ba4500cb143933d2dc8', dec: 6, logo: '/logos/usdg.svg' },
];

/** Token asal untuk bridge ke X Layer, per chain. */
export const SRC: Record<number, Token[]> = {
  1: [
    { sym: 'USDC', addr: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', dec: 6, logo: '/logos/usdc.svg' },
    { sym: 'USDT', addr: '0xdAC17F958D2ee523a2206206994597C13D831ec7', dec: 6, logo: '/logos/usdt.png' },
    { sym: 'ETH', addr: NATIVE, dec: 18, logo: '/logos/eth.svg' },
  ],
  42161: [
    { sym: 'USDC', addr: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', dec: 6, logo: '/logos/usdc.svg' },
    { sym: 'USDT0', addr: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', dec: 6, logo: '/logos/usdt0.png' },
    { sym: 'ETH', addr: NATIVE, dec: 18, logo: '/logos/eth.svg' },
  ],
  8453: [
    { sym: 'USDC', addr: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', dec: 6, logo: '/logos/usdc.svg' },
    { sym: 'ETH', addr: NATIVE, dec: 18, logo: '/logos/eth.svg' },
  ],
  10: [
    { sym: 'USDC', addr: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', dec: 6, logo: '/logos/usdc.svg' },
    { sym: 'ETH', addr: NATIVE, dec: 18, logo: '/logos/eth.svg' },
  ],
  137: [
    { sym: 'USDC', addr: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', dec: 6, logo: '/logos/usdc.svg' },
    { sym: 'POL', addr: NATIVE, dec: 18, logo: '/logos/polygon.svg' },
  ],
  56: [
    { sym: 'USDC', addr: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', dec: 18, logo: '/logos/usdc.svg' },
    { sym: 'USDT', addr: '0x55d398326f99059fF775485246999027B3197955', dec: 18, logo: '/logos/usdt.png' },
    { sym: 'BNB', addr: NATIVE, dec: 18, logo: '/logos/bnb.png' },
  ],
};

type Provider = Parameters<typeof custom>[0];
type Req = { request: (a: { method: string; params?: unknown }) => Promise<unknown> };

const viemChain = (c: Chain) => defineChain({ id: c.id, name: c.name, nativeCurrency: c.native, rpcUrls: { default: { http: [c.rpc] } }, blockExplorers: { default: { name: 'Explorer', url: c.explorer } } });
const pub = (id: number) => createPublicClient({ chain: viemChain(CHAINS[id]), transport: http(CHAINS[id].rpc) });

const ERC20 = [
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ name: 'o', type: 'address' }, { name: 's', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ name: 's', type: 'address' }, { name: 'a', type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'a', type: 'address' }], outputs: [{ type: 'uint256' }] },
] as const;

/** Jumlah desimal (string dari input) ke satuan terkecil token. */
export function toUnits(v: string | number, dec: number): bigint {
  const [i, f = ''] = String(v).split('.');
  return BigInt((i || '0') + f.slice(0, dec).padEnd(dec, '0'));
}

export async function balanceOf(chainId: number, token: Token, owner: Address): Promise<number> {
  const pc = pub(chainId);
  const b = token.addr === NATIVE ? await pc.getBalance({ address: owner }) : await pc.readContract({ address: token.addr, abi: ERC20, functionName: 'balanceOf', args: [owner] });
  return Number(b) / 10 ** token.dec;
}

export type LQuote = {
  out: number;
  min: number;
  route: string;
  gasUsd: number;
  feeUsd: number;
  secs: number;
  impact: number;
  at: number;
  approval: Address | null;
  tx: { to: Address; data: Hex; value?: string; gasLimit?: string; gasPrice?: string; chainId: number };
  tool: string;
};

export class QuoteError extends Error {}

const sum = (xs: { amountUSD?: string }[] | undefined) => (xs ?? []).reduce((a, x) => a + Number(x.amountUSD || 0), 0);

/** Kutipan harga LI.FI. Alamat pengirim dipakai agar transaksi siap ditandatangani. */
export async function quote(p: { fromChain: number; toChain: number; from: Token; to: Token; amount: string; user: Address | null; slippage?: number }): Promise<LQuote> {
  const q = new URLSearchParams({
    fromChain: String(p.fromChain),
    toChain: String(p.toChain),
    fromToken: p.from.addr,
    toToken: p.to.addr,
    fromAmount: toUnits(p.amount, p.from.dec).toString(),
    fromAddress: p.user ?? '0x1111111111111111111111111111111111111111',
    slippage: String(p.slippage ?? 0.005),
    order: 'CHEAPEST',
  });
  const r = await fetch(`${API}/quote?${q}`, { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.estimate || !j?.transactionRequest) throw new QuoteError(j?.message || `HTTP ${r.status}`);
  const e = j.estimate;
  const fromUsd = Number(e.fromAmountUSD || 0);
  const toUsd = Number(e.toAmountUSD || 0);
  const tr = j.transactionRequest;
  return {
    out: Number(e.toAmount) / 10 ** p.to.dec,
    min: Number(e.toAmountMin) / 10 ** p.to.dec,
    route: String(j.toolDetails?.name ?? j.tool ?? ''),
    gasUsd: sum(e.gasCosts),
    feeUsd: sum((e.feeCosts ?? []).filter((f: { included?: boolean }) => f.included !== false)),
    secs: Number(e.executionDuration || 0),
    impact: fromUsd > 0 ? ((toUsd - fromUsd) / fromUsd) * 100 : 0,
    at: Date.now(),
    approval: p.from.addr === NATIVE ? null : (e.approvalAddress as Address),
    tx: { to: tr.to, data: tr.data, value: tr.value, gasLimit: tr.gasLimit, gasPrice: tr.gasPrice, chainId: Number(tr.chainId) },
    tool: String(j.tool ?? ''),
  };
}

/** Pindahkan dompet ke chain yang diminta (tambahkan bila belum ada). */
export async function switchTo(p: Provider, id: number) {
  const c = CHAINS[id];
  const req = (p as Req).request;
  try {
    await req({ method: 'wallet_switchEthereumChain', params: [{ chainId: c.hex }] });
  } catch (e) {
    if ((e as { code?: number })?.code !== 4902) throw e;
    await req({ method: 'wallet_addEthereumChain', params: [{ chainId: c.hex, chainName: c.name, nativeCurrency: c.native, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer] }] });
  }
}

export type XStep = 'chain' | 'approve' | 'send' | 'bridge' | 'done' | 'failed';

/** Jalankan kutipan: pindah chain, approve bila perlu, kirim transaksi, lalu tunggu bridge selesai. */
export async function execute(p: Provider, user: Address, from: Token, amount: string, q: LQuote, toChain: number, onStep: (s: XStep, hash?: Hex) => void): Promise<{ hash: Hex; status: 'DONE' | 'FAILED' | 'PENDING' }> {
  const chainId = q.tx.chainId;
  const pc = pub(chainId);
  const wc = createWalletClient({ account: user, chain: viemChain(CHAINS[chainId]), transport: custom(p) });
  onStep('chain');
  await switchTo(p, chainId);
  const units = toUnits(amount, from.dec);
  if (q.approval && from.addr !== NATIVE) {
    const allowance = await pc.readContract({ address: from.addr, abi: ERC20, functionName: 'allowance', args: [user, q.approval] });
    if (allowance < units) {
      onStep('approve');
      const h = await wc.writeContract({ address: from.addr, abi: ERC20, functionName: 'approve', args: [q.approval, units] });
      await pc.waitForTransactionReceipt({ hash: h });
    }
  }
  onStep('send');
  const hash = await wc.sendTransaction({
    to: q.tx.to,
    data: q.tx.data,
    value: q.tx.value ? BigInt(q.tx.value) : 0n,
    gas: q.tx.gasLimit ? BigInt(q.tx.gasLimit) : undefined,
  });
  const rc = await pc.waitForTransactionReceipt({ hash });
  if (rc.status !== 'success') {
    onStep('failed', hash);
    return { hash, status: 'FAILED' };
  }
  if (chainId === toChain) {
    onStep('done', hash);
    return { hash, status: 'DONE' };
  }
  onStep('bridge', hash);
  const status = await waitBridge(hash, chainId, toChain, q.tool);
  onStep(status === 'DONE' ? 'done' : status === 'FAILED' ? 'failed' : 'bridge', hash);
  return { hash, status };
}

/** Tanya status bridge ke LI.FI tiap 6 detik sampai selesai (maksimal ±30 menit). */
export async function waitBridge(hash: Hex, fromChain: number, toChain: number, bridge: string): Promise<'DONE' | 'FAILED' | 'PENDING'> {
  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    try {
      const q = new URLSearchParams({ txHash: hash, fromChain: String(fromChain), toChain: String(toChain), bridge });
      const j = await (await fetch(`${API}/status?${q}`, { cache: 'no-store' })).json();
      if (j?.status === 'DONE') return 'DONE';
      if (j?.status === 'FAILED') return 'FAILED';
    } catch {}
  }
  return 'PENDING';
}
