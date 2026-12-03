import { isOfferAllowed, parseGeoRestrictions } from "@sbgg/affiliate";

export interface PublicAffiliateOffer {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  promoCode: string | null;
  category: string;
  minimumAge: number | null;
  partner: {
    name: string;
    slug: string;
    website: string | null;
  };
}

export interface AffiliateOfferRecord extends PublicAffiliateOffer {
  geoRestrictions: string | null;
}

/**
 * Filter active, contract-approved affiliate offers for a visitor's location.
 * Age checks are intentionally deferred to `/go/[slug]` -> `/offer-age-check/[slug]`
 * so eligible US adults can see available partners and confirm 21+ before outbound redirect.
 */
export function filterOffersForVisitor(
  offers: AffiliateOfferRecord[],
  visitor: { country?: string | null; region?: string | null },
): PublicAffiliateOffer[] {
  const country = visitor.country?.trim().toUpperCase() || null;
  const regionCode = visitor.region?.trim().toUpperCase() || null;
  const region = country && regionCode ? (regionCode.startsWith(`${country}-`) ? regionCode : `${country}-${regionCode}`) : null;

  return offers
    .filter((offer) => {
      const rule = parseGeoRestrictions(offer.geoRestrictions);
      if (!rule) return true;
      if (rule.invalid) return false;
      // Display-time geo check only; /go/[slug] enforces age attestation before redirect.
      const check = isOfferAllowed({ ...rule, minimumAge: undefined }, { country, region, age: null });
      return check.allowed;
    })
    .map((offer) => ({
      id: offer.id,
      slug: offer.slug,
      title: offer.title,
      description: offer.description,
      promoCode: offer.promoCode,
      category: offer.category,
      minimumAge: offer.minimumAge,
      partner: offer.partner,
    }));
}

/** Build the tracked `/go/[slug]` outbound path with placement and campaign attribution. */
export function buildAffiliateGoHref(slug: string, opts: { placement: string; gameId?: string; campaign?: string }): string {
  const params = new URLSearchParams();
  params.set("p", opts.placement.replace(/[^a-z0-9_-]/gi, "").slice(0, 80) || "site");
  params.set("utm_source", "superbowl.gg");
  params.set("utm_medium", "affiliate");
  if (opts.campaign || opts.gameId) {
    params.set("utm_campaign", (opts.campaign ?? `game_${opts.gameId}`).slice(0, 120));
  }
  return `/go/${encodeURIComponent(slug)}?${params.toString()}`;
}

export interface UsAffiliatePreset {
  id: string;
  partnerName: string;
  partnerSlug: string;
  partnerWebsite: string;
  signupUrl: string;
  networkNote: string;
  payoutNote: string;
  complianceNote: string;
  offerSlug: string;
  offerTitle: string;
  offerDescription: string;
  category: "SPORTSBOOK" | "PARTNER_DEAL" | "PROMO_CODE";
  minimumAge: number;
  clickIdParam: string;
  geoRestrictions: {
    allowedCountries: string[];
    blockedRegions?: string[];
  };
}

/**
 * Curated US NFL monetization presets for `/admin/affiliate`.
 * Contains compliance templates and official signup portals only — never placeholder affiliate URLs.
 */
export const US_AFFILIATE_PRESETS: UsAffiliatePreset[] = [
  {
    id: "underdog-nfl",
    partnerName: "Underdog Fantasy",
    partnerSlug: "underdog-fantasy",
    partnerWebsite: "https://underdogfantasy.com",
    signupUrl: "https://app.impact.com/",
    networkNote: "Impact.com (search: Underdog Fantasy) or underdogfantasy.com/affiliates",
    payoutNote: "CPA / up to ~30% RevShare (USD)",
    complianceNote: "Legal US DFS / Pick'em in 30+ states including CA, TX, FL.",
    offerSlug: "underdog-nfl",
    offerTitle: "Play NFL Pick'em on Underdog",
    offerDescription: "Pick Higher/Lower on NFL player stats for every game. Legal in 30+ US states including CA, TX & FL.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "subId1",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-CT", "US-DE", "US-HI", "US-ID", "US-IA", "US-LA", "US-MI", "US-MT", "US-NV", "US-OH"],
    },
  },
  {
    id: "prizepicks-nfl",
    partnerName: "PrizePicks",
    partnerSlug: "prizepicks",
    partnerWebsite: "https://www.prizepicks.com",
    signupUrl: "https://www.prizepicks.com/partners",
    networkNote: "Direct PrizePicks Partner / Creator Portal",
    payoutNote: "CPA per FTD + vanity promo code (USD)",
    complianceNote: "Legal US DFS / Pick'em in 30+ states including CA, TX, FL, GA.",
    offerSlug: "prizepicks-nfl",
    offerTitle: "NFL Player Picks on PrizePicks",
    offerDescription: "Build 2-to-6 player NFL pick'em lineups in seconds. Available across 30+ US states.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "subid",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-CT", "US-HI", "US-ID", "US-IA", "US-LA", "US-MD", "US-MI", "US-MT", "US-NV", "US-NJ", "US-NY", "US-OH", "US-WA"],
    },
  },
  {
    id: "prophetx-nfl",
    partnerName: "ProphetX",
    partnerSlug: "prophetx",
    partnerWebsite: "https://www.prophetx.co",
    signupUrl: "https://prophetx.trackdesk.com/",
    networkNote: "ProphetX Affiliates via Trackdesk",
    payoutNote: "CPA / Custom RevShare (USD)",
    complianceNote: "US peer-to-peer sports prediction exchange available in 35+ US states.",
    offerSlug: "prophetx-nfl",
    offerTitle: "Trade NFL Odds on ProphetX",
    offerDescription: "Peer-to-peer NFL sports prediction exchange with tighter lines than traditional sportsbooks.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "subid",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-ID", "US-MI", "US-NV", "US-WA"],
    },
  },
  {
    id: "kalshi-nfl",
    partnerName: "Kalshi",
    partnerSlug: "kalshi",
    partnerWebsite: "https://kalshi.com",
    signupUrl: "https://kalshi.com/builders",
    networkNote: "Kalshi Direct Partner / Referral / Builders",
    payoutNote: "Partner CPA / Volume deal (USD)",
    complianceNote: "CFTC-regulated US prediction market exchange (verify current state eligibility).",
    offerSlug: "kalshi-nfl",
    offerTitle: "Trade NFL Markets on Kalshi",
    offerDescription: "Federally regulated US prediction market for NFL game outcomes, playoffs and Super Bowl LXI.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "ref",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: [],
    },
  },
  {
    id: "draftkings-nfl",
    partnerName: "DraftKings",
    partnerSlug: "draftkings",
    partnerWebsite: "https://sportsbook.draftkings.com",
    signupUrl: "https://affiliates.draftkings.com/",
    networkNote: "DraftKings Affiliates (Direct / Income Access — requires website approval)",
    payoutNote: "CPA $150–$400+ or RevShare (USD)",
    complianceNote: "Licensed US sportsbook states only — verify your state allowlist before activating.",
    offerSlug: "draftkings-nfl",
    offerTitle: "Bet NFL Lines on DraftKings",
    offerDescription: "Official NFL moneylines, spreads, totals and same-game parlays in licensed US states.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "wpcid",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-AL", "US-AK", "US-CA", "US-GA", "US-HI", "US-ID", "US-MN", "US-MS", "US-NE", "US-NM", "US-ND", "US-OK", "US-SC", "US-SD", "US-TX", "US-UT", "US-WA", "US-WI"],
    },
  },
  {
    id: "fanduel-nfl",
    partnerName: "FanDuel",
    partnerSlug: "fanduel",
    partnerWebsite: "https://sportsbook.fanduel.com",
    signupUrl: "https://www.fanduel.com/affiliates",
    networkNote: "FanDuel Affiliates (Direct / Income Access)",
    payoutNote: "CPA $150–$350+ or RevShare (USD)",
    complianceNote: "Licensed US sportsbook states only — verify state list in your partner agreement.",
    offerSlug: "fanduel-nfl",
    offerTitle: "Bet NFL Odds on FanDuel",
    offerDescription: "Live NFL spreads, totals, player props and Super Bowl futures in licensed US states.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "btag",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-AL", "US-AK", "US-CA", "US-GA", "US-HI", "US-ID", "US-MN", "US-MS", "US-NE", "US-NM", "US-ND", "US-OK", "US-SC", "US-SD", "US-TX", "US-UT", "US-WA", "US-WI"],
    },
  },
  {
    id: "seatgeek-nfl",
    partnerName: "SeatGeek",
    partnerSlug: "seatgeek",
    partnerWebsite: "https://seatgeek.com",
    signupUrl: "https://app.impact.com/",
    networkNote: "Impact.com (search: SeatGeek — Official NFL Ticket Partner)",
    payoutNote: "Percentage commission per ticket order (USD)",
    complianceNote: "All 50 US states, no gambling restrictions (compatible with display ads).",
    offerSlug: "seatgeek-nfl",
    offerTitle: "Find Verified NFL & Super Bowl Tickets",
    offerDescription: "Compare verified NFL regular-season, playoff and Super Bowl LXI tickets on SeatGeek.",
    category: "PARTNER_DEAL",
    minimumAge: 18,
    clickIdParam: "subId1",
    geoRestrictions: {
      allowedCountries: ["US"],
    },
  },
  {
    id: "bovada-crypto-nfl",
    partnerName: "Bovada (Crypto Payout)",
    partnerSlug: "bovada",
    partnerWebsite: "https://www.bovada.lv",
    signupUrl: "https://www.revenuenetwork.com/",
    networkNote: "Revenue Network (Bovada Affiliates) — Offshore; BTC/USDT/ETH affiliate payouts",
    payoutNote: "25%–45% RevShare in BTC / USDT / ETH",
    complianceNote: "WARNING: Offshore / not US state-licensed. Blocks DE, MD, NJ, NV, NY and others; may conflict with Mediavine/Raptive ad policies.",
    offerSlug: "bovada-nfl",
    offerTitle: "NFL Lines & Crypto Betting on Bovada",
    offerDescription: "NFL moneylines, spreads, props and Super Bowl futures with BTC/USDT deposits & payouts.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "subid",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-CO", "US-CT", "US-DE", "US-DC", "US-KS", "US-LA", "US-MD", "US-MA", "US-MI", "US-NJ", "US-NV", "US-NY", "US-OH", "US-PA", "US-TN", "US-WV"],
    },
  },
  {
    id: "betonline-crypto-nfl",
    partnerName: "BetOnline (Crypto Payout)",
    partnerSlug: "betonline",
    partnerWebsite: "https://www.betonline.ag",
    signupUrl: "https://commission.bz/",
    networkNote: "Commission.bz (BetOnline / SportsBetting.ag) — Offshore; BTC/USDT payouts",
    payoutNote: "25%–35% RevShare or CPA in BTC / USDT",
    complianceNote: "WARNING: Offshore / not US state-licensed. Check current state exclusions and display-ad network terms before enabling.",
    offerSlug: "betonline-nfl",
    offerTitle: "Early NFL Odds on BetOnline",
    offerDescription: "High-limit NFL spreads, totals, player props and Super Bowl LXI odds with crypto funding.",
    category: "SPORTSBOOK",
    minimumAge: 21,
    clickIdParam: "subid",
    geoRestrictions: {
      allowedCountries: ["US"],
      blockedRegions: ["US-NJ"],
    },
  },
];
