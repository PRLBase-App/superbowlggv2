import { cache } from "react";
import { PLUS_PRICE_CENTS } from "./prices";
import { prisma, type BillingProvider, type Membership, type MembershipPlan, type MembershipStatus, type Prisma } from "@sbgg/db";

export { PLUS_PRICE_CENTS } from "./prices";

/** Renewals can land a little after the paid term ends; keep access meanwhile. */
const RENEWAL_GRACE_MS = 3 * 86_400_000;

type EntitlementFields = Pick<Membership, "plan" | "status" | "currentPeriodEnd">;

/** Whether one membership row grants SBGG+ right now. */
export function entitles(membership: EntitlementFields, now = new Date()): boolean {
  if (membership.plan === "LIFETIME") return membership.status === "ACTIVE";
  const end = membership.currentPeriodEnd?.getTime();
  if (!end) return false;
  if (membership.status === "ACTIVE" || membership.status === "PAST_DUE") return end + RENEWAL_GRACE_MS > now.getTime();
  if (membership.status === "CANCELED") return end > now.getTime();
  return false;
}

export interface PlusStatus {
  active: boolean;
  /** The membership that grants access (lifetime first, then the latest annual term), or the latest one. */
  membership: Membership | null;
}

/** Pick the row that decides access: lifetime beats annual, later terms beat earlier ones. */
export function pickMembership(rows: Membership[], now = new Date()): PlusStatus {
  const granting = rows.filter((row) => entitles(row, now)).sort((a, b) =>
    (a.plan === "LIFETIME" ? 0 : 1) - (b.plan === "LIFETIME" ? 0 : 1)
    || (b.currentPeriodEnd?.getTime() ?? 0) - (a.currentPeriodEnd?.getTime() ?? 0));
  if (granting[0]) return { active: true, membership: granting[0] };
  const latest = [...rows].filter((row) => row.status !== "PENDING").sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
  return { active: false, membership: latest ?? null };
}

/** SBGG+ status for a user, read fresh from the database. */
export async function loadPlusStatus(userId: string | null | undefined): Promise<PlusStatus> {
  if (!userId) return { active: false, membership: null };
  const rows = await prisma.membership.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 20 });
  return pickMembership(rows);
}

/** SBGG+ status for a user, cached per request (layout, header and page share one query). */
export const getPlusStatus = cache(loadPlusStatus);

export interface MembershipUpdate {
  userId: string;
  plan: MembershipPlan;
  provider: BillingProvider;
  providerRef: string;
  status: MembershipStatus;
  amountCents?: number;
  currency?: string;
  providerCustomerId?: string | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
  consentAt?: Date | null;
}

/** Create or update the row for one provider object. Never moves a REFUNDED row back to active. */
export async function upsertMembership(update: MembershipUpdate): Promise<Membership> {
  const existing = await prisma.membership.findUnique({ where: { provider_providerRef: { provider: update.provider, providerRef: update.providerRef } } });
  if (existing && existing.userId !== update.userId) throw new Error("Billing reference belongs to another account.");
  const status: MembershipStatus = existing?.status === "REFUNDED" ? "REFUNDED" : update.status;
  const data: Prisma.MembershipUncheckedUpdateInput = { plan: update.plan, status };
  if (update.amountCents != null) data.amountCents = update.amountCents;
  if (update.currency) data.currency = update.currency.toLowerCase();
  if (update.providerCustomerId !== undefined) data.providerCustomerId = update.providerCustomerId;
  if (update.currentPeriodEnd !== undefined) data.currentPeriodEnd = update.currentPeriodEnd;
  if (update.cancelAtPeriodEnd !== undefined) data.cancelAtPeriodEnd = update.cancelAtPeriodEnd;
  if (update.consentAt && !existing?.consentAt) data.consentAt = update.consentAt;
  if (existing) return prisma.membership.update({ where: { id: existing.id }, data });
  const create: Prisma.MembershipUncheckedCreateInput = {
    userId: update.userId,
    provider: update.provider,
    providerRef: update.providerRef,
    plan: update.plan,
    status,
    amountCents: update.amountCents ?? PLUS_PRICE_CENTS[update.plan],
    currency: (update.currency ?? "usd").toLowerCase(),
    providerCustomerId: update.providerCustomerId ?? null,
    currentPeriodEnd: update.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: update.cancelAtPeriodEnd ?? false,
    consentAt: update.consentAt ?? null,
  };
  return prisma.membership.create({ data: create });
}

/**
 * Replay protection for provider webhooks. Returns "new" when this call owns the event, "done" when it was already
 * processed, and "busy" while another delivery is processing it (the provider retries later).
 */
export async function claimBillingEvent(provider: BillingProvider, eventId: string, type: string): Promise<"new" | "done" | "busy"> {
  try {
    await prisma.billingEvent.create({ data: { provider, eventId, type } });
    return "new";
  } catch {
    const existing = await prisma.billingEvent.findUnique({ where: { provider_eventId: { provider, eventId } } });
    if (!existing) return "busy";
    if (existing.status === "completed") return "done";
    // Reclaim a delivery that crashed mid-way more than ten minutes ago.
    const reclaimed = await prisma.billingEvent.updateMany({
      where: { id: existing.id, status: "processing", processedAt: { lt: new Date(Date.now() - 10 * 60_000) } },
      data: { processedAt: new Date() },
    });
    return reclaimed.count ? "new" : "busy";
  }
}

export async function completeBillingEvent(provider: BillingProvider, eventId: string, link: { userId?: string | null; membershipId?: string | null } = {}) {
  await prisma.billingEvent.update({
    where: { provider_eventId: { provider, eventId } },
    data: { status: "completed", processedAt: new Date(), userId: link.userId ?? null, membershipId: link.membershipId ?? null },
  });
}

/** Let the provider retry an event whose handling failed. */
export async function releaseBillingEvent(provider: BillingProvider, eventId: string) {
  await prisma.billingEvent.deleteMany({ where: { provider, eventId, status: "processing" } });
}
