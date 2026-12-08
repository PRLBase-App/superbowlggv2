/** SBGG+ entitlement rules, shared by the web app and the worker (alert limits). */

/** Renewals can land a little after the paid term ends; keep access meanwhile. */
export const RENEWAL_GRACE_MS = 3 * 86_400_000;

export interface EntitlementFields {
  plan: "ANNUAL" | "LIFETIME";
  status: "PENDING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED" | "REFUNDED";
  currentPeriodEnd: Date | null;
}

/** Whether one membership row grants SBGG+ right now. */
export function entitles(membership: EntitlementFields, now = new Date()): boolean {
  if (membership.plan === "LIFETIME") return membership.status === "ACTIVE";
  const end = membership.currentPeriodEnd?.getTime();
  if (!end) return false;
  if (membership.status === "ACTIVE" || membership.status === "PAST_DUE") return end + RENEWAL_GRACE_MS > now.getTime();
  if (membership.status === "CANCELED") return end > now.getTime();
  return false;
}
