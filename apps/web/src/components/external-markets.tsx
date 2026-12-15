import { env } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import Link from "@/components/link";
import { cache } from "react";
import { MarketTradeLauncher } from "./market-trade-launcher";
import { RegionGate } from "./trade-actions";
import { managedMappingCurrent } from "@/lib/trading/policy";
import { TrackedOutbound } from "./tracked-outbound";
import { getI18n } from "@/i18n/server";

const marketFlags = cache(() => prisma.featureFlag.findMany({ where: { key: { in: ["markets.read", "wallet.connect", "trading.polymarket.quotes", "trading.dflow.quotes"] } } }));

function safeDestination(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.hostname === "polymarket.com" || url.hostname.endsWith(".polymarket.com") || url.hostname === "dflow.net" || url.hostname.endsWith(".dflow.net")) {
      // Attribution so partner traffic shows up in the provider's referral reporting and our GA4.
      url.searchParams.set("utm_source", "superbowl.gg");
      url.searchParams.set("utm_medium", "referral");
      url.searchParams.set("utm_campaign", "nfl_markets");
      return url.toString();
    }
  } catch { /* invalid URL */ }
  return null;
}

export async function ExternalMarkets({ gameId }: { gameId: string }) {
  const [flags, { t, number, date }] = await Promise.all([marketFlags(), getI18n()]);
  const enabled = (key: string) => flags.some((flag) => flag.key === key && flag.enabled);
  if (!enabled("markets.read")) return null;
  const mappings = await prisma.externalMarketMapping.findMany({
    where: { gameId, status: "VERIFIED", verifiedAt: { not: null }, game: { status: { in: ["SCHEDULED", "LIVE"] }, league: { slug: "NFL" } } },
    include: { game: { select: { scheduledAt: true, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } } }, quotes: { where: { expiresAt: { gt: new Date() } }, orderBy: { observedAt: "desc" }, take: 1 } },
    orderBy: { provider: "asc" }, take: 12,
  });
  const fresh = mappings.filter((mapping) => mapping.quotes[0] && managedMappingCurrent(mapping.evidence, mapping.game));
  if (!fresh.length) return null;
  const configuration = env();
  const googleEnabled = Boolean(configuration.AUTH_GOOGLE_ID && configuration.AUTH_GOOGLE_SECRET);
  return <section aria-label={t("mk.aria")} className="space-y-3">
    <h2 className="font-display text-xl font-semibold">{t("mk.title")}</h2>
    <div className="grid gap-3 sm:grid-cols-2">{fresh.map((mapping) => {
      const quote = mapping.quotes[0]!;
      const destination = safeDestination(mapping.url);
      return <div key={mapping.id} className="card">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">{mapping.provider === "DFLOW" ? t("mk.kalshi") : "Polymarket"}</p>
        <p className="mt-1 font-semibold">{mapping.label}</p>
        <p className="mt-2 text-sm">{mapping.provider === "POLYMARKET" ? t("mk.midpoint", { price: `${number(quote.price * 100, { maximumFractionDigits: 3 })}¢` }) : t("mk.ask", { outcome: quote.outcome, price: `${number(quote.price * 100, { maximumFractionDigits: 3 })}¢` })}</p>
        <p className="mt-1 text-xs text-brand-muted">{t("mk.updated", { source: quote.source, time: date(quote.observedAt, { hour: "numeric", minute: "2-digit" }) })}</p>
        <RegionGate fallback={<Link href={`/games/${gameId}#make-pick`} className="btn-secondary mt-3 inline-flex min-h-11 items-center">{t("mk.pickFree")}</Link>}>
          {mapping.provider === "POLYMARKET" || mapping.provider === "DFLOW" ? enabled("wallet.connect") && enabled(`trading.${mapping.provider.toLowerCase()}.quotes`) && process.env.NEXT_PUBLIC_REOWN_PROJECT_ID
            ? <MarketTradeLauncher mappingId={mapping.id} provider={mapping.provider} gameId={gameId} googleEnabled={googleEnabled} label={t("mk.buy", { label: mapping.label.split("·").at(-1)?.trim() ?? mapping.label, cents: Math.round(quote.price * 100) })} />
            : null : null}
          {destination ? <TrackedOutbound href={destination} provider={mapping.provider} gameId={gameId} className="mt-3 block text-xs font-semibold text-brand-muted hover:underline">{t("mk.orTrade", { provider: mapping.provider === "DFLOW" ? "dFlow" : "Polymarket" })}</TrackedOutbound> : null}
        </RegionGate>
      </div>;
    })}</div>
    <p className="text-xs text-brand-muted">{t("mk.disclaimer")} {t("mk.notAvailable")} <Link href="/predict" className="underline">{t("mk.freePick")}</Link>. <Link href="/responsible-gaming" className="underline">{t("sb.link.responsible")}</Link>.</p>
  </section>;
}
