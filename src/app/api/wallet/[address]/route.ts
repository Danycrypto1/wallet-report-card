import { NextResponse } from "next/server";
import { buildReport, isAddress } from "@/lib/report";

export const dynamic = "force-dynamic";

const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    return false;
  }
  h.n += 1;
  return h.n > 20;
}

export async function GET(req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!isAddress(address)) {
    return NextResponse.json({ error: "That does not look like a Solana wallet address." }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) {
    return NextResponse.json({ error: "Too many requests, wait a minute and try again." }, { status: 429 });
  }
  const d = Number(new URL(req.url).searchParams.get("days"));
  const days = d === 30 ? 30 : 7;
  const report = await buildReport(address, days);
  return NextResponse.json(report, { headers: { "cache-control": "no-store" } });
}
