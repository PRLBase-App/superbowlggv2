import { prisma, type Membership } from "@sbgg/db";
import { stripe, syncStripeSubscription } from "./stripe";
import { cancelPaypalSubscription, syncPaypalSubscription } from "./paypal";

/**
 * Follow-up after a membership changed. A member who upgrades from annual to lifetime must not be charged again,
 * so their annual renewal is switched off (they keep the paid term; lifetime covers everything after it).
 * Safe to call repeatedly: only renewing annual rows are touched.
 */
export async function afterMembershipChange(membership: Membership | null): Promise<void> {
  if (!membership || membership.plan !== "LIFETIME" || membership.status !== "ACTIVE") return;
  const renewing = await prisma.membership.findMany({
    where: { userId: membership.userId, plan: "ANNUAL", status: { in: ["ACTIVE", "PAST_DUE"] }, cancelAtPeriodEnd: false },
  });
  for (const row of renewing) {
    try {
      if (row.provider === "STRIPE") {
        await syncStripeSubscription(await stripe().subscriptions.update(row.providerRef, { cancel_at_period_end: true }));
      } else if (row.provider === "PAYPAL") {
        await cancelPaypalSubscription(row.providerRef);
        await syncPaypalSubscription(row.providerRef, row.userId);
      }
    } catch (error) {
      // Never fail the purchase that triggered this; a later call (webhook retry or success page) tries again.
      console.error("[plus] could not stop annual renewal after lifetime upgrade", { membershipId: row.id, error: error instanceof Error ? error.message : String(error) });
    }
  }
}
