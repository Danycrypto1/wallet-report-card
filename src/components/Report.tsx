"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BalancesSection, PnlSection, Section, TokenRow, TradesSection, WalletReport } from "@/lib/types";
import { ago, amt, pct, shortAddr, signedUsd, tone, usd } from "@/lib/format";

const EXAMPLES = [
  { label: "Active small trader", address: "CFywsnfsksCtoqPhTCAexCmqGaGiGVtmZuMvSiGLDaJs" },
  { label: "Larger trader", address: "Ac6P4EkqrFrbnHJRxe2mVCQCnbP2qoQBdtkC1Yggu2GF" },
];
const ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type Phantom = { isPhantom?: boolean; connect: () => Promise<{ publicKey: { toString(): string } }> };
declare global {
  interface Window { phantom?: { solana?: Phantom }; solana?: Phantom }
}

export default function Report() {
  const [input, setInput] = useState("");
  const [days, setDays] = useState<7 | 30>(7);
  const [report, setReport] = useState<WalletReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const reqId = useRef(0);

  const run = useCallback(async (addr: string, d: 7 | 30) => {
    const id = ++reqId.current;
    setLoading(true); setFatal(null); setNote(null);
    try {
      const res = await fetch(`/api/wallet/${addr}?days=${d}`);
      const json = await res.json();
      if (id !== reqId.current) return;
      if (!res.ok) { setReport(null); setFatal(json.error ?? "Could not load this wallet."); }
      else setReport(json as WalletReport);
    } catch {
      if (id === reqId.current) { setReport(null); setFatal("Network problem. Check your connection and try again."); }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  const submit = useCallback((addr: string, d: 7 | 30 = days) => {
    const a = addr.trim();
    if (!ADDR_RE.test(a)) { setReport(null); setFatal("That does not look like a Solana wallet address. It should be 32 to 44 letters and numbers."); return; }
    setInput(a);
    const u = new URL(window.location.href); u.searchParams.set("w", a);
    window.history.replaceState(null, "", u);
    run(a, d);
  }, [days, run]);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const w = p.get("w");
    const d = p.get("days") === "30" ? 30 : 7;
    queueMicrotask(() => {
      if (d === 30) setDays(30);
      if (w) { setInput(w); if (ADDR_RE.test(w)) run(w, d); else setFatal("That does not look like a Solana wallet address."); }
    });
  }, [run]);

  const connect = async () => {
    const p = window.phantom?.solana ?? window.solana;
    if (!p?.isPhantom) { setNote("Phantom was not found in this browser. You can paste any wallet address instead."); return; }
    try {
      const r = await p.connect(); // read-only: only the public address is shared, nothing is signed
      submit(r.publicKey.toString());
    } catch { setNote("Phantom connection was cancelled. Nothing was shared."); }
  };

  const changeDays = (d: 7 | 30) => { setDays(d); if (report) run(report.address, d); };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-ink font-serif text-lg text-paper">W</div>
          <div>
            <div className="font-serif text-lg leading-none">Wallet Report Card</div>
            <div className="mt-1 text-xs text-muted">Solana · plain PnL statement</div>
          </div>
        </div>
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="rounded-full border border-line bg-card px-3 py-1 text-xs text-muted hover:text-ink">Data by CoinGecko API</a>
      </header>

      <section className="rounded-2xl border border-line bg-card p-5 sm:p-7">
        <h1 className="font-serif text-3xl leading-tight sm:text-4xl">How did this wallet really trade?</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Paste any public Solana wallet. You get realized and unrealized PnL per token, win rate, best and worst trades, recent swaps and balances. Numbers come from CoinGecko onchain data.</p>
        <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submit(input); }}>
          <input
            value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off"
            placeholder="Paste a Solana wallet address"
            aria-label="Solana wallet address"
            className="num min-w-0 flex-1 rounded-lg border border-line bg-paper px-4 py-3 text-sm outline-none focus:border-ink"
          />
          <button type="submit" disabled={loading} className="rounded-lg bg-ink px-5 py-3 text-sm font-medium text-paper disabled:opacity-60">{loading ? "Loading…" : "Get report"}</button>
          <button type="button" onClick={connect} className="rounded-lg border border-ink px-5 py-3 text-sm font-medium hover:bg-paper">Connect Phantom</button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Try:</span>
          {EXAMPLES.map((e) => (
            <button key={e.address} onClick={() => submit(e.address)} className="rounded-full border border-line px-3 py-1 hover:border-ink hover:text-ink">{e.label} <span className="num">{shortAddr(e.address)}</span></button>
          ))}
          <span className="ml-auto">Phantom connect is read-only. We only see your public address and never ask you to sign.</span>
        </div>
        {note && <p className="mt-3 rounded-md bg-lossbg px-3 py-2 text-sm text-loss" role="status">{note}</p>}
      </section>

      {fatal && <div className="mt-6 rounded-xl border border-loss/30 bg-lossbg px-5 py-4 text-sm text-loss" role="alert">{fatal}</div>}
      {loading && !report && <Skeleton />}
      {report && <Card report={report} days={days} onDays={changeDays} onRetry={() => run(report.address, days)} loading={loading} />}
      {!report && !loading && !fatal && <Empty />}

      <footer className="mt-12 border-t border-line pt-5 text-xs leading-relaxed text-muted">
        <p><b className="text-ink">Not financial advice.</b> This page describes past trades from public data. It does not predict prices or tell anyone what to buy or sell. PnL is estimated by CoinGecko from onchain swaps and can differ from other tools, especially for transfers, airdrops and tokens without a price.</p>
        <p className="mt-2">Market data by <a className="underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a> · Built for the CoinGecko × Superteam Long Tail hackathon.</p>
      </footer>
    </div>
  );
}

function Empty() {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      {[
        ["1", "Paste a wallet", "Any public Solana address works. Or connect Phantom, read-only."],
        ["2", "We read its swaps", "PnL, trades and balances load in parallel from CoinGecko onchain data."],
        ["3", "Get a plain statement", "Totals, win rate, best and worst trades, and recent swaps."],
      ].map(([n, t, d]) => (
        <div key={n} className="rounded-xl border border-line bg-card p-4">
          <div className="num text-xs text-muted">STEP {n}</div>
          <div className="mt-1 font-serif text-lg">{t}</div>
          <p className="mt-1 text-sm text-muted">{d}</p>
        </div>
      ))}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mt-6 space-y-4" aria-busy="true" aria-label="Loading report">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-28" />)}</div>
      <div className="skel h-48" /><div className="skel h-64" />
    </div>
  );
}

function SectionError({ title, error, onRetry }: { title: string; error: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <h3 className="font-serif text-lg">{title}</h3>
      <p className="mt-2 text-sm text-loss">{error}</p>
      <p className="mt-1 text-xs text-muted">The other sections still work.</p>
      <button onClick={onRetry} className="mt-3 rounded-md border border-ink px-3 py-1.5 text-xs">Try again</button>
    </div>
  );
}

function Card({ report, days, onDays, onRetry, loading }: { report: WalletReport; days: 7 | 30; onDays: (d: 7 | 30) => void; onRetry: () => void; loading: boolean }) {
  const { pnl, trades, balances } = report;
  return (
    <div className={"mt-6 space-y-6 " + (loading ? "opacity-60" : "")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted">Wallet statement</div>
          <a href={`https://solscan.io/account/${report.address}`} target="_blank" rel="noreferrer" className="num break-all text-sm underline decoration-line underline-offset-4">{report.address}</a>
        </div>
        <div className="num text-xs text-muted">Updated {ago(report.fetchedAt)}</div>
      </div>

      {pnl.ok ? <Tiles pnl={pnl.data} bal={balances} /> : <SectionError title="PnL summary" error={pnl.error} onRetry={onRetry} />}
      {pnl.ok && <BestWorst pnl={pnl.data} />}
      {pnl.ok && <TokenTable pnl={pnl.data} />}
      <Swaps trades={trades} days={days} onDays={onDays} onRetry={onRetry} />
      <Balances balances={balances} onRetry={onRetry} />
    </div>
  );
}

function Stat({ label, value, sub, cls = "" }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted">{label}</div>
      <div className={"num mt-2 text-2xl font-semibold " + cls}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

function Tiles({ pnl, bal }: { pnl: PnlSection; bal: Section<BalancesSection> }) {
  const losses = pnl.closedCount - pnl.wins;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total PnL" value={signedUsd(pnl.total)} cls={tone(pnl.total)} sub="Realized + unrealized" />
        <Stat label="Realized" value={signedUsd(pnl.realized)} cls={tone(pnl.realized)} sub="From closed sells" />
        <Stat label="Unrealized" value={signedUsd(pnl.unrealized)} cls={tone(pnl.unrealized)} sub="On what is still held" />
        <div className="rounded-xl border border-line bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted">Win rate</div>
          <div className="num mt-2 text-2xl font-semibold">{pnl.winRate == null ? "n/a" : pct(pnl.winRate)}</div>
          {pnl.winRate != null ? (
            <>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-lossbg"><div className="bg-gain" style={{ width: pct(pnl.winRate) }} /></div>
              <div className="mt-1 text-xs text-muted">{pnl.wins} won · {losses} not · of {pnl.closedCount} sold tokens</div>
            </>
          ) : <div className="mt-1 text-xs text-muted">No sold tokens yet</div>}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-muted">
        Totals are from CoinGecko and include SOL and stablecoins. Without those: realized <span className={"num " + tone(pnl.realizedExBase)}>{signedUsd(pnl.realizedExBase)}</span>, unrealized <span className={"num " + tone(pnl.unrealizedExBase)}>{signedUsd(pnl.unrealizedExBase)}</span>.
        Win rate counts tokens other than SOL and stablecoins that were sold at least once, and a win means positive realized PnL.
        {bal.ok && <> Wallet value now: <span className="num text-ink">{usd(bal.data.totalUsd)}</span>.</>}
        {bal.ok && Math.abs(pnl.unrealized) > bal.data.totalUsd && <> Unrealized compares what the wallet still holds with what it paid. Tokens that crashed, or were moved out without a sale, can make it look large next to today&apos;s wallet value.</>}
        {pnl.tokensTotal > pnl.tokensLoaded && <> Showing {pnl.tokensLoaded} of {pnl.tokensTotal} tokens.</>}
      </p>
    </div>
  );
}

function Bars({ title, sub, rows, max }: { title: string; sub: string; rows: TokenRow[]; max: number }) {
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <h3 className="font-serif text-lg">{title}</h3>
      <p className="text-xs text-muted">{sub}</p>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted">Nothing to show here.</p> : (
        <ul className="mt-4 space-y-3">
          {rows.map((t) => (
            <li key={t.address}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{t.symbol}</span>
                <span className={"num " + tone(t.total)}>{signedUsd(t.total)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-paper"><div className={"h-2 rounded-full " + (t.total >= 0 ? "bg-gain" : "bg-loss")} style={{ width: `${Math.max(4, (Math.abs(t.total) / max) * 100)}%` }} /></div>
              <div className="num mt-1 text-xs text-muted">bought {usd(t.boughtUsd)} · sold {usd(t.soldUsd)} · {t.buys} buys / {t.sells} sells</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BestWorst({ pnl }: { pnl: PnlSection }) {
  const max = Math.max(1, ...pnl.best.map((t) => Math.abs(t.total)), ...pnl.worst.map((t) => Math.abs(t.total)));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Bars title="Best trades" sub="Top tokens by total PnL (realized + unrealized)" rows={pnl.best} max={max} />
      <Bars title="Worst trades" sub="Bottom tokens by total PnL (realized + unrealized)" rows={pnl.worst} max={max} />
    </div>
  );
}

type SortKey = "total" | "realized" | "unrealized" | "boughtUsd";
function TokenTable({ pnl }: { pnl: PnlSection }) {
  const [key, setKey] = useState<SortKey>("total");
  const [all, setAll] = useState(false);
  const [hideBase, setHideBase] = useState(true);
  const rows = useMemo(() => pnl.tokens.filter((t) => (hideBase ? !t.base : true)).sort((a, b) => (key === "boughtUsd" ? b[key] - a[key] : Math.abs(b[key]) - Math.abs(a[key]))), [pnl.tokens, key, hideBase]);
  const shown = all ? rows : rows.slice(0, 12);
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg">PnL by token</h3>
          <p className="text-xs text-muted">{rows.length} tokens · sorted by size of {key === "boughtUsd" ? "amount bought" : key}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hideBase} onChange={(e) => setHideBase(e.target.checked)} /> Hide SOL and stablecoins</label>
          <select value={key} onChange={(e) => setKey(e.target.value as SortKey)} className="rounded-md border border-line bg-paper px-2 py-1" aria-label="Sort tokens">
            <option value="total">Total PnL</option><option value="realized">Realized</option><option value="unrealized">Unrealized</option><option value="boughtUsd">Bought</option>
          </select>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th className="py-2 font-normal">Token</th><th className="py-2 text-right font-normal">Bought</th><th className="py-2 text-right font-normal">Sold</th><th className="py-2 text-right font-normal">Realized</th><th className="py-2 text-right font-normal">Unrealized</th><th className="py-2 text-right font-normal">Total</th>
          </tr></thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.address} className="border-b border-line/60 last:border-0">
                <td className="py-2 pr-2"><span className="font-medium">{t.symbol}</span> <span className="num text-xs text-muted">{t.buys}b/{t.sells}s</span></td>
                <td className="num py-2 text-right">{usd(t.boughtUsd)}</td>
                <td className="num py-2 text-right">{usd(t.soldUsd)}</td>
                <td className={"num py-2 text-right " + tone(t.realized)}>{signedUsd(t.realized)}</td>
                <td className={"num py-2 text-right " + tone(t.unrealized)}>{t.unrealized ? signedUsd(t.unrealized) : "–"}</td>
                <td className={"num py-2 text-right font-medium " + tone(t.total)}>{signedUsd(t.total)}</td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-muted">No token activity to show.</td></tr>}
          </tbody>
        </table>
      </div>
      {rows.length > 12 && <button onClick={() => setAll(!all)} className="mt-3 text-xs underline underline-offset-4">{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </div>
  );
}

function Swaps({ trades, days, onDays, onRetry }: { trades: Section<TradesSection>; days: 7 | 30; onDays: (d: 7 | 30) => void; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg">Recent swaps</h3>
          <p className="text-xs text-muted">{trades.ok ? `${trades.data.more ? `Latest ${trades.data.count} swaps (more exist in the last ${days} days)` : `${trades.data.count} swaps in the last ${days} days`} · ${usd(trades.data.volumeUsd)} traded` : "Swaps from the last 7 or 30 days"}</p>
        </div>
        <div className="inline-flex overflow-hidden rounded-md border border-ink text-xs" role="group" aria-label="Swap window">
          {[7, 30].map((d) => <button key={d} onClick={() => onDays(d as 7 | 30)} className={"px-3 py-1.5 " + (days === d ? "bg-ink text-paper" : "")}>{d} days</button>)}
        </div>
      </div>
      {!trades.ok ? <div className="mt-4"><p className="text-sm text-loss">{trades.error}</p><p className="mt-1 text-xs text-muted">The other sections still work.</p><button onClick={onRetry} className="mt-3 rounded-md border border-ink px-3 py-1.5 text-xs">Try again</button></div>
        : trades.data.swaps.length === 0 ? <p className="mt-6 text-center text-sm text-muted">No swaps in this window. Try 30 days.</p>
        : (
          <ul className="mt-4 divide-y divide-line/60">
            {trades.data.swaps.map((s, i) => (
              <li key={s.tx + i} className="flex items-center gap-3 py-2.5 text-sm">
                <span className={"num w-12 shrink-0 rounded px-1.5 py-0.5 text-center text-xs " + (s.kind === "buy" ? "bg-gainbg text-gain" : "bg-lossbg text-loss")}>{s.kind.toUpperCase()}</span>
                <span className="min-w-0 flex-1 truncate"><span className="num">{amt(s.fromAmount)}</span> {s.fromSymbol} <span className="text-muted">→</span> <span className="num">{amt(s.toAmount)}</span> {s.toSymbol}</span>
                <span className="num hidden text-xs text-muted sm:inline">{s.dex}</span>
                <span className="num w-20 shrink-0 text-right">{usd(s.usd)}</span>
                <a href={`https://solscan.io/tx/${s.tx}`} target="_blank" rel="noreferrer" className="num w-16 shrink-0 text-right text-xs text-muted underline decoration-line underline-offset-4">{ago(s.time)}</a>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function Balances({ balances, onRetry }: { balances: Section<BalancesSection>; onRetry: () => void }) {
  if (!balances.ok) return <SectionError title="Balances" error={balances.error} onRetry={onRetry} />;
  const b = balances.data;
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <div className="flex items-baseline justify-between">
        <div><h3 className="font-serif text-lg">Balances</h3><p className="text-xs text-muted">{b.holdings} holdings · top {Math.min(b.list.length, 10)} by value</p></div>
        <div className="num text-lg font-semibold">{usd(b.totalUsd)}</div>
      </div>
      {b.list.length === 0 ? <p className="mt-4 text-sm text-muted">This wallet holds no priced tokens.</p> : (
        <ul className="mt-3 divide-y divide-line/60">
          {b.list.slice(0, 10).map((h) => (
            <li key={h.address} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate"><span className="font-medium">{h.symbol}</span> <span className="num text-xs text-muted">{amt(h.balance)}</span></span>
              {h.change24h != null && <span className={"num text-xs " + tone(h.change24h)}>{h.change24h > 0 ? "+" : ""}{h.change24h.toFixed(1)}% 24h</span>}
              <span className="num w-24 text-right">{h.value != null ? usd(h.value) : "no price"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
