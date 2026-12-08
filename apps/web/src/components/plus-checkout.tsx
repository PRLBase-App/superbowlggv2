"use client";

import { useEffect, useState } from "react";
import Link from "@/components/link";
import { useI18n } from "@/i18n/client";
import { trackEvent } from "@/lib/pick-store";

type Plan = "ANNUAL" | "LIFETIME";
type Provider = "stripe" | "paypal";

export interface PlusPlanView {
  plan: Plan;
  name: string;
  price: string;
  per: string;
  note: string;
  highlight?: string;
}

/** Plan picker, consent and the two checkout buttons on /plus. Redirects to Stripe Checkout or PayPal. */
export function PlusCheckout({ plans, signedIn, initialPlan }: { plans: PlusPlanView[]; signedIn: boolean; initialPlan: Plan }) {
  const { t, locale, href } = useI18n();
  const [plan, setPlan] = useState<Plan>(plans.some((p) => p.plan === initialPlan) ? initialPlan : plans[0]!.plan);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(provider: Provider) {
    if (!consent) {
      setError(t("ui.plus.needConsent"));
      return;
    }
    setBusy(provider);
    setError(null);
    trackEvent("plus_checkout_started", { plan: plan.toLowerCase(), provider });
    try {
      const response = await fetch("/api/plus/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, provider, consent: true, locale }),
      });
      const body = (await response.json().catch(() => ({}))) as { url?: string; code?: string };
      if (response.ok && body.url) {
        window.location.assign(body.url);
        return;
      }
      setError(body.code === "NOT_CONFIGURED" ? t("ui.plus.unavailable") : body.code === "ALREADY_MEMBER" ? t("ui.plus.already") : t("ui.plus.error"));
    } catch {
      setError(t("ui.plus.error"));
    }
    setBusy(null);
  }

  const signInHref = `/auth/sign-up?next=${encodeURIComponent(href("/plus"))}`;

  return (
    <div className="space-y-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t("ui.plus.choose")}</legend>
        {plans.map((option) => {
          const selected = option.plan === plan;
          return (
            <label
              key={option.plan}
              className={`flex cursor-pointer flex-col rounded-2xl border p-4 transition ${selected ? "border-brand-gold bg-brand-gold/10 ring-1 ring-brand-gold/60" : "border-brand-border bg-brand-surface2 hover:border-brand-gold/50"}`}
            >
              <input type="radio" name="plus-plan" value={option.plan} aria-label={`${option.name}: ${option.price} ${option.per}`} checked={selected} onChange={() => setPlan(option.plan)} className="sr-only" />
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-muted">
                  <span aria-hidden className={`h-4 w-4 rounded-full border-2 ${selected ? "border-brand-gold bg-brand-gold" : "border-brand-border"}`} />
                  {option.name}
                </span>
                {option.highlight ? <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-950">{option.highlight}</span> : null}
              </span>
              <span className="mt-2 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold text-brand-text">{option.price}</span>
                <span className="text-sm text-brand-muted">{option.per}</span>
              </span>
              <span className="mt-2 text-xs leading-relaxed text-brand-muted">{option.note}</span>
            </label>
          );
        })}
      </fieldset>

      {signedIn ? (
        <>
          <label className="flex items-start gap-3 rounded-xl bg-brand-surface2 p-3 text-sm text-brand-text ring-1 ring-brand-border">
            <input type="checkbox" checked={consent} onChange={(event) => { setConsent(event.target.checked); setError(null); }} className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400" />
            <span>{t(plan === "ANNUAL" ? "ui.plus.consentAnnual" : "ui.plus.consentLifetime")}</span>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => start("stripe")} disabled={busy !== null} className="btn-primary justify-center py-3 text-base disabled:opacity-60">
              {busy === "stripe" ? t("ui.plus.redirecting") : t("ui.plus.payCard")}
            </button>
            <button type="button" onClick={() => start("paypal")} disabled={busy !== null} className="inline-flex items-center justify-center rounded-xl bg-[#ffc439] px-4 py-3 text-base font-semibold text-[#111827] transition hover:brightness-95 disabled:opacity-60">
              {busy === "paypal" ? t("ui.plus.redirecting") : t("ui.plus.payPaypal")}
            </button>
          </div>
          {error ? <p role="alert" className="text-sm font-medium text-red-400">{error}</p> : null}
          <p className="text-xs text-brand-muted">{t("ui.plus.secure")}</p>
        </>
      ) : (
        <div className="space-y-3 rounded-xl bg-brand-surface2 p-4 ring-1 ring-brand-border">
          <p className="text-sm text-brand-text">{t("ui.plus.signIn")}</p>
          <Link href={signInHref} className="btn-primary inline-flex justify-center px-5 py-2.5">{t("ui.plus.signInButton")}</Link>
        </div>
      )}
    </div>
  );
}

/** Fires plus_view once per page view. */
export function PlusViewTracker({ member }: { member: boolean }) {
  useEffect(() => {
    trackEvent("plus_view", { member });
  }, [member]);
  return null;
}
