"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, PlusCircle } from "lucide-react";
import { US_AFFILIATE_PRESETS, type UsAffiliatePreset } from "@/lib/affiliate-offers";

export function AdminAffiliateManager({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const router = useRouter();
  const partnerNameId = useId();
  const partnerSlugId = useId();
  const partnerWebsiteId = useId();
  const clickIdParamId = useId();
  const offerSlugId = useId();
  const titleId = useId();
  const descId = useId();
  const destId = useId();
  const promoId = useId();
  const categoryId = useId();
  const ageId = useId();
  const countriesId = useId();
  const blockedId = useId();

  const [selectedPreset, setSelectedPreset] = useState<UsAffiliatePreset | null>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerSlug, setPartnerSlug] = useState("");
  const [partnerWebsite, setPartnerWebsite] = useState("");
  const [clickIdParam, setClickIdParam] = useState("");
  const [offerSlug, setOfferSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [category, setCategory] = useState<"SPORTSBOOK" | "PARTNER_DEAL" | "PROMO_CODE" | "DIGITAL_REWARD" | "MERCHANDISE">("SPORTSBOOK");
  const [minimumAge, setMinimumAge] = useState("21");
  const [allowedCountries, setAllowedCountries] = useState("US");
  const [blockedRegions, setBlockedRegions] = useState("");
  const [approveAndActivate, setApproveAndActivate] = useState(isSuperAdmin);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadPreset(preset: UsAffiliatePreset) {
    setSelectedPreset(preset);
    setPartnerName(preset.partnerName);
    setPartnerSlug(preset.partnerSlug);
    setPartnerWebsite(preset.partnerWebsite);
    setClickIdParam(preset.clickIdParam);
    setOfferSlug(preset.offerSlug);
    setTitle(preset.offerTitle);
    setDescription(preset.offerDescription);
    setCategory(preset.category);
    setMinimumAge(String(preset.minimumAge));
    setAllowedCountries(preset.geoRestrictions.allowedCountries.join(", "));
    setBlockedRegions((preset.geoRestrictions.blockedRegions ?? []).join(", "));
    setMessage(`Loaded ${preset.partnerName} preset — paste your real affiliate tracking URL below and save.`);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const countries = allowedCountries
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      const regions = blockedRegions
        .split(",")
        .map((r) => r.trim().toUpperCase())
        .filter(Boolean);

      const res = await fetch("/api/admin/affiliate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerName,
          partnerSlug,
          partnerWebsite,
          clickIdParam,
          offerSlug,
          title,
          description,
          destinationUrl,
          promoCode,
          category,
          minimumAge: minimumAge ? Number(minimumAge) : null,
          allowedCountries: countries,
          blockedRegions: regions,
          approveAndActivate: isSuperAdmin && approveAndActivate,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; slug?: string; status?: string };
      if (!res.ok) throw new Error(body.error ?? "Save failed");
      setMessage(`Saved /go/${body.slug} (${body.status}). Changes appear immediately for matching visitors.`);
      setDestinationUrl("");
      setPromoCode("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save affiliate offer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="us-presets-heading">
      <div className="space-y-2">
        <h2 id="us-presets-heading" className="font-display text-lg font-semibold text-brand-text">
          Quick-add US Affiliate Partner (1-Click Presets)
        </h2>
        <p className="text-sm text-brand-muted">
          Pick a provider below to pre-fill compliance rules and US state exclusions, register via the signup link to get your tracking URL, paste it into the form and activate. Active offers appear automatically on all NFL game pages, `/nfl/odds`, `/super-bowl/odds` and team pages for eligible US visitors.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {US_AFFILIATE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className={`card flex flex-col justify-between gap-2 !p-3.5 ${
                selectedPreset?.id === preset.id ? "ring-2 ring-brand-primary" : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-brand-text">{preset.partnerName}</p>
                  <span className="rounded bg-brand-surface2 px-1.5 py-0.5 text-[11px] font-semibold text-brand-muted">
                    {preset.minimumAge}+
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-brand-primary">{preset.payoutNote}</p>
                <p className="mt-1 text-xs text-brand-muted">{preset.networkNote}</p>
                <p className="mt-1 text-[11px] text-brand-muted">{preset.complianceNote}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className="btn-secondary min-h-10 inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Use preset
                </button>
                <a
                  href={preset.signupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                >
                  Sign up <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2" aria-label="Create or update US affiliate offer">
        <div className="flex flex-col gap-1">
          <label htmlFor={partnerNameId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Partner name *
          </label>
          <input
            id={partnerNameId}
            name="partnerName"
            type="text"
            required
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            placeholder="e.g. Underdog Fantasy"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={partnerSlugId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Partner slug *
          </label>
          <input
            id={partnerSlugId}
            name="partnerSlug"
            type="text"
            required
            value={partnerSlug}
            onChange={(e) => setPartnerSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="e.g. underdog-fantasy"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={offerSlugId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Offer slug (/go/&lt;slug&gt;) *
          </label>
          <input
            id={offerSlugId}
            name="offerSlug"
            type="text"
            required
            value={offerSlug}
            onChange={(e) => setOfferSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="e.g. underdog-nfl"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={titleId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Public CTA title *
          </label>
          <input
            id={titleId}
            name="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Play NFL Pick'em on Underdog"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label htmlFor={destId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Your affiliate tracking URL (HTTPS) *
          </label>
          <input
            id={destId}
            name="destinationUrl"
            type="url"
            required
            value={destinationUrl}
            onChange={(e) => setDestinationUrl(e.target.value)}
            placeholder="https://your-partner-tracking-link..."
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label htmlFor={descId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Offer description *
          </label>
          <input
            id={descId}
            name="description"
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short clear description shown on game & odds cards"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={promoId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Promo code (optional)
          </label>
          <input
            id={promoId}
            name="promoCode"
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value)}
            placeholder="e.g. SUPERBOWLGG"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={categoryId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Category
          </label>
          <select
            id={categoryId}
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          >
            <option value="SPORTSBOOK">SPORTSBOOK (21+ &amp; geo allowlist required)</option>
            <option value="PARTNER_DEAL">PARTNER_DEAL (Tickets / Merch / Tools)</option>
            <option value="PROMO_CODE">PROMO_CODE</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={countriesId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Allowed countries (ISO CSV)
          </label>
          <input
            id={countriesId}
            name="allowedCountries"
            type="text"
            value={allowedCountries}
            onChange={(e) => setAllowedCountries(e.target.value)}
            placeholder="US"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={ageId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Minimum age
          </label>
          <input
            id={ageId}
            name="minimumAge"
            type="text"
            inputMode="numeric"
            value={minimumAge}
            onChange={(e) => setMinimumAge(e.target.value.replace(/[^0-9]/g, ""))}
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label htmlFor={blockedId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Blocked US states / regions (ISO CSV, e.g. US-NY, US-NJ, US-NV)
          </label>
          <input
            id={blockedId}
            name="blockedRegions"
            type="text"
            value={blockedRegions}
            onChange={(e) => setBlockedRegions(e.target.value)}
            placeholder="US-NY, US-NJ, US-NV"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={partnerWebsiteId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Partner website (optional)
          </label>
          <input
            id={partnerWebsiteId}
            name="partnerWebsite"
            type="url"
            value={partnerWebsite}
            onChange={(e) => setPartnerWebsite(e.target.value)}
            placeholder="https://partner.example"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={clickIdParamId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
            Click ID query param (optional)
          </label>
          <input
            id={clickIdParamId}
            name="clickIdParam"
            type="text"
            value={clickIdParam}
            onChange={(e) => setClickIdParam(e.target.value)}
            placeholder="e.g. subId1 or subid"
            className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
          />
        </div>

        {isSuperAdmin ? (
          <label className="sm:col-span-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-brand-text">
            <input
              type="checkbox"
              checked={approveAndActivate}
              onChange={(e) => setApproveAndActivate(e.target.checked)}
              className="h-4 w-4 accent-[var(--sb-primary)]"
            />
            Approve partner contract, activate offer &amp; enable sitewide affiliate feature flag immediately
          </label>
        ) : null}

        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="btn-primary min-h-12 text-sm">
            {busy ? "Saving…" : isSuperAdmin && approveAndActivate ? "Save & Activate US Offer" : "Save Draft Offer"}
          </button>
          {message ? <p role="status" className="text-sm font-medium text-brand-success">{message}</p> : null}
          {error ? <p role="alert" className="text-sm font-medium text-brand-danger">{error}</p> : null}
        </div>
      </form>
    </section>
  );
}
