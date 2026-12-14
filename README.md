# Wallet Report Card

Paste a public Solana wallet (or connect Phantom, read-only) and get a plain PnL statement: realized and unrealized PnL per token, win rate, best and worst trades, recent swaps and balances. Data by the [CoinGecko API](https://www.coingecko.com/en/api). Built for the CoinGecko x Superteam Long Tail hackathon, Trading & Financial Markets track.

Descriptive only. Not financial advice. No predictions.

## Run it locally

```bash
cp .env.example .env.local      # then put your CoinGecko Pro/Analyst key in COINGECKO_API_KEY
npm install
npm run dev                     # http://localhost:3070
```

Production check: `npm run build && npm run start`. The key is only read in server route handlers and sent as the `x-cg-pro-api-key` header. It never reaches the browser.

## How CoinGecko API is used

| Section | Endpoint |
|---|---|
| PnL per token, totals | `GET /onchain/wallets/{address}/pnl?networks=solana&sort=realized_pnl_usd_desc&per_page=100&page=N` (up to 4 pages) |
| Recent swaps | `GET /onchain/networks/solana/wallets/{address}/trades?per_page=100` (+ `from`/`to` for the 30-day window, `cursor` paging, up to 3 pages) |
| Balances | `GET /onchain/wallets/{address}/balances?networks=solana&sort=value_usd_desc` |

All three need an Analyst plan or above. The three sections load in parallel in one server route (`/api/wallet/[address]`); if one call fails, the other sections still render.

## How Solana is used

Onchain Solana wallet data (swaps, token PnL and balances through CoinGecko onchain data). Optional Phantom connect reads the public address only. It never asks for a signature or sends a transaction.

## How numbers are defined

- Total / realized / unrealized PnL: CoinGecko's wallet totals (they include SOL and stablecoins). The page also shows the totals without SOL and stablecoins.
- Win rate: share of tokens (other than SOL and main stablecoins) sold at least once that have positive realized PnL.
- Best / worst trades: tokens ranked by realized + unrealized PnL. CoinGecko reports PnL per token, not per swap.
- Swaps: the latest swaps in a 7 or 30 day window (the endpoint's window limit is 30 days).

## Screenshots

| Home | Report card |
|---|---|
| ![Home](docs/home.png) | ![Report card](docs/report-small-trader.png) |

| Report card, 30-day swaps | Mobile |
|---|---|
| ![30 days](docs/report-larger-trader-30d.png) | ![Mobile](docs/report-mobile.png) |
