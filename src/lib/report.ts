import "server-only";
import { cg, endpoints } from "./coingecko";
import type {
  BalancesSection, Holding, PnlSection, Section, Swap, TokenRow, TradesSection, WalletReport,
} from "./types";

const SOL = "So11111111111111111111111111111111111111112";
// SOL and the main stablecoins: counted in totals, left out of win rate and best / worst.
const BASE_MINTS = new Set([
  SOL,
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
]);
const KNOWN: Record<string, string> = {
  [SOL]: "SOL",
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: "USDC",
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "USDT",
};

export const isAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const num = (v: unknown): number => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function section<T>(fn: () => Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

async function buildPnl(addr: string, symbols: Map<string, string>): Promise<PnlSection> {
  const first = await cg<Json>(endpoints.pnl(addr, 1));
  const a = first.data.attributes as Json;
  const tokensTotal = num(a.total_tokens);
  let stats: Json[] = [...(a.token_stats ?? [])];
  const pages = Math.min(Math.ceil(tokensTotal / 100), 4); // up to 400 tokens
  if (pages > 1) {
    const rest = await Promise.allSettled(
      Array.from({ length: pages - 1 }, (_, i) => cg<Json>(endpoints.pnl(addr, i + 2))),
    );
    for (const r of rest) if (r.status === "fulfilled") stats = stats.concat(r.value.data.attributes.token_stats ?? []);
  }
  const tokens: TokenRow[] = stats.map((t) => {
    const realized = num(t.realized_pnl_usd);
    const unrealized = num(t.unrealized_pnl_usd);
    const symbol = String(t.symbol || short(t.address));
    symbols.set(t.address, symbol);
    return {
      address: t.address,
      symbol,
      name: String(t.name || symbol),
      realized,
      unrealized,
      total: realized + unrealized,
      boughtUsd: num(t.total_buy_usd),
      soldUsd: num(t.total_sell_usd),
      buys: num(t.total_buy_count),
      sells: num(t.total_sell_count),
      base: BASE_MINTS.has(t.address),
    };
  });
  const plain = tokens.filter((t) => !t.base);
  const closed = plain.filter((t) => t.sells > 0);
  const wins = closed.filter((t) => t.realized > 0).length;
  const ranked = [...plain].filter((t) => t.buys + t.sells > 0).sort((x, y) => y.total - x.total);
  return {
    realized: num(a.total_realized_pnl_usd),
    unrealized: num(a.total_unrealized_pnl_usd),
    total: num(a.total_realized_pnl_usd) + num(a.total_unrealized_pnl_usd),
    realizedExBase: plain.reduce((s, t) => s + t.realized, 0),
    unrealizedExBase: plain.reduce((s, t) => s + t.unrealized, 0),
    tokensTotal,
    tokensLoaded: tokens.length,
    closedCount: closed.length,
    wins,
    winRate: closed.length ? wins / closed.length : null,
    best: ranked.filter((t) => t.total > 0).slice(0, 3),
    worst: ranked.filter((t) => t.total < 0).reverse().slice(0, 3),
    tokens,
  };
}

const iso = (d: Date) => d.toISOString().slice(0, 16);

async function buildTrades(addr: string, days: number, symbols: Map<string, string>): Promise<TradesSection> {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const win = days > 7 ? [iso(from), iso(to)] : [undefined, undefined];
  let rows: Json[] = [];
  let cursor: string | undefined;
  let more = false;
  for (let i = 0; i < 3; i++) {
    const res = await cg<Json>(endpoints.trades(addr, win[0], win[1], cursor));
    rows = rows.concat(res.data ?? []);
    cursor = res.meta?.next_cursor ?? undefined;
    if (!cursor) break;
    if (i === 2) more = true;
  }
  const sym = (m: string) => KNOWN[m] ?? symbols.get(m) ?? short(m);
  const swaps: Swap[] = rows
    .map((d) => d.attributes as Json)
    .filter((t) => !t.is_anomalous)
    .map((t) => ({
      time: t.block_timestamp,
      tx: t.tx_hash,
      dex: String(t.pool_dex ?? ""),
      kind: t.kind === "sell" ? ("sell" as const) : ("buy" as const),
      fromSymbol: sym(t.from_token_address),
      fromAmount: num(t.from_token_amount),
      toSymbol: sym(t.to_token_address),
      toAmount: num(t.to_token_amount),
      usd: num(t.volume_in_usd),
    }));
  return {
    days,
    swaps: swaps.slice(0, 40),
    count: swaps.length,
    volumeUsd: swaps.reduce((s, x) => s + x.usd, 0),
    more,
  };
}

async function buildBalances(addr: string, symbols: Map<string, string>): Promise<BalancesSection> {
  const res = await cg<Json>(endpoints.balances(addr));
  const a = res.data.attributes as Json;
  const list: Holding[] = (a.balances ?? []).map((b: Json) => {
    const symbol = String(b.symbol || short(b.address));
    symbols.set(b.address, symbol);
    const balance = b.balance != null ? num(b.balance) : num(b.balance_raw) / 10 ** num(b.decimals);
    return {
      address: b.address,
      symbol,
      name: String(b.name || symbol),
      balance,
      price: b.price_usd != null ? num(b.price_usd) : null,
      value: b.value_usd != null ? num(b.value_usd) : null,
      change24h: b.h24_price_change_percentage != null ? num(b.h24_price_change_percentage) : null,
    };
  });
  return { totalUsd: num(a.total_value_usd), holdings: num(a.total_holdings), list };
}

/** Three independent sections: one failing call never breaks the others. */
export async function buildReport(addr: string, days: number): Promise<WalletReport> {
  const symbols = new Map<string, string>();
  const [pnl, balances] = await Promise.all([
    section(() => buildPnl(addr, symbols)),
    section(() => buildBalances(addr, symbols)),
  ]);
  // trades run after the other two have filled the symbol map
  const trades = await section(() => buildTrades(addr, days, symbols));
  return { address: addr, fetchedAt: new Date().toISOString(), pnl, trades, balances };
}
