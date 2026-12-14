export const usd = (n: number, dp = 2) => {
  const abs = Math.abs(n);
  const s = abs >= 1e9 ? `${(abs / 1e9).toFixed(2)}B` : abs >= 1e6 ? `${(abs / 1e6).toFixed(2)}M` : abs.toLocaleString("en-US", { minimumFractionDigits: abs < 1 && abs > 0 ? 4 : dp, maximumFractionDigits: abs < 1 && abs > 0 ? 4 : dp });
  return `${n < 0 ? "-" : ""}$${s}`;
};
export const signedUsd = (n: number) => (n > 0 ? "+" : "") + usd(n);
export const pct = (n: number, dp = 0) => `${(n * 100).toFixed(dp)}%`;
export const amt = (n: number) =>
  n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 3 }) : n.toLocaleString("en-US", { maximumSignificantDigits: 3 });
export const shortAddr = (a: string) => `${a.slice(0, 5)}…${a.slice(-5)}`;
export const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 5400) return `${Math.round(s / 60)}m ago`;
  if (s < 129600) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};
export const tone = (n: number) => (n > 0 ? "text-gain" : n < 0 ? "text-loss" : "text-muted");
