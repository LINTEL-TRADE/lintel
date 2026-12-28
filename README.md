<!-- Logo: add the LINTEL logo here once it is uploaded, e.g. <img src=".github/logo.png" width="160" alt="LINTEL"> -->

# LINTEL

**Trade everything. On X Layer.**

LINTEL is a perpetual futures exchange for X Layer. Trade crypto, stocks, gold, silver and oil
with up to 20× leverage, straight from your own wallet. Orders are matched on Orderly's shared
order book, and funds stay in Orderly's vault contract on X Layer, never with LINTEL.

[Website](https://lintel.bond) · [Trade](https://lintel.bond/trade) · [Docs](https://lintel.bond/docs)

---

## Features

| | |
|---|---|
| **Perpetuals** | 130+ markets: crypto, stocks, indices, gold, silver and oil, up to 20× |
| **Order types** | Market, limit (GTC, IOC, FOK, Post-only), stop market, stop limit, trailing stop, scaled orders, TP/SL, reduce-only |
| **Margin** | Cross and isolated, live liquidation price, funding countdown |
| **X Layer native** | Deposit and withdraw on X Layer with USDT0, USDC, USDG or OKB (OKB counts as collateral) |
| **Swap and bridge** | Swap OKB to stablecoins on X Layer and bridge in from Arbitrum, Base, Ethereum, Optimism, Polygon and BNB Chain |
| **Practice mode** | $10,000 of play money that fills against the real order book |
| **Portfolio** | Account value chart, win rate, profit factor, drawdown, PnL calendar, deposit history |
| **Tools** | Price, change and funding alerts, liquidation and position-size calculators, PnL share cards |
| **Rewards** | Weekly leaderboard and referral program |
| **Languages** | English and 中文 |

## How it works

```
Your wallet (X Layer) ──deposit──▶ Orderly vault (X Layer) ──▶ Orderly order book ◀── LINTEL interface
        ▲                                                                                   │
        └────────────────────────────── withdraw (your signature) ◀─────────────────────────┘
```

1. **Connect** any browser wallet that supports X Layer.
2. **Create an account** with two signatures and no gas: one registers your Orderly account under LINTEL, one creates a trading key that stays in your browser.
3. **Deposit** USDT0, USDC, USDG or OKB from X Layer.
4. **Trade.** Orders are signed in your browser and sent to Orderly.
5. **Withdraw** back to your wallet at any time with a wallet signature.

## Security model

- **Non-custodial.** LINTEL never holds user funds or private keys.
- **Scoped trading keys.** The browser key can place and cancel orders only. It cannot withdraw and expires after 365 days.
- **Withdrawals need the wallet.** Every withdrawal is signed by the user's own wallet and goes only to that address.
- **No server secrets.** The server only proxies public market data. All signing happens in the browser.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) and React 19, written in TypeScript
- [viem](https://viem.sh) for wallets, contracts and EIP-712 signatures
- [@noble/curves](https://github.com/paulmillr/noble-curves) for ed25519 trading keys
- [Orderly Network](https://orderly.network) REST API for markets, accounts and orders
- [LI.FI](https://li.fi) for swaps and bridges
- Custom canvas chart with indicators and drawing tools, plus the TradingView widget
- Plain CSS with design tokens, no UI framework

## Project structure

```
web/
├── app/          routes, page layouts and styles (one stylesheet per area)
│   └── api/      small server routes for public market data
├── components/   landing page, trading terminal and app pages
│   ├── trade/    chart, order book, order form, positions, wallet, deposit
│   └── pages/    markets, swap, bridge, portfolio, rewards, referral, docs
├── lib/          data, i18n, practice engine, Orderly client, LI.FI client
└── public/       logos, video and images
```

## Running locally

Requires Node.js 20 or newer.

```bash
cd web
npm ci
npm run dev        # http://localhost:5500
```

Production build:

```bash
npm run build
npm start
```

No environment variables are required. Market data comes from Orderly's public API.

## Disclaimer

Perpetual futures are high risk. Leverage can wipe out your full margin. LINTEL is an
interface, not a financial advisor. Deposits and trading are not available in restricted
regions. Read the [risk disclosure](https://lintel.bond/docs#risk) before trading.

Built with Orderly infrastructure.

## License

Copyright © 2026 LINTEL. All rights reserved. See [LICENSE](LICENSE).
