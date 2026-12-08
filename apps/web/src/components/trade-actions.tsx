"use client";

import Link from "@/components/link";
import { useEffect, useState, type ReactNode } from "react";
import { Bitcoin, ExternalLink, Trophy } from "lucide-react";
import { trackEvent } from "@/lib/pick-store";
import { buildAffiliateGoHref } from "@/lib/affiliate-offers";
import { UsPartnerOffers, useVisitorAffiliateOffers } from "@/components/us-partner-offers";

type Region = "unknown" | "eligible" | "blocked";
const KEY = "sbgg.tradeRegion";
let pending: Promise<Region> | null = null;

function loadRegion(): Promise<Region> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { region: Region; at: number } | null;
    if (cached && Date.now() - cached.at < 30 * 60_000) return Promise.resolve(cached.region);
  } catch { /* storage unavailable */ }
  pending ??= fetch("/api/trading/region", { method: "POST", credentials: "same-origin" })
    .then((response) => (response.ok ? response.json() : null))
    .then((body: { polymarket?: boolean } | null): Region => {
      const region: Region = body?.polymarket ? "eligible" : "blocked";
      try { sessionStorage.setItem(KEY, JSON.stringify({ region, at: Date.now() })); } catch { /* ignore */ }
      return region;
    })
    .catch((): Region => "blocked");
  return pending;
}

/** Whether in-app prediction-market trading is offered where the visitor is (UI hint only). */
export function useTradeRegion(): Region {
  const [region, setRegion] = useState<Region>("unknown");
  useEffect(() => {
    let active = true;
    void loadRegion().then((value) => { if (active) setRegion(value); });
    return () => { active = false; };
  }, []);
  return region;
}

/** Trade + fund buttons where in-app trading is available; geo-matched US partner or free pick everywhere else. */
export function TradeActions({ gameId, live = false, hasMarket }: { gameId: string; live?: boolean; hasMarket: boolean }) {
  const region = useTradeRegion();
  const { offers } = useVisitorAffiliateOffers();
  if (region === "eligible" && hasMarket) {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/games/${gameId}#markets`} onClick={() => trackEvent("cta_trade", { gameId, live })} className="btn-primary inline-flex min-h-11 items-center justify-center gap-1 text-sm">{live ? "Trade live" : "Trade now"}<span className="hidden sm:inline"> with crypto</span></Link>
        <Link href={`/funds?from=${encodeURIComponent(`/games/${gameId}`)}`} onClick={() => trackEvent("cta_open_account", { gameId })} className="btn-secondary inline-flex min-h-11 items-center justify-center gap-1 text-sm"><Bitcoin className="h-4 w-4" />Open account</Link>
      </div>
    );
  }
  const topOffer = region === "blocked" ? offers[0] : undefined;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Link href={`/games/${gameId}#make-pick`} onClick={() => trackEvent("cta_free_pick", { gameId, region })} className="btn-primary inline-flex min-h-11 items-center justify-center text-sm">Pick free</Link>
      {topOffer ? (
        <a
          href={buildAffiliateGoHref(topOffer.slug, { placement: "game_card", gameId })}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={() => trackEvent("cta_affiliate", { offerSlug: topOffer.slug, partner: topOffer.partner.slug, placement: "game_card", gameId })}
          className="btn-secondary inline-flex min-h-11 items-center justify-center gap-1 truncate px-2 text-sm"
        >
          <span className="truncate">{topOffer.partner.name}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>
      ) : (
        <Link href="/auth/sign-up?next=%2Fpredict" onClick={() => trackEvent("cta_join", { gameId, region })} className="btn-secondary inline-flex min-h-11 items-center justify-center gap-1 text-sm"><Trophy className="h-4 w-4" />Win prizes</Link>
      )}
    </div>
  );
}

/** Page-level intro: crypto trading where allowed, US partner offers + free pick'em elsewhere. */
export function RegionStrip() {
  const region = useTradeRegion();
  const { offers } = useVisitorAffiliateOffers();
  if (region === "eligible") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold text-brand-text">Trade NFL games with crypto, right here</p>
          <p className="text-sm text-brand-muted">Sign in with email or Google, get a free wallet and fund it with USDC, USDT, ETH, SOL or BTC. Polymarket prices update live. 21+.</p>
        </div>
        <Link href="/funds" onClick={() => trackEvent("cta_open_account", { from: "strip" })} className="btn-primary inline-flex min-h-11 shrink-0 items-center justify-center px-4 text-sm">Open account in 1 minute</Link>
      </div>
    );
  }
  if (region === "blocked" && offers.length > 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="font-semibold text-brand-text">Play NFL picks &amp; odds with our US partners — or play free Pick&apos;em</p>
          <p className="text-sm text-brand-muted">Compare eligible US sportsbooks, pick&apos;em apps and prediction markets available in your state (21+ where applicable · Sponsored).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {offers.slice(0, 3).map((offer) => (
            <a
              key={offer.id}
              href={buildAffiliateGoHref(offer.slug, { placement: "region_strip" })}
              target="_blank"
              rel="sponsored noopener noreferrer"
              onClick={() => trackEvent("cta_affiliate", { offerSlug: offer.slug, partner: offer.partner.slug, placement: "region_strip" })}
              className="btn-primary inline-flex min-h-11 items-center gap-1.5 px-3.5 text-sm"
            >
              <span>{offer.partner.name}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ))}
          <Link href="/predict" onClick={() => trackEvent("cta_free_pick", { from: "strip", region })} className="btn-secondary inline-flex min-h-11 items-center px-3.5 text-sm">Free Pick&apos;em</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-brand-text">Pick every NFL game free, beat the crowd</p>
        <p className="text-sm text-brand-muted">One tap per game, no money needed. Climb the weekly leaderboard, earn coins and see how the community picks every matchup.</p>
      </div>
      <Link href="/auth/sign-up?next=%2Fpredict" onClick={() => trackEvent("cta_join", { from: "strip", region })} className="btn-primary inline-flex min-h-11 shrink-0 items-center justify-center px-4 text-sm">Join free & make picks</Link>
    </div>
  );
}

/** Region-aware partner showcase: renders multi-provider US affiliate cards only when Polymarket in-app trading is blocked. */
export function RegionPartnerOffers({ placement, gameId, heading, max }: { placement: string; gameId?: string; heading?: string; max?: number }) {
  const region = useTradeRegion();
  if (region !== "blocked") return null;
  return <UsPartnerOffers placement={placement} gameId={gameId} heading={heading} max={max} polymarketEligible={false} />;
}

/** "Trade" where in-app trading is offered, otherwise a neutral label for the market price link. */
export function MarketActionLabel() {
  return <>{useTradeRegion() === "eligible" ? "Trade" : "Odds"}</>;
}

/** Fixed mobile bar on team pages: trade the next game where allowed, otherwise pick it free. */
export function StickyGameBar({ gameId, live, hasMarket, label, market }: { gameId: string; live: boolean; hasMarket: boolean; label: ReactNode; market: ReactNode | null }) {
  const region = useTradeRegion();
  const trade = region === "eligible" && hasMarket;
  const href = trade ? `/games/${gameId}#markets` : live ? `/games/${gameId}` : "/predict";
  return (
    <div className="fixed inset-x-0 bottom-[60px] z-40 border-t border-brand-border bg-brand-surface/95 px-3 py-2 shadow-[0_-8px_20px_rgba(19,21,32,0.12)] backdrop-blur md:hidden">
      <Link href={href} onClick={() => trackEvent(trade ? "cta_trade" : "cta_free_pick", { gameId, from: "sticky" })} className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-semibold text-brand-text">{label}{market ? <span className="ml-2 text-brand-primary">{market}</span> : null}</span>
        <span className="btn-primary min-h-10 shrink-0 !px-3 text-sm">{trade ? (live ? "Trade live" : "Trade") : live ? "Live" : "Pick free"}</span>
      </Link>
    </div>
  );
}

/** Renders trading UI only where in-app trading is offered; everyone else gets the fallback (e.g. a free pick). */
export function RegionGate({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const region = useTradeRegion();
  if (region === "unknown") return null;
  return <>{region === "eligible" ? children : fallback}</>;
}
