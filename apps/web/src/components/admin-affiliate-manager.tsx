"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pencil, PlusCircle } from "lucide-react";
import { US_AFFILIATE_PRESETS, type UsAffiliatePreset } from "@/lib/affiliate-offers";

export interface EditableAffiliateOffer {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  destinationUrl: string;
  promoCode: string | null;
  category: "SPORTSBOOK" | "PARTNER_DEAL" | "PROMO_CODE" | "DIGITAL_REWARD" | "MERCHANDISE";
  minimumAge: number | null;
  geoRestrictions: string | null;
  status: string;
  partner: {
    name: string;
    slug: string;
    website: string | null;
    clickIdParam: string | null;
  };
}

function parseGeoLists(raw: string | null): { countries: string; blocked: string } {
  if (!raw) return { countries: "US", blocked: "" };
  try {
    const parsed = JSON.parse(raw) as { allowedCountries?: string[]; blockedRegions?: string[] };
    return {
      countries: Array.isArray(parsed.allowedCountries) ? parsed.allowedCountries.join(", ") : "",
      blocked: Array.isArray(parsed.blockedRegions) ? parsed.blockedRegions.join(", ") : "",
    };
  } catch {
    return { countries: "", blocked: "" };
  }
}

export function AdminAffiliateManager({
  isSuperAdmin,
  existingOffers = [],
}: {
  isSuperAdmin: boolean;
  existingOffers?: EditableAffiliateOffer[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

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

  const [presetFilter, setPresetFilter] = useState<"all" | "legal" | "crypto">("legal");
  const [selectedPreset, setSelectedPreset] = useState<UsAffiliatePreset | null>(null);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);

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

  const visiblePresets = useMemo(() => {
    if (presetFilter === "all") return US_AFFILIATE_PRESETS;
    if (presetFilter === "crypto") return US_AFFILIATE_PRESETS.filter((p) => p.id.includes("crypto"));
    return US_AFFILIATE_PRESETS.filter((p) => !p.id.includes("crypto"));
  }, [presetFilter]);

  function loadPreset(preset: UsAffiliatePreset) {
    setSelectedPreset(preset);
    setEditingSlug(null);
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
    setMessage(`Loaded ${preset.partnerName} preset — paste your affiliate tracking URL below and save.`);
    setError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function loadExisting(offer: EditableAffiliateOffer) {
    const geo = parseGeoLists(offer.geoRestrictions);
    setSelectedPreset(null);
    setEditingSlug(offer.slug);
    setPartnerName(offer.partner.name);
    setPartnerSlug(offer.partner.slug);
    setPartnerWebsite(offer.partner.website ?? "");
    setClickIdParam(offer.partner.clickIdParam ?? "");
    setOfferSlug(offer.slug);
    setTitle(offer.title);
    setDescription(offer.description ?? "");
    setDestinationUrl(offer.destinationUrl);
    setPromoCode(offer.promoCode ?? "");
    setCategory(offer.category);
    setMinimumAge(offer.minimumAge != null ? String(offer.minimumAge) : "");
    setAllowedCountries(geo.countries);
    setBlockedRegions(geo.blocked);
    setMessage(`Editing /go/${offer.slug} — update fields and click Save.`);
    setError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      setMessage(`Saved /go/${body.slug} (${body.status}). Live immediately for eligible visitors.`);
      setEditingSlug(null);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save affiliate offer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="us-presets-heading">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="us-presets-heading" className="font-display text-lg font-semibold text-brand-text">
              Quick-add US Affiliate Partner
            </h2>
            <p className="text-sm text-brand-muted">
              Choose a preset to pre-fill US state compliance &amp; 21+ rules, register via the portal link, paste your tracking URL and activate.
            </p>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter partner presets">
            {[
              { id: "legal", label: "US Legal" },
              { id: "crypto", label: "Crypto Payout (Offshore)" },
              { id: "all", label: "All (9)" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={presetFilter === tab.id}
                onClick={() => setPresetFilter(tab.id as typeof presetFilter)}
                className={`min-h-9 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  presetFilter === tab.id
                    ? "bg-brand-primary text-brand-on-primary"
                    : "border border-brand-border bg-brand-surface text-brand-muted hover:text-brand-text"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visiblePresets.map((preset) => {
            const configured = existingOffers.find((o) => o.slug === preset.offerSlug);
            return (
              <div
                key={preset.id}
                className={`card flex flex-col justify-between gap-2.5 !p-4 ${
                  selectedPreset?.id === preset.id ? "ring-2 ring-brand-primary" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-brand-text">{preset.partnerName}</p>
                    <div className="flex items-center gap-1.5">
                      {configured ? (
                        <span className="rounded-full bg-brand-success/15 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-success">
                          {configured.status}
                        </span>
                      ) : null}
                      <span className="rounded-full bg-brand-surface2 px-2 py-0.5 text-[10px] font-bold text-brand-muted ring-1 ring-brand-border">
                        {preset.minimumAge}+
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-brand-primary">{preset.payoutNote}</p>
                  <p className="mt-1 text-xs text-brand-muted">{preset.networkNote}</p>
                  <p className="mt-1 text-[11px] leading-4 text-brand-muted">{preset.complianceNote}</p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-brand-border pt-2.5">
                  {configured ? (
                    <button
                      type="button"
                      onClick={() => loadExisting(configured)}
                      className="btn-secondary min-h-9 inline-flex items-center gap-1 px-3 py-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit live
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => loadPreset(preset)}
                      className="btn-secondary min-h-9 inline-flex items-center gap-1 px-3 py-1 text-xs"
                    >
                      <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Use preset
                    </button>
                  )}
                  <a
                    href={preset.signupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Register <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {existingOffers.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-brand-muted">
          <span className="font-semibold text-brand-text">Quick-edit configured offers:</span>
          {existingOffers.map((offer) => (
            <button
              key={offer.id}
              type="button"
              onClick={() => loadExisting(offer)}
              className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition ${
                editingSlug === offer.slug
                  ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                  : "border-brand-border bg-brand-surface text-brand-text hover:border-brand-primary/50"
              }`}
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              {offer.partner.name} (/go/{offer.slug})
            </button>
          ))}
        </div>
      ) : null}

      <form ref={formRef} onSubmit={submit} className="card grid gap-4 sm:grid-cols-2" aria-label="Create or update US affiliate offer">
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
          <h3 className="font-display text-base font-bold text-brand-text">
            {editingSlug ? `Editing /go/${editingSlug}` : selectedPreset ? `Configure ${selectedPreset.partnerName}` : "Create or update affiliate offer"}
          </h3>
          {editingSlug || selectedPreset ? (
            <button
              type="button"
              onClick={() => {
                setSelectedPreset(null);
                setEditingSlug(null);
                setPartnerName("");
                setPartnerSlug("");
                setOfferSlug("");
                setTitle("");
                setDescription("");
                setDestinationUrl("");
                setPromoCode("");
                setMessage(null);
                setError(null);
              }}
              className="text-xs font-semibold text-brand-muted hover:text-brand-text"
            >
              Reset form
            </button>
          ) : null}
        </div>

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
