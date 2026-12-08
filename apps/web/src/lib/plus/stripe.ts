import Stripe from "stripe";
import { env } from "@sbgg/core";
import { prisma, type Membership, type MembershipPlan, type MembershipStatus } from "@sbgg/db";
import { PLUS_PRICE_CENTS, upsertMembership } from "./membership";

/** Every Stripe object SBGG+ creates carries this metadata, so events for other brands on a shared account are ignored. */
export const BRAND = "superbowl.gg";

export { stripeConfigured } from "./availability";

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = env().STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured.");
  client ??= new Stripe(key, { appInfo: { name: "superbowl.gg SBGG+" }, maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

async function ensureCustomer(user: { id: string; email: string; name?: string | null }): Promise<string> {
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { stripeCustomerId: true } });
  if (row?.stripeCustomerId) return row.stripeCustomerId;
  const customer = await stripe().customers.create(
    { email: user.email, ...(user.name ? { name: user.name } : {}), metadata: { userId: user.id, brand: BRAND } },
    { idempotencyKey: `sbgg-customer-${user.id}` },
  );
  // A concurrent checkout may have stored one first; keep whichever landed.
  const updated = await prisma.user.updateMany({ where: { id: user.id, stripeCustomerId: null }, data: { stripeCustomerId: customer.id } });
  if (!updated.count) return (await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeCustomerId: true } })).stripeCustomerId!;
  return customer.id;
}

export async function createStripeCheckout(input: { user: { id: string; email: string; name?: string | null }; plan: MembershipPlan; consentAt: Date; appUrl: string }): Promise<string> {
  const e = env();
  const price = input.plan === "ANNUAL" ? e.STRIPE_PRICE_PLUS_ANNUAL : e.STRIPE_PRICE_PLUS_LIFETIME;
  if (!price) throw new Error("Stripe price is not configured.");
  const customer = await ensureCustomer(input.user);
  const metadata = { brand: BRAND, userId: input.user.id, plan: input.plan, consentAt: input.consentAt.toISOString() };
  const description = input.plan === "ANNUAL" ? "SBGG+ annual membership · superbowl.gg" : "SBGG+ lifetime membership · superbowl.gg";
  const tax = e.STRIPE_TAX_ENABLED === "true";
  const session = await stripe().checkout.sessions.create({
    mode: input.plan === "ANNUAL" ? "subscription" : "payment",
    customer,
    client_reference_id: input.user.id,
    line_items: [{ price, quantity: 1 }],
    metadata,
    locale: "auto",
    ...(input.plan === "ANNUAL"
      ? { subscription_data: { metadata, description } }
      : {
        payment_intent_data: { metadata, description, statement_descriptor_suffix: "SBGG PLUS" },
        invoice_creation: { enabled: true, invoice_data: { description, metadata } },
      }),
    ...(tax ? { automatic_tax: { enabled: true }, customer_update: { address: "auto", name: "auto" }, billing_address_collection: "required" as const } : {}),
    success_url: `${input.appUrl}/plus/success?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.appUrl}/plus?checkout=cancelled`,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

/** Current period end; the 2025 API moved it from the subscription to its items. */
export function subscriptionPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const legacy = (subscription as unknown as { current_period_end?: number }).current_period_end;
  const epoch = subscription.items?.data?.[0]?.current_period_end ?? legacy;
  return epoch ? new Date(epoch * 1000) : null;
}

export function mapStripeStatus(status: Stripe.Subscription.Status): MembershipStatus {
  switch (status) {
    case "active":
    case "trialing":
      return "ACTIVE";
    case "past_due":
      return "PAST_DUE";
    case "incomplete":
      return "PENDING";
    default:
      return "EXPIRED";
  }
}

const customerId = (value: string | { id: string } | null | undefined) => (typeof value === "string" ? value : value?.id ?? null);

export function isSbggSubscription(subscription: Pick<Stripe.Subscription, "metadata">): boolean {
  return subscription.metadata?.brand === BRAND;
}

export async function syncStripeSubscription(subscription: Stripe.Subscription): Promise<Membership | null> {
  if (!isSbggSubscription(subscription)) return null;
  const userId = subscription.metadata.userId;
  if (!userId) throw new Error("SBGG+ subscription is missing its user.");
  const status = mapStripeStatus(subscription.status);
  let end = subscriptionPeriodEnd(subscription);
  // An unpaid or deleted subscription ends now, not at the end of a term that was never paid.
  if (status === "EXPIRED" && subscription.ended_at && (!end || subscription.ended_at * 1000 < end.getTime())) end = new Date(subscription.ended_at * 1000);
  const item = subscription.items?.data?.[0];
  return upsertMembership({
    userId,
    plan: "ANNUAL",
    provider: "STRIPE",
    providerRef: subscription.id,
    status,
    amountCents: item?.price?.unit_amount ?? PLUS_PRICE_CENTS.ANNUAL,
    currency: subscription.currency,
    providerCustomerId: customerId(subscription.customer),
    currentPeriodEnd: end,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end || subscription.cancel_at),
    consentAt: subscription.metadata.consentAt ? new Date(subscription.metadata.consentAt) : null,
  });
}

/**
 * Activate from a completed Checkout Session (webhook or the success page). `expectedUserId` guards the success page:
 * a session id in a URL must belong to the signed-in user.
 */
export async function syncStripeCheckoutSession(session: Stripe.Checkout.Session, expectedUserId?: string): Promise<Membership | null> {
  if (session.metadata?.brand !== BRAND) return null;
  const userId = session.metadata.userId ?? session.client_reference_id;
  if (!userId) throw new Error("SBGG+ checkout is missing its user.");
  if (expectedUserId && userId !== expectedUserId) throw new Error("This checkout belongs to another account.");
  if (session.status !== "complete" || (session.payment_status !== "paid" && session.payment_status !== "no_payment_required")) return null;
  if (session.mode === "subscription") {
    const id = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!id) throw new Error("Checkout session has no subscription.");
    return syncStripeSubscription(await stripe().subscriptions.retrieve(id));
  }
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntent) throw new Error("Checkout session has no payment.");
  return upsertMembership({
    userId,
    plan: "LIFETIME",
    provider: "STRIPE",
    providerRef: paymentIntent,
    status: "ACTIVE",
    amountCents: session.amount_subtotal ?? PLUS_PRICE_CENTS.LIFETIME,
    currency: session.currency ?? "usd",
    providerCustomerId: customerId(session.customer),
    currentPeriodEnd: null,
    consentAt: session.metadata.consentAt ? new Date(session.metadata.consentAt) : null,
  });
}

/** Subscription id of an invoice in both the 2025 (parent.subscription_details) and older payload shapes. */
export function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parent = (invoice as unknown as { parent?: { subscription_details?: { subscription?: string | { id: string } } } }).parent;
  const legacy = (invoice as unknown as { subscription?: string | { id: string } | null }).subscription;
  const value = parent?.subscription_details?.subscription ?? legacy;
  return typeof value === "string" ? value : value?.id ?? null;
}

/** Apply one verified Stripe event. Returns the affected membership (null when the event is not ours). */
export async function handleStripeEvent(event: Stripe.Event): Promise<Membership | null> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return syncStripeCheckoutSession(event.data.object);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return syncStripeSubscription(event.data.object);
    case "invoice.paid":
    case "invoice.payment_failed": {
      const id = invoiceSubscriptionId(event.data.object);
      if (!id) return null;
      const known = await prisma.membership.findUnique({ where: { provider_providerRef: { provider: "STRIPE", providerRef: id } } });
      const subscription = await stripe().subscriptions.retrieve(id);
      if (!known && !isSbggSubscription(subscription)) return null;
      return syncStripeSubscription(subscription);
    }
    case "charge.refunded": {
      const charge = event.data.object;
      const paymentIntent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      if (!paymentIntent || !charge.refunded) return null;
      const membership = await prisma.membership.findUnique({ where: { provider_providerRef: { provider: "STRIPE", providerRef: paymentIntent } } });
      if (!membership) return null;
      return prisma.membership.update({ where: { id: membership.id }, data: { status: "REFUNDED" } });
    }
    default:
      return null;
  }
}

/** Events the SBGG+ webhook endpoint subscribes to (scripts/setup-plus-billing.ts). */
export const STRIPE_WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
];
