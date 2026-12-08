import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  membershipFindUnique: vi.fn(),
  membershipFindMany: vi.fn(),
  membershipCreate: vi.fn(),
  membershipUpdate: vi.fn(),
  eventCreate: vi.fn(),
  eventUpdate: vi.fn(),
  eventFindUnique: vi.fn(),
  eventUpdateMany: vi.fn(),
  eventDeleteMany: vi.fn(),
  session: vi.fn(),
  env: {
    APP_URL: "https://superbowl.gg",
    STRIPE_SECRET_KEY: "sk_test_sbgg_unit",
    STRIPE_WEBHOOK_SECRET: "whsec_sbgg_unit",
    STRIPE_PRICE_PLUS_ANNUAL: "price_annual",
    STRIPE_PRICE_PLUS_LIFETIME: "price_lifetime",
    STRIPE_TAX_ENABLED: "false",
    PAYPAL_ENV: "sandbox",
    PAYPAL_CLIENT_ID: "client",
    PAYPAL_CLIENT_SECRET: "secret",
    PAYPAL_WEBHOOK_ID: "WH-1",
    PAYPAL_PLAN_PLUS_ANNUAL: "P-ANNUAL",
  } as Record<string, string | undefined>,
}));

vi.mock("@sbgg/db", () => ({
  prisma: {
    membership: { findUnique: mocks.membershipFindUnique, findMany: mocks.membershipFindMany, create: mocks.membershipCreate, update: mocks.membershipUpdate },
    billingEvent: { create: mocks.eventCreate, update: mocks.eventUpdate, findUnique: mocks.eventFindUnique, updateMany: mocks.eventUpdateMany, deleteMany: mocks.eventDeleteMany },
    user: { findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
  },
}));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => mocks.env }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));

import { entitles, pickMembership, upsertMembership, claimBillingEvent } from "@/lib/plus/membership";
import { handleStripeEvent, invoiceSubscriptionId, mapStripeStatus, subscriptionPeriodEnd } from "@/lib/plus/stripe";
import { decodeCustomId, encodeCustomId, handlePaypalEvent, mapPaypalStatus, type PaypalEvent } from "@/lib/plus/paypal";
import { POST as stripeWebhook } from "@/app/api/plus/stripe/webhook/route";
import { POST as checkout } from "@/app/api/plus/checkout/route";

const NOW = new Date("2026-12-08T12:00:00Z");
const DAY = 86_400_000;
type Row = Parameters<typeof pickMembership>[0][number];
function row(over: Partial<Row>): Row {
  return {
    id: "m1", userId: "u1", plan: "ANNUAL", status: "ACTIVE", provider: "STRIPE", providerRef: "sub_1", providerCustomerId: null,
    amountCents: 2999, currency: "usd", currentPeriodEnd: new Date(NOW.getTime() + 30 * DAY), cancelAtPeriodEnd: false, consentAt: null,
    createdAt: NOW, updatedAt: NOW, ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SBGG+ entitlement", () => {
  it("grants lifetime only while active", () => {
    expect(entitles(row({ plan: "LIFETIME", currentPeriodEnd: null }), NOW)).toBe(true);
    expect(entitles(row({ plan: "LIFETIME", status: "REFUNDED", currentPeriodEnd: null }), NOW)).toBe(false);
  });

  it("keeps annual access through the paid term, a short renewal grace and after cancelling", () => {
    expect(entitles(row({ currentPeriodEnd: new Date(NOW.getTime() - DAY) }), NOW)).toBe(true);
    expect(entitles(row({ currentPeriodEnd: new Date(NOW.getTime() - 4 * DAY) }), NOW)).toBe(false);
    expect(entitles(row({ status: "PAST_DUE", currentPeriodEnd: new Date(NOW.getTime() - 2 * DAY) }), NOW)).toBe(true);
    expect(entitles(row({ status: "CANCELED", currentPeriodEnd: new Date(NOW.getTime() + DAY) }), NOW)).toBe(true);
    expect(entitles(row({ status: "CANCELED", currentPeriodEnd: new Date(NOW.getTime() - DAY) }), NOW)).toBe(false);
    expect(entitles(row({ status: "PENDING" }), NOW)).toBe(false);
    expect(entitles(row({ status: "EXPIRED" }), NOW)).toBe(false);
    expect(entitles(row({ status: "REFUNDED" }), NOW)).toBe(false);
  });

  it("prefers lifetime, then the latest annual term", () => {
    const annual = row({ id: "a" });
    const lifetime = row({ id: "l", plan: "LIFETIME", currentPeriodEnd: null });
    expect(pickMembership([annual, lifetime], NOW).membership?.id).toBe("l");
    const later = row({ id: "b", currentPeriodEnd: new Date(NOW.getTime() + 200 * DAY) });
    expect(pickMembership([annual, later], NOW).membership?.id).toBe("b");
    const ended = pickMembership([row({ status: "EXPIRED" }), row({ id: "p", status: "PENDING" })], NOW);
    expect(ended).toMatchObject({ active: false, membership: { status: "EXPIRED" } });
  });

  it("never moves a refunded row back to active and refuses another account's reference", async () => {
    mocks.membershipFindUnique.mockResolvedValueOnce(row({ status: "REFUNDED" }));
    mocks.membershipUpdate.mockImplementationOnce(async ({ data }) => row(data));
    await upsertMembership({ userId: "u1", plan: "ANNUAL", provider: "STRIPE", providerRef: "sub_1", status: "ACTIVE" });
    expect(mocks.membershipUpdate.mock.calls[0]![0].data.status).toBe("REFUNDED");

    mocks.membershipFindUnique.mockResolvedValueOnce(row({ userId: "someone-else" }));
    await expect(upsertMembership({ userId: "u1", plan: "ANNUAL", provider: "STRIPE", providerRef: "sub_1", status: "ACTIVE" })).rejects.toThrow(/another account/);
  });

  it("claims each webhook event once", async () => {
    mocks.eventCreate.mockResolvedValueOnce({});
    expect(await claimBillingEvent("STRIPE", "evt_1", "x")).toBe("new");
    mocks.eventCreate.mockRejectedValueOnce(new Error("unique"));
    mocks.eventFindUnique.mockResolvedValueOnce({ id: "b", status: "completed" });
    expect(await claimBillingEvent("STRIPE", "evt_1", "x")).toBe("done");
    mocks.eventCreate.mockRejectedValueOnce(new Error("unique"));
    mocks.eventFindUnique.mockResolvedValueOnce({ id: "b", status: "processing" });
    mocks.eventUpdateMany.mockResolvedValueOnce({ count: 0 });
    expect(await claimBillingEvent("STRIPE", "evt_1", "x")).toBe("busy");
  });
});

describe("provider mapping", () => {
  it("maps Stripe and PayPal statuses", () => {
    expect(mapStripeStatus("active")).toBe("ACTIVE");
    expect(mapStripeStatus("past_due")).toBe("PAST_DUE");
    expect(mapStripeStatus("incomplete")).toBe("PENDING");
    expect(mapStripeStatus("canceled")).toBe("EXPIRED");
    expect(mapStripeStatus("unpaid")).toBe("EXPIRED");
    expect(mapPaypalStatus("ACTIVE")).toBe("ACTIVE");
    expect(mapPaypalStatus("SUSPENDED")).toBe("PAST_DUE");
    expect(mapPaypalStatus("CANCELLED")).toBe("CANCELED");
    expect(mapPaypalStatus("APPROVAL_PENDING")).toBe("PENDING");
  });

  it("reads subscription ids and period ends from new and old Stripe payloads", () => {
    expect(invoiceSubscriptionId({ parent: { subscription_details: { subscription: "sub_new" } } } as unknown as Stripe.Invoice)).toBe("sub_new");
    expect(invoiceSubscriptionId({ subscription: { id: "sub_old" } } as unknown as Stripe.Invoice)).toBe("sub_old");
    expect(invoiceSubscriptionId({} as Stripe.Invoice)).toBeNull();
    expect(subscriptionPeriodEnd({ items: { data: [{ current_period_end: 1_800_000_000 }] } } as unknown as Stripe.Subscription)?.getTime()).toBe(1_800_000_000_000);
    expect(subscriptionPeriodEnd({ current_period_end: 1_700_000_000, items: { data: [] } } as unknown as Stripe.Subscription)?.getTime()).toBe(1_700_000_000_000);
  });

  it("round-trips PayPal custom ids and rejects other brands", () => {
    const encoded = encodeCustomId({ userId: "user_123", plan: "LIFETIME", consentAt: new Date("2026-12-08T10:00:00Z") });
    expect(encoded.length).toBeLessThanOrEqual(127);
    expect(decodeCustomId(encoded)).toEqual({ userId: "user_123", plan: "LIFETIME", consentAt: new Date("2026-12-08T10:00:00Z") });
    expect(decodeCustomId("hostagentics:org_1:pro")).toBeNull();
    expect(decodeCustomId(`${encoded.split(":")[0]}:user:GOLD:1`)).toBeNull();
    expect(decodeCustomId(undefined)).toBeNull();
  });
});

describe("shared provider accounts", () => {
  it("ignores Stripe events of other brands without touching the database", async () => {
    const foreignCheckout = { id: "evt_a", type: "checkout.session.completed", data: { object: { metadata: { product: "hostagentics" }, mode: "subscription" } } };
    const foreignSubscription = { id: "evt_b", type: "customer.subscription.updated", data: { object: { id: "sub_x", metadata: {}, status: "active", items: { data: [] } } } };
    expect(await handleStripeEvent(foreignCheckout as unknown as Stripe.Event)).toBeNull();
    expect(await handleStripeEvent(foreignSubscription as unknown as Stripe.Event)).toBeNull();
    mocks.membershipFindUnique.mockResolvedValueOnce(null);
    expect(await handleStripeEvent({ id: "evt_c", type: "charge.refunded", data: { object: { payment_intent: "pi_x", refunded: true } } } as unknown as Stripe.Event)).toBeNull();
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("ignores PayPal events of other brands", async () => {
    const foreign = (event_type: string, resource: PaypalEvent["resource"]): PaypalEvent => ({ id: "WH-x", event_type, resource });
    expect(await handlePaypalEvent(foreign("BILLING.SUBSCRIPTION.CANCELLED", { id: "I-ABC", custom_id: "org_42" }))).toBeNull();
    expect(await handlePaypalEvent(foreign("PAYMENT.SALE.COMPLETED", { id: "S1", custom_id: "org_42", billing_agreement_id: "I-ABC" }))).toBeNull();
    expect(await handlePaypalEvent(foreign("PAYMENT.CAPTURE.COMPLETED", { id: "C1", custom_id: "invoice-9" }))).toBeNull();
    expect(await handlePaypalEvent(foreign("CHECKOUT.ORDER.APPROVED", { id: "O1", purchase_units: [{ custom_id: "invoice-9" }] }))).toBeNull();
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });
});

describe("Stripe webhook route", () => {
  const signed = (payload: string, secret = mocks.env.STRIPE_WEBHOOK_SECRET!) =>
    new Request("https://superbowl.gg/api/plus/stripe/webhook", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret }) },
    });

  it("rejects a bad signature", async () => {
    const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: {} } });
    const response = await stripeWebhook(signed(payload, "whsec_wrong"));
    expect(response.status).toBe(400);
    expect(mocks.eventCreate).not.toHaveBeenCalled();
  });

  it("accepts a signed foreign event and records it as processed", async () => {
    mocks.eventCreate.mockResolvedValueOnce({});
    mocks.eventUpdate.mockResolvedValueOnce({});
    const payload = JSON.stringify({ id: "evt_2", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_other", metadata: {}, status: "active", items: { data: [] } } } });
    const response = await stripeWebhook(signed(payload));
    expect(response.status).toBe(200);
    expect(mocks.eventUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "completed", membershipId: null }) }));
  });

  it("skips an event that was already processed", async () => {
    mocks.eventCreate.mockRejectedValueOnce(new Error("unique"));
    mocks.eventFindUnique.mockResolvedValueOnce({ id: "b", status: "completed" });
    const payload = JSON.stringify({ id: "evt_3", object: "event", type: "invoice.paid", data: { object: {} } });
    const response = await stripeWebhook(signed(payload));
    expect(response.status).toBe(200);
    expect(mocks.membershipFindUnique).not.toHaveBeenCalled();
  });
});

describe("checkout route", () => {
  const post = (body: unknown, origin = "https://superbowl.gg") =>
    new Request("https://superbowl.gg/api/plus/checkout", { method: "POST", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });

  it("rejects cross-site posts, guests and missing consent", async () => {
    expect((await checkout(post({ plan: "ANNUAL", provider: "stripe", consent: true }, "https://evil.example"))).status).toBe(403);
    mocks.session.mockResolvedValueOnce(null);
    expect((await checkout(post({ plan: "ANNUAL", provider: "stripe", consent: true }))).status).toBe(401);
    mocks.session.mockResolvedValueOnce({ user: { id: "u1", email: "fan@example.com", name: "Fan" } });
    expect((await checkout(post({ plan: "ANNUAL", provider: "stripe", consent: false }))).status).toBe(400);
  });

  it("does not sell a second membership to an active member", async () => {
    mocks.session.mockResolvedValueOnce({ user: { id: "u1", email: "fan@example.com", name: "Fan" } });
    mocks.membershipFindMany.mockResolvedValueOnce([row({ plan: "LIFETIME", currentPeriodEnd: null })]);
    const response = await checkout(post({ plan: "ANNUAL", provider: "paypal", consent: true }));
    expect(response.status).toBe(409);
  });
});
