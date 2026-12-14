export type TokenRow = {
  address: string;
  symbol: string;
  name: string;
  realized: number;
  unrealized: number;
  total: number;
  boughtUsd: number;
  soldUsd: number;
  buys: number;
  sells: number;
  base: boolean; // SOL / stablecoin: counted in totals but not in win rate or best/worst
};

export type PnlSection = {
  realized: number;
  unrealized: number;
  total: number;
  realizedExBase: number;
  unrealizedExBase: number;
  tokensTotal: number;
  tokensLoaded: number;
  closedCount: number; // non-base tokens with at least one sell
  wins: number;
  winRate: number | null;
  best: TokenRow[];
  worst: TokenRow[];
  tokens: TokenRow[];
};

export type Swap = {
  time: string;
  tx: string;
  dex: string;
  kind: "buy" | "sell";
  fromSymbol: string;
  fromAmount: number;
  toSymbol: string;
  toAmount: number;
  usd: number;
};

export type TradesSection = {
  days: number;
  swaps: Swap[];
  count: number;
  volumeUsd: number;
  more: boolean;
};

export type Holding = {
  address: string;
  symbol: string;
  name: string;
  balance: number;
  price: number | null;
  value: number | null;
  change24h: number | null;
};

export type BalancesSection = {
  totalUsd: number;
  holdings: number;
  list: Holding[];
};

export type Section<T> = { ok: true; data: T } | { ok: false; error: string };

export type WalletReport = {
  address: string;
  fetchedAt: string;
  pnl: Section<PnlSection>;
  trades: Section<TradesSection>;
  balances: Section<BalancesSection>;
};
