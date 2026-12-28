import type { Address } from 'viem';

// Orderly mainnet untuk LINTEL: broker "lintel", dompet pengguna di X Layer.
export type Tok = {
  /** Nama token di Orderly (dipakai untuk tokenHash dan penarikan). */
  sym: 'USDC' | 'USDT' | 'USDG' | 'OKB';
  /** Nama yang ditampilkan. */
  name: string;
  /** Alamat kontrak di X Layer; null = koin asli (OKB). */
  addr: Address | null;
  dec: number;
  /** Presisi buku Orderly untuk jumlah penarikan (OKB 8, stablecoin 6). */
  odec: number;
  logo: string;
  /** Nilai sebagai jaminan (1 = 100%). */
  w: number;
  /** Biaya tarik dari Orderly, dalam token itu. */
  fee: number;
};

export type NetCfg = {
  key: 'mainnet';
  api: string;
  brokerId: string;
  chainId: number;
  chainHex: `0x${string}`;
  chainName: string;
  rpc: string;
  explorer: string;
  currency: { name: string; symbol: string; decimals: number };
  vault: Address;
  ledger: Address;
  tokens: Tok[];
};

export const NET: NetCfg = {
  key: 'mainnet',
  api: 'https://api.orderly.org',
  brokerId: 'lintel',
  chainId: 196,
  chainHex: '0xc4',
  chainName: 'X Layer',
  rpc: 'https://rpc.xlayer.tech',
  explorer: 'https://www.oklink.com/xlayer',
  currency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  vault: '0x816f722424B49Cf1275cc86DA9840Fbd5a6167e9',
  ledger: '0x6F7a338F2aA472838dEFD3283eB360d4Dff5D203',
  tokens: [
    { sym: 'USDC', name: 'USDC', addr: '0xB6CEceAB302E2E4948951eE7843FC24E92933061', dec: 6, odec: 6, logo: '/logos/usdc.svg', w: 1, fee: 1 },
    { sym: 'USDT', name: 'USDT0', addr: '0x779Ded0c9e1022225f8E0630b35a9b54bE713736', dec: 6, odec: 6, logo: '/logos/usdt0.png', w: 1, fee: 1 },
    { sym: 'USDG', name: 'USDG', addr: '0x4ae46a509f6b1d9056937ba4500cb143933d2dc8', dec: 6, odec: 6, logo: '/logos/usdg.svg', w: 0.98, fee: 1 },
    { sym: 'OKB', name: 'OKB', addr: null, dec: 18, odec: 8, logo: '/logos/okb.png', w: 0.75, fee: 0.01 },
  ],
};

export const tokOf = (sym: string) => NET.tokens.find((t) => t.sym === sym) ?? NET.tokens[0];
