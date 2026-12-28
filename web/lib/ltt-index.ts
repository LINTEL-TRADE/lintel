import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { orderly } from './orderly';

/*
 * Pencatat transaksi $LTT dari kontrak launchpad di X Layer (bonding curve).
 * Event Buy/Sell berisi: waktu, token, pelaku, jumlah LTT, OKB kotor, fee, harga setelah transaksi.
 * Disimpan di memori + file di folder sementara sistem (bukan di folder proyek, supaya dev server tidak memuat ulang).
 */
const RPC = 'https://rpc.xlayer.tech';
const PORTAL = '0xb30d8c4216e1f21f27444d2ffaee3ad577808678';
const TOKEN = 'be77779c322c63797899f1073027ddf5d1fa7777';
const CREATED = 79701257;
const BUY = '0xa800a2038683844fac66747f771bfdfae862eb28b16bcfa387afa9fbacce8ff7';
const SELL = '0x03a4693e592f5e75dc7c136acb39b146d2b4966c0e509c34f362dee02b3b861a';
const SOLD = '0x115c78ad17c4763fb97bca94f3e59dc8cb2e59c9d3862f24a694ec401200f562';
const STEP = 100; // batas RPC X Layer: 100 blok per permintaan log
const FILE = path.join(os.tmpdir(), 'lintel-ltt-index.json');

export type LttTrade = { t: number; s: 1 | -1; q: number; okb: number; fee: number; p: number; a: string; w?: string; tx: string; b: number; i: number };
type State = { last: number; trades: LttTrade[]; sold: number };

let state: State | null = null;
let syncing: Promise<void> | null = null;
let syncedAt = 0;

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      return j.result as T;
    } catch (e) {
      if (k === 2) throw e;
      await new Promise((res) => setTimeout(res, 400 * (k + 1)));
    }
  }
  throw new Error('rpc');
}

type Log = { topics: string[]; data: string; blockNumber: string; logIndex: string; transactionHash: string };
const word = (d: string, i: number) => BigInt('0x' + (d.slice(2 + 64 * i, 2 + 64 * (i + 1)) || '0'));
const num = (v: bigint) => Number(v) / 1e18;

async function scan(from: number, to: number, s: State) {
  const ranges: [number, number][] = [];
  for (let b = from; b <= to; b += STEP) ranges.push([b, Math.min(to, b + STEP - 1)]);
  const out: Log[][] = [];
  // Lima permintaan sekaligus supaya cepat tapi tidak membanjiri RPC.
  for (let k = 0; k < ranges.length; k += 5) {
    const part = await Promise.all(
      ranges.slice(k, k + 5).map(([a, b]) => rpc<Log[]>('eth_getLogs', [{ address: PORTAL, topics: [[BUY, SELL, SOLD]], fromBlock: '0x' + a.toString(16), toBlock: '0x' + b.toString(16) }])),
    );
    out.push(...part);
  }
  const seen = new Set(s.trades.map((x) => `${x.tx}:${x.i}`));
  for (const l of out.flat()) {
    if (!l.data.includes(TOKEN)) continue;
    const topic = l.topics[0];
    if (topic === SOLD) {
      s.sold = num(word(l.data, 1));
      continue;
    }
    const i = parseInt(l.logIndex, 16);
    if (seen.has(`${l.transactionHash}:${i}`)) continue;
    const okb = num(word(l.data, 4));
    s.trades.push({
      t: Number(word(l.data, 0)),
      s: topic === BUY ? 1 : -1,
      a: '0x' + l.data.slice(2 + 64 * 2 + 24, 2 + 64 * 3),
      q: num(word(l.data, 3)),
      okb,
      fee: num(word(l.data, 5)),
      p: num(word(l.data, 6)),
      tx: l.transactionHash,
      b: parseInt(l.blockNumber, 16),
      i,
    });
  }
  s.trades.sort((x, y) => x.b - y.b || x.i - y.i);
  await senders(s);
  s.last = to;
}

/**
 * Pelaku asli = pengirim transaksi (event mencatat alamat router).
 * RPC X Layer menolak permintaan berkelompok yang besar, jadi diambil satu per satu, 10 sekaligus,
 * maksimal 200 per putaran; sisanya menyusul di putaran berikutnya.
 */
async function senders(s: State) {
  const need = [...new Set(s.trades.filter((x) => !x.w).map((x) => x.tx))].slice(-200);
  const who = new Map<string, string>();
  for (let k = 0; k < need.length; k += 10) {
    const part = need.slice(k, k + 10);
    const res = await Promise.allSettled(part.map((h) => rpc<{ from?: string } | null>('eth_getTransactionByHash', [h])));
    res.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value?.from) who.set(part[i], r.value.from.toLowerCase());
    });
    if (res.every((r) => r.status === 'rejected')) break;
  }
  for (const x of s.trades) if (!x.w && who.has(x.tx)) x.w = who.get(x.tx);
}

async function load(): Promise<State> {
  try {
    const s = JSON.parse(await fs.readFile(FILE, 'utf8')) as State;
    if (s && Array.isArray(s.trades) && s.last >= CREATED) return s;
  } catch {}
  return { last: CREATED - 1, trades: [], sold: 0 };
}

/** Ambil transaksi baru (paling sering tiap 3 detik). Panggilan bersamaan berbagi satu proses. */
export async function sync(): Promise<State> {
  if (state && Date.now() - syncedAt < 3000) return state;
  syncing ??= (async () => {
    state ??= await load();
    const head = parseInt(await rpc<string>('eth_blockNumber', []), 16);
    const before = state.trades.filter((x) => x.w).length;
    const grew = head > state.last;
    if (grew) await scan(state.last + 1, head, state);
    else await senders(state);
    if (grew || state.trades.filter((x) => x.w).length !== before) fs.writeFile(FILE, JSON.stringify(state)).catch(() => {});
    syncedAt = Date.now();
  })().finally(() => {
    syncing = null;
  });
  await syncing;
  return state!;
}

let okbAt = 0;
let okbPx = 0;
/** Harga OKB dalam USD: dari daftar pasar Orderly (simbol OKB apa pun), cadangan dari LI.FI. Disimpan 10 detik. */
export async function okbUsd(): Promise<number> {
  if (okbPx && Date.now() - okbAt < 10000) return okbPx;
  try {
    const j = await orderly<{ data?: { rows?: { symbol: string; mark_price: number }[] } }>('/v1/public/futures');
    const row = j?.data?.rows?.find((r) => r.symbol.split('_')[1] === 'OKB');
    if (row?.mark_price) okbPx = Number(row.mark_price);
  } catch {}
  if (!okbPx) {
    try {
      const r = await fetch('https://li.quest/v1/token?chain=196&token=0x0000000000000000000000000000000000000000', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      okbPx = Number((await r.json())?.priceUSD) || 0;
    } catch {}
  }
  if (okbPx) okbAt = Date.now();
  return okbPx;
}
