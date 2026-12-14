import "server-only";

const BASE = "https://pro-api.coingecko.com/api/v3";

export class CgError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type CacheEntry = { at: number; data: unknown };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 60_000;

/** Server-only CoinGecko Pro call. The key is read from env and only sent in the request header. */
export async function cg<T = unknown>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T;

  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CgError(500, "Server is missing COINGECKO_API_KEY");

  const res = await fetch(`${BASE}${path}`, {
    headers: { "x-cg-pro-api-key": key, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const msg =
      res.status === 429
        ? "CoinGecko API rate limit reached, try again in a minute"
        : res.status === 401 || res.status === 403
          ? "This CoinGecko endpoint needs an Analyst plan key"
          : res.status === 404
            ? "No data found for this wallet"
            : res.status === 400
              ? "CoinGecko could not read this request"
              : `CoinGecko API error ${res.status}`;
    throw new CgError(res.status, msg);
  }
  const data = (await res.json()) as T;
  cache.set(path, { at: Date.now(), data });
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  return data;
}

/** Endpoint paths used by the app (also listed in the README). */
export const endpoints = {
  pnl: (a: string, page = 1) =>
    `/onchain/wallets/${a}/pnl?networks=solana&sort=realized_pnl_usd_desc&per_page=100&page=${page}`,
  trades: (a: string, from?: string, to?: string, cursor?: string) =>
    `/onchain/networks/solana/wallets/${a}/trades?per_page=100` +
    (from && to ? `&from=${from}&to=${to}` : "") +
    (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""),
  balances: (a: string) =>
    `/onchain/wallets/${a}/balances?networks=solana&sort=value_usd_desc&per_page=50`,
};
