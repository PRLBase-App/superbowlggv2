import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "@/components/link";
import { PlusPurchaseTracker } from "@/components/plus-purchase-tracker";
import { afterMembershipChange } from "@/lib/plus/lifecycle";
import { entitles, loadPlusStatus } from "@/lib/plus/membership";
import { stripe, syncStripeCheckoutSession } from "@/lib/plus/stripe";
import { syncPaypalOrder, syncPaypalSubscription } from "@/lib/plus/paypal";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";
import type { Membership } from "@sbgg/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("plus.successTitle"), robots: { index: false, follow: false } };
}

type Params = { provider?: string; session_id?: string; subscription_id?: string; token?: string };

/** Confirms the payment the provider just redirected back with, so access starts before the webhook arrives. */
async function confirm(params: Params, userId: string): Promise<{ membership: Membership | null; ref: string | null }> {
  if (params.provider === "stripe" && params.session_id && /^cs_(test|live)_[A-Za-z0-9]+$/.test(params.session_id)) {
    const checkout = await stripe().checkout.sessions.retrieve(params.session_id);
    return { membership: await syncStripeCheckoutSession(checkout, userId), ref: params.session_id };
  }
  if (params.provider === "paypal" && params.subscription_id) {
    return { membership: await syncPaypalSubscription(params.subscription_id, userId), ref: params.subscription_id };
  }
  if (params.provider === "paypal-order" && params.token) {
    return { membership: await syncPaypalOrder(params.token, userId), ref: params.token };
  }
  return { membership: null, ref: null };
}

export default async function PlusSuccessPage({ searchParams }: { searchParams: Promise<Params> }) {
  const [{ t, href }, session, params] = await Promise.all([getI18n(), getSession(), searchParams]);
  if (!session) {
    const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
    const back = `${href("/plus/success")}${query.size ? `?${query.toString()}` : ""}`;
    redirect(`/auth/sign-in?next=${encodeURIComponent(back)}`);
  }

  let outcome: "active" | "pending" | "failed" = "pending";
  let confirmed: { membership: Membership | null; ref: string | null } = { membership: null, ref: null };
  try {
    confirmed = await confirm(params, session.user.id);
    await afterMembershipChange(confirmed.membership);
  } catch (error) {
    outcome = "failed";
    console.error("[plus] return confirmation failed", { provider: params.provider, error: error instanceof Error ? error.message : String(error) });
  }
  const status = await loadPlusStatus(session.user.id);
  if (status.active || (confirmed.membership && entitles(confirmed.membership))) outcome = "active";
  // Nothing came back from a provider and there is nothing to celebrate: this was a direct visit.
  if (outcome === "pending" && !params.provider) redirect(href("/plus"));

  const title = outcome === "active" ? t("plus.successTitle") : outcome === "pending" ? t("plus.pendingTitle") : t("plus.failedTitle");
  const body = outcome === "active" ? t("plus.successBody") : outcome === "pending" ? t("plus.pendingBody") : t("plus.failedBody");
  const purchased = outcome === "active" && confirmed.membership && confirmed.ref ? confirmed.membership : null;

  return (
    <div className="mx-auto max-w-xl">
      <section className="card yardlines relative overflow-hidden text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">SBGG+</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-brand-text">{title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-brand-muted">{body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/settings#membership" className="btn-primary">{t("plus.successSettings")}</Link>
          <Link href="/" className="btn-ghost">{t("plus.successHome")}</Link>
        </div>
      </section>
      {purchased ? (
        <PlusPurchaseTracker
          refId={confirmed.ref!}
          plan={purchased.plan}
          provider={purchased.provider}
          value={purchased.amountCents / 100}
          currency={purchased.currency.toUpperCase()}
        />
      ) : null}
    </div>
  );
}
