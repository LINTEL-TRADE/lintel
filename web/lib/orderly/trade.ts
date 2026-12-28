'use client';

import type { NetCfg } from './config';
import type { OKey } from './key';
import { signed } from './client';

// Data dan aksi trading akun Orderly (semua permintaan ditandatangani kunci trading di browser).
export type OPos = {
  symbol: string;
  position_qty: number;
  average_open_price: number;
  mark_price: number;
  unsettled_pnl: number;
  est_liq_price: number;
  leverage?: number;
  margin_mode?: string;
  cost_position: number;
  imr: number;
  mmr: number;
  timestamp: number;
};
export type OPositions = {
  free_collateral: number;
  total_collateral_value: number;
  margin_ratio: number;
  maintenance_margin_ratio: number;
  initial_margin_ratio: number;
  account_value?: number;
  rows: OPos[];
};
export type OOrder = {
  order_id: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: string;
  price: number | null;
  quantity: number;
  executed_quantity: number;
  status: string;
  reduce_only: boolean;
  created_time: number;
};
export type OAlgo = {
  algo_order_id: number;
  symbol: string;
  algo_type: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  trigger_price?: number;
  price?: number;
  type?: string;
  created_time: number;
  child_orders?: OAlgo[];
};
export type OHolding = { token: string; holding: number; frozen: number; pending_short: number };
export type OInfo = { max_leverage: number; taker_fee_rate: number; maker_fee_rate: number };
export type OTrade = { id: number; symbol: string; side: 'BUY' | 'SELL'; executed_price: number; executed_quantity: number; fee: number; realized_pnl: number; executed_timestamp: number; is_maker: number };
export type OHist = { position_id: number; symbol: string; side: string; avg_open_price: number; avg_close_price: number; closed_position_qty: number; realized_pnl: number; open_timestamp: number; close_timestamp: number; leverage: number; status: string };
export type OFund = { symbol: string; funding_rate: number; funding_fee: number; payment_type: string; created_time: number };

export const perpSym = (base: string) => `PERP_${base}_USDC`;
export const baseOf = (sym: string) => sym.split('_')[1] ?? sym;

type Acc = { c: NetCfg; k: OKey; id: string };
const g = <T>(a: Acc, path: string) => signed<T>(a.c, a.k, a.id, 'GET', path);

export const positions = (a: Acc) => g<OPositions>(a, '/v1/positions');
export const orders = (a: Acc) => g<{ rows: OOrder[] }>(a, '/v1/orders?status=INCOMPLETE&size=100').then((d) => d.rows);
export const algos = (a: Acc) => g<{ rows: OAlgo[] }>(a, '/v1/algo/orders?status=INCOMPLETE&size=100').then((d) => d.rows ?? []);
export const holding = (a: Acc) => g<{ holding: OHolding[] }>(a, '/v1/client/holding').then((d) => d.holding);
export const info = (a: Acc) => g<OInfo>(a, '/v1/client/info');
export const trades = (a: Acc) => g<{ rows: OTrade[] }>(a, '/v1/trades?size=100').then((d) => d.rows);
export const history = (a: Acc) => g<{ rows: OHist[] }>(a, '/v1/position_history?limit=100').then((d) => d.rows);
export const funding = (a: Acc) => g<{ rows: OFund[] }>(a, '/v1/funding_fee/history?size=60').then((d) => d.rows);

export type OrderBody = {
  symbol: string;
  order_type: 'LIMIT' | 'MARKET' | 'IOC' | 'FOK' | 'POST_ONLY';
  side: 'BUY' | 'SELL';
  order_quantity: number;
  order_price?: number;
  reduce_only?: boolean;
  margin_mode?: 'CROSS' | 'ISOLATED';
};
export const placeOrder = (a: Acc, b: OrderBody) => signed<{ order_id: number }>(a.c, a.k, a.id, 'POST', '/v1/order', b);
export const cancelOrder = (a: Acc, id: number, symbol: string) => signed(a.c, a.k, a.id, 'DELETE', `/v1/order?order_id=${id}&symbol=${symbol}`);
export const placeAlgo = (a: Acc, b: Record<string, unknown>) => signed<{ order_id: number }>(a.c, a.k, a.id, 'POST', '/v1/algo/order', b);
export const cancelAlgo = (a: Acc, id: number, symbol: string) => signed(a.c, a.k, a.id, 'DELETE', `/v1/algo/order?order_id=${id}&symbol=${symbol}`);
export const setLeverage = (a: Acc, symbol: string, leverage: number, margin_mode: 'CROSS' | 'ISOLATED') =>
  signed(a.c, a.k, a.id, 'POST', '/v1/client/leverages', { symbol, leverage, margin_mode });

/** TP/SL untuk seluruh posisi (ditutup otomatis memakai harga mark). */
export function positionTpsl(symbol: string, closeSide: 'BUY' | 'SELL', tp?: number, sl?: number) {
  const child = (algo_type: string, trigger_price: number) => ({ symbol, algo_type, side: closeSide, type: 'CLOSE_POSITION', trigger_price_type: 'MARK_PRICE', trigger_price, reduce_only: true });
  return {
    symbol,
    algo_type: 'POSITIONAL_TP_SL',
    trigger_price_type: 'MARK_PRICE',
    child_orders: [...(tp ? [child('TAKE_PROFIT', tp)] : []), ...(sl ? [child('STOP_LOSS', sl)] : [])],
  };
}

// Riwayat dan statistik akun untuk Portfolio.
export type OAsset = { id: string; tx_id: string; side: 'DEPOSIT' | 'WITHDRAW'; token: string; amount: number; fee: number; trans_status: string; created_time: number; chain_id: string };
export type ODaily = { date: string; account_value: number; pnl: number; perp_volume: number; snapshot_time: number };
export type OStats = { perp_trading_volume_last_30_days?: number; trading_volume_ytd?: number; days_since_registration?: number; [k: string]: number | undefined };
export const assets = (a: Acc) => g<{ rows: OAsset[] }>(a, '/v1/asset/history?page=1&size=50').then((d) => d.rows ?? []);
export const daily = (a: Acc, start: string, end: string) => g<{ rows: ODaily[] }>(a, `/v1/client/statistics/daily?start_date=${start}&end_date=${end}&page=1&size=100`).then((d) => d.rows ?? []);
export const stats = (a: Acc) => g<OStats>(a, '/v1/client/statistics');

// Referral Orderly: kode dibagikan pengguna, diikat sebelum setoran pertama.
export type ORefCode = { code: string; bonus_max_rebate_rate: number; bonus_referrer_rebate_rate: number; bonus_referee_rebate_rate: number; total_invites: number; total_traded: number };
export type ORefInfo = {
  referrer_info?: { referral_codes?: ORefCode[]; total_invites?: number; total_traded?: number; total_referee_volume?: number; total_referrer_rebate?: number; '30d_referrer_rebate'?: number; '7d_referrer_rebate'?: number } | null;
  referee_info?: { referer_code?: string; bonus_referee_rebate_rate?: number; total_referee_rebate?: number } | null;
};
export type OAutoRef = { required_volume: number; completed_volume: number; auto_referral_code?: string | null };
export const refInfo = (a: Acc) => g<ORefInfo>(a, '/v1/referral/info');
export const autoRef = (a: Acc) => g<OAutoRef>(a, '/v1/referral/auto_referral/progress');
export const bindRef = (a: Acc, code: string) => signed(a.c, a.k, a.id, 'POST', '/v1/referral/bind', { referral_code: code });
export type ORefee = { account_id: string; user_address: string; code_binding_time: number; volume: number; referral_rebate: number; trade_status: string };
export const referees = (a: Acc) => g<{ rows: ORefee[] }>(a, '/v1/referral/referee_info?page=1&size=20&sort=descending_volume').then((d) => d.rows ?? []);

// Khusus dompet admin broker: pengaturan referral otomatis dan membuat kode khusus.
export type OAutoCfg = { required_trading_volume: number; max_rebate: number; referrer_rebate: number; referee_rebate: number; enable: boolean; description?: string };
export const autoCfg = (a: Acc) => g<OAutoCfg>(a, '/v1/referral/auto_referral/info');
export const setAutoCfg = (a: Acc, b: OAutoCfg) => signed(a.c, a.k, a.id, 'POST', '/v1/referral/auto_referral/update', b);
export const createRef = (a: Acc, b: { account_id: string; referral_code: string; bonus_max_rebate_rate: number; bonus_referrer_rebate_rate: number; bonus_referee_rebate_rate: number }) =>
  signed(a.c, a.k, a.id, 'POST', '/v1/referral/create', b);
