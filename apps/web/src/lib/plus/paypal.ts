import { randomUUID } from "node:crypto";
import { env } from "@sbgg/core";
import { prisma, type Membership, type MembershipPlan, type MembershipStatus } from "@sbgg/db";
import { PLUS_PRICE_CENTS, upsertMembership } from "./membership";

const BRAND_NAME = "superbowl.gg";
/** custom_id marker: SBGG+ objects carry `sbgg+:<userId>:<plan>:<consent epoch>`; anything else on the account is ignored. */
const CUSTOM_PREFIX = "sbgg+";

export { paypalConfigured } from "./availability";

function apiBase(): string {
  return env().PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const { PAYPAL_CLIENT_ID: id, PAYPAL_CLIENT_SECRET: secret } = env();
  if (!id || !secret) throw new Error("PayPal is not configured.");
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`PayPal token request failed (${response.status}).`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return body.access_token;
}

export async function paypalFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = async () => fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: init.signal ?? AbortSignal.timeout(20_000),
  });
  let response = await send();
  if (response.status === 401) {
    cachedToken = null;
    response = await send();
  }
  return response;
}

export function encodeCustomId(input: { userId: string; plan: MembershipPlan; consentAt: Date }): string {
  return `${CUSTOM_PREFIX}:${input.userId}:${input.plan}:${Math.floor(input.consentAt.getTime() / 1000)}`;
}

export function decodeCustomId(value: unknown): { userId: string; plan: MembershipPlan; consentAt: Date | null } | null {
  if (typeof value !== "string") return null;
  const [prefix, userId, plan, consent] = value.split(":");
  if (prefix !== CUSTOM_PREFIX || !userId || (plan !== "ANNUAL" && plan !== "LIFETIME")) return null;
  const epoch = Number(consent);
  return { userId, plan, consentAt: Number.isFinite(epoch) && epoch > 0 ? new Date(epoch * 1000) : null };
}

type Link = { rel?: string; href?: string };
const approvalLink = (links: Link[] | undefined) => links?.find((link) => link.rel === "payer-action" || link.rel === "approve")?.href ?? null;

async function json<T>(response: Response, what: string): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { name?: string; debug_id?: string };
  if (!response.ok) throw new Error(`PayPal ${what} failed (${response.status}${body.name ? ` ${body.name}` : ""}${body.debug_id ? `, debug ${body.debug_id}` : ""}).`);
  return body;
}

export async function createPaypalSubscription(input: { user: { id: string; email: string }; consentAt: Date; appUrl: string }): Promise<string> {
  const planId = env().PAYPAL_PLAN_PLUS_ANNUAL;
  if (!planId) throw new Error("PayPal plan is not configured.");
  const body = await json<{ links?: Link[] }>(await paypalFetch("/v1/billing/subscriptions", {
    method: "POST",
    headers: { "PayPal-Request-Id": `sbgg-sub-${randomUUID()}`, Prefer: "return=representation" },
    body: JSON.stringify({
      plan_id: planId,
      custom_id: encodeCustomId({ userId: input.user.id, plan: "ANNUAL", consentAt: input.consentAt }),
      subscriber: { email_address: input.user.email },
      application_context: {
        brand_name: BRAND_NAME,
        user_action: "SUBSCRIBE_NOW",
        shipping_preference: "NO_SHIPPING",
        return_url: `${input.appUrl}/plus/success?provider=paypal`,
        cancel_url: `${input.appUrl}/plus?checkout=cancelled`,
      },
    }),
  }), "subscription");
  const url = approvalLink(body.links);
  if (!url) throw new Error("PayPal did not return an approval link.");
  return url;
}

export async function createPaypalOrder(input: { user: { id: string }; consentAt: Date; appUrl: string }): Promise<string> {
  const body = await json<{ links?: Link[] }>(await paypalFetch("/v2/checkout/orders", {
    method: "POST",
    headers: { "PayPal-Request-Id": `sbgg-order-${randomUUID()}`, Prefer: "return=representation" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: "sbgg-plus-lifetime",
        custom_id: encodeCustomId({ userId: input.user.id, plan: "LIFETIME", consentAt: input.consentAt }),
        description: "SBGG+ lifetime membership · superbowl.gg",
        soft_descriptor: "SBGG PLUS",
        amount: { currency_code: "USD", value: (PLUS_PRICE_CENTS.LIFETIME / 100).toFixed(2) },
      }],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: BRAND_NAME,
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: `${input.appUrl}/plus/success?provider=paypal-order`,
            cancel_url: `${input.appUrl}/plus?checkout=cancelled`,
          },
        },
      },
    }),
  }), "order");
  const url = approvalLink(body.links);
  if (!url) throw new Error("PayPal did not return an approval link.");
  return url;
}

interface PaypalSubscription {
  id: string;
  status: string;
  plan_id?: string;
  custom_id?: string;
  billing_info?: { next_billing_time?: string; last_payment?: { time?: string } };
  subscriber?: { payer_id?: string };
}

export function mapPaypalStatus(status: string): MembershipStatus {
  switch (status) {
    case "ACTIVE": return "ACTIVE";
    case "SUSPENDED": return "PAST_DUE";
    case "CANCELLED": return "CANCELED";
    case "EXPIRED": return "EXPIRED";
    default: return "PENDING";
  }
}

/** Read a PayPal subscription and mirror it. `expectedUserId` guards the return page. */
export async function syncPaypalSubscription(id: string, expectedUserId?: string): Promise<Membership | null> {
  if (!/^I-[A-Z0-9]+$/.test(id)) throw new Error("Invalid PayPal subscription id.");
  const subscription = await json<PaypalSubscription>(await paypalFetch(`/v1/billing/subscriptions/${id}`), "subscription lookup");
  const owner = decodeCustomId(subscription.custom_id);
  if (!owner || owner.plan !== "ANNUAL") return null;
  if (expectedUserId && owner.userId !== expectedUserId) throw new Error("This subscription belongs to another account.");
  if (subscription.plan_id && subscription.plan_id !== env().PAYPAL_PLAN_PLUS_ANNUAL) return null;
  const status = mapPaypalStatus(subscription.status);
  const next = subscription.billing_info?.next_billing_time ? new Date(subscription.billing_info.next_billing_time) : null;
  const lastPaid = subscription.billing_info?.last_payment?.time ? new Date(subscription.billing_info.last_payment.time) : null;
  const stored = await prisma.membership.findUnique({ where: { provider_providerRef: { provider: "PAYPAL", providerRef: subscription.id } } });
  // After a cancellation PayPal drops next_billing_time: keep the paid term that was already recorded.
  const fallbackEnd = lastPaid ? new Date(lastPaid.getTime() + 365 * 86_400_000) : null;
  const end = status === "ACTIVE" ? next ?? stored?.currentPeriodEnd ?? fallbackEnd : stored?.currentPeriodEnd ?? fallbackEnd;
  return upsertMembership({
    userId: owner.userId,
    plan: "ANNUAL",
    provider: "PAYPAL",
    providerRef: subscription.id,
    status,
    amountCents: PLUS_PRICE_CENTS.ANNUAL,
    currency: "usd",
    providerCustomerId: subscription.subscriber?.payer_id ?? null,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: status === "CANCELED",
    consentAt: owner.consentAt,
  });
}

interface PaypalOrder {
  id: string;
  status: string;
  purchase_units?: Array<{
    custom_id?: string;
    amount?: { currency_code?: string; value?: string };
    payments?: { captures?: Array<{ id: string; status: string; custom_id?: string; amount?: { currency_code?: string; value?: string } }> };
  }>;
  payer?: { payer_id?: string };
}

/** Capture an approved lifetime order (idempotent) and record it. */
export async function syncPaypalOrder(orderId: string, expectedUserId?: string): Promise<Membership | null> {
  if (!/^[A-Z0-9]{10,40}$/.test(orderId)) throw new Error("Invalid PayPal order id.");
  let order = await json<PaypalOrder>(await paypalFetch(`/v2/checkout/orders/${orderId}`), "order lookup");
  const unit = order.purchase_units?.[0];
  const owner = decodeCustomId(unit?.custom_id);
  if (!owner || owner.plan !== "LIFETIME") return null;
  if (expectedUserId && owner.userId !== expectedUserId) throw new Error("This order belongs to another account.");
  const expected = (PLUS_PRICE_CENTS.LIFETIME / 100).toFixed(2);
  if (unit?.amount?.currency_code !== "USD" || unit.amount.value !== expected) throw new Error("PayPal order amount does not match SBGG+ lifetime.");
  if (order.status === "APPROVED") {
    order = await json<PaypalOrder>(await paypalFetch(`/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: { "PayPal-Request-Id": `sbgg-capture-${orderId}`, Prefer: "return=representation" },
    }), "capture");
  }
  const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
  if (order.status !== "COMPLETED" || capture?.status !== "COMPLETED") {
    // Pending captures (e.g. eCheck) activate later via PAYMENT.CAPTURE.COMPLETED.
    return null;
  }
  return upsertMembership({
    userId: owner.userId,
    plan: "LIFETIME",
    provider: "PAYPAL",
    providerRef: order.id,
    status: "ACTIVE",
    amountCents: PLUS_PRICE_CENTS.LIFETIME,
    currency: "usd",
    providerCustomerId: order.payer?.payer_id ?? null,
    currentPeriodEnd: null,
    consentAt: owner.consentAt,
  });
}

export async function cancelPaypalSubscription(id: string): Promise<void> {
  const response = await paypalFetch(`/v1/billing/subscriptions/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason: "Cancelled by the member on superbowl.gg" }) });
  if (!response.ok && response.status !== 422) throw new Error(`PayPal cancellation failed (${response.status}).`);
}

const HEADER_NAMES = ["paypal-auth-algo", "paypal-cert-url", "paypal-transmission-id", "paypal-transmission-sig", "paypal-transmission-time"] as const;

/** Ask PayPal to verify a webhook delivery against our webhook id. */
export async function verifyPaypalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = env().PAYPAL_WEBHOOK_ID;
  const values = HEADER_NAMES.map((name) => headers.get(name));
  if (!webhookId || values.some((value) => !value)) return false;
  const [authAlgo, certUrl, transmissionId, transmissionSig, transmissionTime] = values as string[];
  const response = await paypalFetch("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({ auth_algo: authAlgo, cert_url: certUrl, transmission_id: transmissionId, transmission_sig: transmissionSig, transmission_time: transmissionTime, webhook_id: webhookId, webhook_event: event }),
  });
  const body = (await response.json().catch(() => ({}))) as { verification_status?: string };
  return response.ok && body.verification_status === "SUCCESS";
}

export interface PaypalEvent {
  id: string;
  event_type: string;
  resource?: Record<string, unknown> & { id?: string; billing_agreement_id?: string; custom_id?: string; links?: Link[]; supplementary_data?: { related_ids?: { order_id?: string } } };
}

/** Apply one verified PayPal event. Returns the affected membership (null when it is not an SBGG+ object). */
export async function handlePaypalEvent(event: PaypalEvent): Promise<Membership | null> {
  const resource = event.resource ?? {};
  if (event.event_type.startsWith("BILLING.SUBSCRIPTION.")) {
    if (resource.custom_id !== undefined && !decodeCustomId(resource.custom_id)) return null;
    return typeof resource.id === "string" ? syncPaypalSubscription(resource.id) : null;
  }
  switch (event.event_type) {
    case "PAYMENT.SALE.COMPLETED":
    case "PAYMENT.SALE.REFUNDED": {
      if (resource.custom_id !== undefined && !decodeCustomId(resource.custom_id)) return null;
      return typeof resource.billing_agreement_id === "string" ? syncPaypalSubscription(resource.billing_agreement_id) : null;
    }
    case "CHECKOUT.ORDER.APPROVED":
      if (!decodeCustomId((resource.purchase_units as Array<{ custom_id?: string }> | undefined)?.[0]?.custom_id)) return null;
      return typeof resource.id === "string" ? syncPaypalOrder(resource.id) : null;
    case "PAYMENT.CAPTURE.COMPLETED": {
      if (!decodeCustomId(resource.custom_id)) return null;
      const orderId = resource.supplementary_data?.related_ids?.order_id;
      return orderId ? syncPaypalOrder(orderId) : null;
    }
    case "PAYMENT.CAPTURE.REFUNDED":
    case "PAYMENT.CAPTURE.REVERSED": {
      if (resource.custom_id !== undefined && !decodeCustomId(resource.custom_id)) return null;
      // A refund resource links "up" to its capture; the capture names the order.
      const captureHref = event.event_type === "PAYMENT.CAPTURE.REVERSED" ? `/v2/payments/captures/${resource.id}` : resource.links?.find((link) => link.rel === "up")?.href;
      if (!captureHref) return null;
      const path = captureHref.startsWith("http") ? new URL(captureHref).pathname : captureHref;
      const capture = await json<{ custom_id?: string; supplementary_data?: { related_ids?: { order_id?: string } } }>(await paypalFetch(path), "capture lookup");
      if (!decodeCustomId(capture.custom_id)) return null;
      const orderId = capture.supplementary_data?.related_ids?.order_id;
      if (!orderId) return null;
      const membership = await prisma.membership.findUnique({ where: { provider_providerRef: { provider: "PAYPAL", providerRef: orderId } } });
      return membership ? prisma.membership.update({ where: { id: membership.id }, data: { status: "REFUNDED" } }) : null;
    }
    default:
      return null;
  }
}

/** Events the SBGG+ PayPal webhook subscribes to (scripts/setup-plus-billing.ts). */
export const PAYPAL_WEBHOOK_EVENTS = [
  "BILLING.SUBSCRIPTION.ACTIVATED",
  "BILLING.SUBSCRIPTION.UPDATED",
  "BILLING.SUBSCRIPTION.CANCELLED",
  "BILLING.SUBSCRIPTION.SUSPENDED",
  "BILLING.SUBSCRIPTION.EXPIRED",
  "BILLING.SUBSCRIPTION.PAYMENT.FAILED",
  "PAYMENT.SALE.COMPLETED",
  "PAYMENT.SALE.REFUNDED",
  "CHECKOUT.ORDER.APPROVED",
  "PAYMENT.CAPTURE.COMPLETED",
  "PAYMENT.CAPTURE.REFUNDED",
  "PAYMENT.CAPTURE.REVERSED",
];
