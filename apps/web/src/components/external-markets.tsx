import { prisma } from "@sbgg/db";
import Link from "next/link";
import { cache } from "react";
import { MarketTradeLauncher } from "./market-trade-launcher";
import { managedMappingCurrent } from "@/lib/trading/policy";

const marketFlags = cache(() => prisma.featureFlag.findMany({ where: { key: { in: ["markets.read", "wallet.connect", "trading.polymarket.quotes", "trading.dflow.quotes"] } } }));

function safeDestination(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.hostname === "polymarket.com" || url.hostname.endsWith(".polymarket.com") || url.hostname === "dflow.net" || url.hostname.endsWith(".dflow.net")) return url.toString();
  } catch { /* invalid URL */ }
  return null;
}

export async function ExternalMarkets({ gameId }: { gameId: string }) {
  const flags = await marketFlags();
  const enabled = (key: string) => flags.some((flag) => flag.key === key && flag.enabled);
  if (!enabled("markets.read")) return null;
  const mappings = await prisma.externalMarketMapping.findMany({
    where: { gameId, status: "VERIFIED", verifiedAt: { not: null }, game: { status: { in: ["SCHEDULED", "LIVE"] }, league: { slug: "NFL" } } },
    include: { game: { select: { scheduledAt: true, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } } }, quotes: { where: { expiresAt: { gt: new Date() } }, orderBy: { observedAt: "desc" }, take: 1 } },
    orderBy: { provider: "asc" }, take: 12,
  });
  const fresh = mappings.filter((mapping) => mapping.quotes[0] && managedMappingCurrent(mapping.evidence, mapping.game));
  if (!fresh.length) return null;
  return <section aria-label="External prediction markets" className="space-y-3">
    <h2 className="font-display text-xl font-semibold">Prediction markets</h2>
    <div className="grid gap-3 sm:grid-cols-2">{fresh.map((mapping) => {
      const quote = mapping.quotes[0]!;
      const destination = safeDestination(mapping.url);
      return <div key={mapping.id} className="card">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">{mapping.provider === "DFLOW" ? "Kalshi markets on Solana via dFlow" : "Polymarket"}</p>
        <p className="mt-1 font-semibold">{mapping.label}</p>
        <p className="mt-2 text-sm">Indicative {mapping.provider === "POLYMARKET" ? "midpoint" : `${quote.outcome} ask`}: <strong>{(quote.price * 100).toLocaleString("en-US", { maximumFractionDigits: 3 })}¢</strong></p>
        <p className="mt-1 text-xs text-brand-muted">{quote.source} · updated {quote.observedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET</p>
        {destination ? <a href={destination} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand-primary hover:underline">View market ↗</a> : null}
        {mapping.provider === "POLYMARKET" || mapping.provider === "DFLOW" ? enabled("wallet.connect") && enabled(`trading.${mapping.provider.toLowerCase()}.quotes`) && process.env.NEXT_PUBLIC_REOWN_PROJECT_ID ? <MarketTradeLauncher mappingId={mapping.id} provider={mapping.provider} gameId={gameId} /> : null : null}
      </div>;
    })}</div>
    <p className="text-xs text-brand-muted">Prices are indicative, can change and are not offers to trade. Availability depends on your location and provider eligibility. <Link href="/responsible-gaming" className="underline">Responsible gaming</Link>.</p>
  </section>;
}
