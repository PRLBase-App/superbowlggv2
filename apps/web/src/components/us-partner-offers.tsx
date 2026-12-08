"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, ShieldCheck } from "lucide-react";
import { buildAffiliateGoHref, type PublicAffiliateOffer } from "@/lib/affiliate-offers";
import { usePlus } from "@/components/plus-context";
import { trackEvent } from "@/lib/pick-store";

interface AffiliatePayload {
  country: string | null;
  region: string | null;
  offers: PublicAffiliateOffer[];
}

const STORAGE_KEY = "sbgg.affiliateOffers.v1";
const CACHE_TTL_MS = 10 * 60_000;
let inflight: Promise<AffiliatePayload> | null = null;

function fetchVisitorOffers(): Promise<AffiliatePayload> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { data: AffiliatePayload; at: number } | null;
    if (cached && Date.now() - cached.at < CACHE_TTL_MS && Array.isArray(cached.data?.offers)) {
      return Promise.resolve(cached.data);
    }
  } catch {
    /* sessionStorage unavailable */
  }
  inflight ??= fetch("/api/affiliate/offers", { credentials: "same-origin" })
    .then((res) => (res.ok ? (res.json() as Promise<AffiliatePayload>) : { country: null, region: null, offers: [] }))
    .then((data) => {
      const normalized: AffiliatePayload = {
        country: data?.country ?? null,
        region: data?.region ?? null,
        offers: Array.isArray(data?.offers) ? data.offers : [],
      };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ data: normalized, at: Date.now() }));
      } catch {
        /* ignore storage errors */
      }
      return normalized;
    })
    .catch((): AffiliatePayload => ({ country: null, region: null, offers: [] }));
  return inflight;
}

export function useVisitorAffiliateOffers(): AffiliatePayload & { loaded: boolean } {
  const [state, setState] = useState<AffiliatePayload & { loaded: boolean }>({
    country: null,
    region: null,
    offers: [],
    loaded: false,
  });

  useEffect(() => {
    let active = true;
    void fetchVisitorOffers().then((data) => {
      if (active) setState({ ...data, loaded: true });
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

function PromoPill({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copyCode()}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed border-brand-primary/50 bg-brand-primary/5 px-2.5 py-1 text-xs font-bold text-brand-primary hover:bg-brand-primary/10"
      aria-label={`Copy promo code ${code}`}
    >
      <span>Code: {code}</span>
      {copied ? <Check className="h-3.5 w-3.5 text-brand-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

/**
 * Multi-provider partner comparison grid for visitors in regions (e.g. USA) where
 * in-app Polymarket trading is unavailable. Renders nothing until at least one
 * approved, geo-eligible offer is active in `/admin/affiliate`.
 */
export function UsPartnerOffers({
  placement,
  gameId,
  heading = "Play NFL picks & odds with available partners",
  max = 4,
  hideWhenPolymarketEligible = true,
  polymarketEligible = false,
}: {
  placement: string;
  gameId?: string;
  heading?: string;
  max?: number;
  hideWhenPolymarketEligible?: boolean;
  polymarketEligible?: boolean;
}) {
  const { loaded, country, offers } = useVisitorAffiliateOffers();
  const plus = usePlus();
  if (plus || !loaded || (hideWhenPolymarketEligible && polymarketEligible)) return null;
  const visible = offers.slice(0, max);
  if (!visible.length) return null;

  return (
    <section aria-label={heading} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-brand-text">{heading}</h2>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
          {country ? `Available in ${country}` : "Partner offers"} · Sponsored
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((offer) => {
          const href = buildAffiliateGoHref(offer.slug, { placement, gameId });
          return (
            <article key={offer.id} className="card flex flex-col justify-between gap-3 !p-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-brand-primary">
                    {offer.partner.name}
                  </span>
                  {offer.minimumAge ? (
                    <span className="rounded-full bg-brand-surface2 px-2 py-0.5 text-[11px] font-semibold text-brand-muted ring-1 ring-brand-border">
                      {offer.minimumAge}+
                    </span>
                  ) : null}
                </div>
                <h3 className="font-semibold text-brand-text">{offer.title}</h3>
                {offer.description ? (
                  <p className="text-sm leading-5 text-brand-muted">{offer.description}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {offer.promoCode ? <PromoPill code={offer.promoCode} /> : <span />}
                <a
                  href={href}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  onClick={() => trackEvent("cta_affiliate", { offerSlug: offer.slug, partner: offer.partner.slug, placement, ...(gameId ? { gameId } : {}) })}
                  className="btn-primary inline-flex min-h-11 items-center gap-1.5 text-sm"
                >
                  <span>Visit {offer.partner.name}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-xs text-brand-muted">
        Sponsored partner links. Superbowl.gg may earn a commission if you sign up or trade via these links at no extra cost to you. Eligibility depends on your verified state and age.{" "}
        <Link href="/affiliate-disclosure" className="underline">Affiliate disclosure</Link> ·{" "}
        <Link href="/responsible-gaming" className="underline">Responsible gaming</Link>.
      </p>
    </section>
  );
}
