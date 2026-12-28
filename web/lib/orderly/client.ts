'use client';

import { createPublicClient, createWalletClient, custom, defineChain, encodeAbiParameters, http, keccak256, parseUnits, toBytes, type Address, type Hex } from 'viem';
import type { NetCfg, Tok } from './config';
import { newKey, saveKey, signMsg, type OKey } from './key';

/*
 * Klien Orderly tanpa SDK. Semua tanda tangan dilakukan di browser pengguna:
 * - tanda tangan dompet (EIP-712) untuk daftar akun, menambah kunci, menarik dana;
 * - kunci ed25519 di browser untuk order. Server LINTEL tidak pernah melihat kunci apa pun.
 */
type Provider = Parameters<typeof custom>[0];

const OFF_CHAIN = '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC' as const;
const TYPES = {
  Registration: [
    { name: 'brokerId', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'timestamp', type: 'uint64' },
    { name: 'registrationNonce', type: 'uint256' },
  ],
  AddOrderlyKey: [
    { name: 'brokerId', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'orderlyKey', type: 'string' },
    { name: 'scope', type: 'string' },
    { name: 'timestamp', type: 'uint64' },
    { name: 'expiration', type: 'uint64' },
  ],
  Withdraw: [
    { name: 'brokerId', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'receiver', type: 'address' },
    { name: 'token', type: 'string' },
    { name: 'amount', type: 'uint256' },
    { name: 'withdrawNonce', type: 'uint64' },
    { name: 'timestamp', type: 'uint64' },
  ],
  SettlePnl: [
    { name: 'brokerId', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'settleNonce', type: 'uint64' },
    { name: 'timestamp', type: 'uint64' },
  ],
} as const;

const DEP = {
  type: 'tuple',
  components: [
    { name: 'accountId', type: 'bytes32' },
    { name: 'brokerHash', type: 'bytes32' },
    { name: 'tokenHash', type: 'bytes32' },
    { name: 'tokenAmount', type: 'uint128' },
  ],
} as const;
const VAULT = [
  { type: 'function', name: 'deposit', stateMutability: 'payable', inputs: [{ name: 'data', ...DEP }], outputs: [] },
  { type: 'function', name: 'getDepositFee', stateMutability: 'view', inputs: [{ name: 'receiver', type: 'address' }, { name: 'data', ...DEP }], outputs: [{ type: 'uint256' }] },
] as const;
const ERC20 = [
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ name: 'o', type: 'address' }, { name: 's', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ name: 's', type: 'address' }, { name: 'a', type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'a', type: 'address' }], outputs: [{ type: 'uint256' }] },
] as const;

export class OrderlyError extends Error {
  code?: number;
  constructor(msg: string, code?: number) {
    super(msg);
    this.code = code;
  }
}

const chainOf = (c: NetCfg) =>
  defineChain({ id: c.chainId, name: c.chainName, nativeCurrency: c.currency, rpcUrls: { default: { http: [c.rpc] } }, blockExplorers: { default: { name: 'Explorer', url: c.explorer } } });
const pub = (c: NetCfg) => createPublicClient({ chain: chainOf(c), transport: http(c.rpc) });
const wal = (c: NetCfg, p: Provider, a: Address) => createWalletClient({ account: a, chain: chainOf(c), transport: custom(p) });
const domain = (c: NetCfg, off = true) => ({ name: 'Orderly', version: '1', chainId: c.chainId, verifyingContract: off ? OFF_CHAIN : c.ledger });

export const brokerHash = (id: string) => keccak256(toBytes(id));
export const tokenHash = (t: string) => keccak256(toBytes(t));
export const accountIdOf = (address: Address, brokerId: string) =>
  keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'bytes32' }], [address, brokerHash(brokerId)]));

async function json<T>(r: Response): Promise<T> {
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.success === false) throw new OrderlyError(j?.message || `HTTP ${r.status}`, j?.code);
  return j.data as T;
}

export async function getJson<T>(c: NetCfg, path: string): Promise<T> {
  return json<T>(await fetch(`${c.api}${path}`, { cache: 'no-store' }));
}

/** Permintaan bertanda tangan kunci ed25519: timestamp + METHOD + path(+query) + body. */
export async function signed<T>(c: NetCfg, k: OKey, accountId: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const ts = String(Date.now());
  const raw = body === undefined ? '' : JSON.stringify(body);
  const sig = signMsg(k, `${ts}${method}${path}${raw}`);
  const r = await fetch(`${c.api}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      'Content-Type': method === 'GET' || method === 'DELETE' ? 'application/x-www-form-urlencoded' : 'application/json',
      'orderly-timestamp': ts,
      'orderly-account-id': accountId,
      'orderly-key': k.pub,
      'orderly-signature': sig,
    },
    body: raw || undefined,
  });
  return json<T>(r);
}

/** Pindahkan dompet ke jaringan yang dipakai (tambahkan bila belum ada). */
export async function ensureChain(c: NetCfg, p: Provider) {
  const req = (p as { request: (a: { method: string; params?: unknown }) => Promise<unknown> }).request;
  try {
    await req({ method: 'wallet_switchEthereumChain', params: [{ chainId: c.chainHex }] });
  } catch (e) {
    if ((e as { code?: number })?.code !== 4902) throw e;
    await req({
      method: 'wallet_addEthereumChain',
      params: [{ chainId: c.chainHex, chainName: c.chainName, nativeCurrency: c.currency, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer] }],
    });
  }
}

/** Akun Orderly milik alamat ini (null bila belum terdaftar). */
export async function findAccount(c: NetCfg, address: Address): Promise<string | null> {
  try {
    const d = await getJson<{ account_id: string }>(c, `/v1/get_account?address=${address}&broker_id=${c.brokerId}`);
    return d.account_id;
  } catch {
    return null;
  }
}

export async function register(c: NetCfg, p: Provider, address: Address): Promise<string> {
  const { registration_nonce } = await getJson<{ registration_nonce: string }>(c, '/v1/registration_nonce');
  const timestamp = Date.now();
  const message = { brokerId: c.brokerId, chainId: c.chainId, timestamp, registrationNonce: registration_nonce };
  const signature = await wal(c, p, address).signTypedData({
    domain: domain(c),
    types: { Registration: TYPES.Registration },
    primaryType: 'Registration',
    message: { ...message, chainId: BigInt(c.chainId), timestamp: BigInt(timestamp), registrationNonce: BigInt(registration_nonce) },
  });
  const r = await fetch(`${c.api}/v1/register_account`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, signature, userAddress: address }) });
  const d = await json<{ account_id: string }>(r);
  return d.account_id;
}

/** Buat kunci trading baru (berlaku 365 hari), daftarkan dengan tanda tangan dompet, simpan di browser. */
export async function addKey(c: NetCfg, p: Provider, address: Address, accountId: string): Promise<OKey> {
  const k = newKey(365);
  const timestamp = Date.now();
  const message = { brokerId: c.brokerId, chainId: c.chainId, orderlyKey: k.pub, scope: 'read,trading', timestamp, expiration: k.exp };
  const signature = await wal(c, p, address).signTypedData({
    domain: domain(c),
    types: { AddOrderlyKey: TYPES.AddOrderlyKey },
    primaryType: 'AddOrderlyKey',
    message: { ...message, chainId: BigInt(c.chainId), timestamp: BigInt(timestamp), expiration: BigInt(k.exp) },
  });
  const r = await fetch(`${c.api}/v1/orderly_key`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, signature, userAddress: address }) });
  await json(r);
  saveKey(c.key, accountId, k);
  return k;
}

/** Saldo dompet di X Layer untuk setiap token jaminan. */
export async function walletBalances(c: NetCfg, address: Address): Promise<Record<string, number>> {
  const pc = pub(c);
  const out: Record<string, number> = {};
  await Promise.all(
    c.tokens.map(async (t) => {
      try {
        const b = t.addr ? await pc.readContract({ address: t.addr, abi: ERC20, functionName: 'balanceOf', args: [address] }) : await pc.getBalance({ address });
        out[t.sym] = Number(b) / 10 ** t.dec;
      } catch {
        out[t.sym] = 0;
      }
    }),
  );
  return out;
}

export type Step = 'approve' | 'deposit' | 'done';

/** Setor ke vault Orderly di X Layer: approve (bila perlu), cek biaya, lalu deposit dengan biaya sebagai value. */
export async function deposit(c: NetCfg, p: Provider, address: Address, accountId: string, t: Tok, amount: number, onStep: (s: Step, tx?: Hex) => void) {
  const pc = pub(c);
  const wc = wal(c, p, address);
  const units = parseUnits(amount.toFixed(Math.min(t.dec, 8)), t.dec);
  const data = { accountId: accountId as Hex, brokerHash: brokerHash(c.brokerId), tokenHash: tokenHash(t.sym), tokenAmount: units };
  if (t.addr) {
    const allowance = await pc.readContract({ address: t.addr, abi: ERC20, functionName: 'allowance', args: [address, c.vault] });
    if (allowance < units) {
      onStep('approve');
      const tx = await wc.writeContract({ address: t.addr, abi: ERC20, functionName: 'approve', args: [c.vault, units] });
      await pc.waitForTransactionReceipt({ hash: tx });
    }
  }
  const fee = await pc.readContract({ address: c.vault, abi: VAULT, functionName: 'getDepositFee', args: [address, data] });
  onStep('deposit');
  // Koin asli (OKB): jumlah setoran ikut dikirim sebagai value bersama biayanya.
  const tx = await wc.writeContract({ address: c.vault, abi: VAULT, functionName: 'deposit', args: [data], value: t.addr ? fee : fee + units });
  await pc.waitForTransactionReceipt({ hash: tx });
  onStep('done', tx);
  return tx;
}

async function settle(c: NetCfg, p: Provider, address: Address, k: OKey, accountId: string) {
  const { settle_nonce } = await signed<{ settle_nonce: number }>(c, k, accountId, 'GET', '/v1/settle_nonce');
  const timestamp = Date.now();
  const message = { brokerId: c.brokerId, chainId: c.chainId, settleNonce: settle_nonce, timestamp };
  const signature = await wal(c, p, address).signTypedData({
    domain: domain(c, false),
    types: { SettlePnl: TYPES.SettlePnl },
    primaryType: 'SettlePnl',
    message: { ...message, chainId: BigInt(c.chainId), settleNonce: BigInt(settle_nonce), timestamp: BigInt(timestamp) },
  });
  await signed(c, k, accountId, 'POST', '/v1/settle_pnl', { message, signature, userAddress: address, verifyingContract: c.ledger });
}

/** Tarik dana ke dompet di X Layer (selesaikan PnL dulu bila ada yang belum diselesaikan). */
export async function withdraw(c: NetCfg, p: Provider, address: Address, k: OKey, accountId: string, t: Tok, amount: number, unsettled: number) {
  if (Math.abs(unsettled) > 0.000001) await settle(c, p, address, k, accountId);
  const { withdraw_nonce } = await signed<{ withdraw_nonce: number }>(c, k, accountId, 'GET', '/v1/withdraw_nonce');
  const timestamp = Date.now();
  // Jumlah penarikan memakai presisi buku Orderly (OKB 8 desimal), bukan desimal kontrak.
  const units = parseUnits(amount.toFixed(t.odec), t.odec);
  const message = { brokerId: c.brokerId, chainId: c.chainId, receiver: address, token: t.sym, amount: units.toString(), withdrawNonce: withdraw_nonce, timestamp };
  const signature = await wal(c, p, address).signTypedData({
    domain: domain(c, false),
    types: { Withdraw: TYPES.Withdraw },
    primaryType: 'Withdraw',
    message: { ...message, chainId: BigInt(c.chainId), amount: units, withdrawNonce: BigInt(withdraw_nonce), timestamp: BigInt(timestamp) },
  });
  return signed<{ withdraw_id: number }>(c, k, accountId, 'POST', '/v1/withdraw_request', { message, signature, userAddress: address, verifyingContract: c.ledger });
}
