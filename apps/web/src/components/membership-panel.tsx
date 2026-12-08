"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/link";

export interface MembershipView {
  active: boolean;
  plan: "ANNUAL" | "LIFETIME" | null;
  provider: "STRIPE" | "PAYPAL" | "MANUAL" | null;
  status: string | null;
  /** Pre-formatted end of the paid term. */
  periodEnd: string | null;
  renewing: boolean;
  hasCardBilling: boolean;
}

const PROVIDER_LABEL = { STRIPE: "card (Stripe)", PAYPAL: "PayPal" } as const;

/** Settings → Membership: SBGG+ status, renewal and billing links. */
export function MembershipPanel({ membership }: { membership: MembershipView }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function act(action: "cancel" | "resume" | "portal") {
    if (action === "cancel" && !window.confirm(`Stop automatic renewal? You keep SBGG+ until ${membership.periodEnd ?? "the end of your paid year"}.`)) return;
    setBusy(action);
    setMessage(null);
    try {
      const response = await fetch("/api/plus/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (response.ok && body.url) {
        window.location.assign(body.url);
        return;
      }
      if (response.ok) {
        setMessage({ tone: "ok", text: action === "cancel" ? "Renewal stopped. SBGG+ stays active until the end of your paid year." : "Renewal is back on." });
        router.refresh();
      } else {
        setMessage({ tone: "error", text: body.error ?? "That did not work. Please try again." });
      }
    } catch {
      setMessage({ tone: "error", text: "That did not work. Please try again." });
    }
    setBusy(null);
  }

  let summary: string;
  if (membership.active && membership.plan === "LIFETIME") summary = "Lifetime membership. No renewals, nothing more to pay.";
  else if (membership.active && membership.renewing) summary = `Annual membership. Renews on ${membership.periodEnd} for $29.99.`;
  else if (membership.active) summary = `Annual membership. Ends on ${membership.periodEnd}; it will not renew.`;
  else if (membership.status === "REFUNDED") summary = "Your last SBGG+ payment was refunded.";
  else if (membership.plan) summary = "Your SBGG+ membership has ended.";
  else summary = "No ads, Telegram alerts for every team, hosted playoff and Super Bowl pools, and more. $29.99 a year or $99.99 once.";

  return (
    <section id="membership" className="card scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-brand-text">
          Membership <span className="text-brand-gold">SBGG+</span>
        </h2>
        {membership.active ? <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-950">Active</span> : null}
      </div>
      <p className="text-sm text-brand-muted">{summary}</p>
      {membership.active && membership.provider ? <p className="text-xs text-brand-muted">{membership.provider === "MANUAL" ? "Added by superbowl.gg support." : `Paid with ${PROVIDER_LABEL[membership.provider]}.`}</p> : null}
      {membership.active && membership.status === "PAST_DUE" ? (
        <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
          The last renewal payment failed. Update your payment method to keep SBGG+.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!membership.active || membership.plan === "ANNUAL" ? (
          <Link href={membership.active ? "/plus?plan=lifetime" : "/plus"} className="btn-primary">
            {membership.active ? "Upgrade to lifetime" : "Join SBGG+"}
          </Link>
        ) : null}
        {membership.active && membership.plan === "ANNUAL" && membership.renewing && membership.provider !== "MANUAL" ? (
          <button type="button" className="btn-ghost" disabled={busy !== null} onClick={() => act("cancel")}>{busy === "cancel" ? "Saving…" : "Stop renewal"}</button>
        ) : null}
        {membership.active && membership.plan === "ANNUAL" && !membership.renewing && membership.provider === "STRIPE" && membership.status !== "CANCELED" ? (
          <button type="button" className="btn-ghost" disabled={busy !== null} onClick={() => act("resume")}>{busy === "resume" ? "Saving…" : "Resume renewal"}</button>
        ) : null}
        {membership.hasCardBilling ? (
          <button type="button" className="btn-ghost" disabled={busy !== null} onClick={() => act("portal")}>{busy === "portal" ? "Opening…" : "Invoices & payment method"}</button>
        ) : null}
        {membership.provider === "PAYPAL" ? (
          <a href="https://www.paypal.com/myaccount/autopay/" target="_blank" rel="noopener noreferrer" className="btn-ghost">PayPal payments</a>
        ) : null}
      </div>
      {message ? <p role="status" className={`text-sm ${message.tone === "ok" ? "text-emerald-400" : "text-red-400"}`}>{message.text}</p> : null}
      <p className="text-xs text-brand-muted">
        Refunds: email support@superbowl.gg within 14 days of any payment. <Link href="/terms#plus" className="underline">SBGG+ terms</Link>
      </p>
    </section>
  );
}
