import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { getPlusStatus } from "@/lib/plus/membership";
import { stripe, syncStripeSubscription } from "@/lib/plus/stripe";
import { cancelPaypalSubscription, syncPaypalSubscription } from "@/lib/plus/paypal";
import { appUrl, sameOrigin } from "@/lib/plus/http";

const bodySchema = z.object({ action: z.enum(["cancel", "resume", "portal"]) });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Not authenticated", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown action", code: "INVALID_REQUEST" }, { status: 400 });
  const { action } = parsed.data;
  const { membership } = await getPlusStatus(session.user.id);

  try {
    if (action === "portal") {
      const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { stripeCustomerId: true } });
      if (!user?.stripeCustomerId) return NextResponse.json({ error: "No card billing account yet", code: "NO_CUSTOMER" }, { status: 409 });
      const configuration = env().STRIPE_PORTAL_CONFIGURATION_ID;
      const portal = await stripe().billingPortal.sessions.create({ customer: user.stripeCustomerId, return_url: `${appUrl()}/settings#membership`, ...(configuration ? { configuration } : {}) });
      return NextResponse.json({ url: portal.url });
    }
    if (!membership || membership.plan !== "ANNUAL" || membership.userId !== session.user.id) {
      return NextResponse.json({ error: "No renewing membership", code: "NO_SUBSCRIPTION" }, { status: 409 });
    }
    if (membership.provider === "STRIPE") {
      const updated = await stripe().subscriptions.update(membership.providerRef, { cancel_at_period_end: action === "cancel" });
      await syncStripeSubscription(updated);
      return NextResponse.json({ ok: true });
    }
    if (membership.provider === "PAYPAL") {
      if (action === "resume") return NextResponse.json({ error: "A cancelled PayPal subscription cannot be resumed. Join again when your term ends.", code: "PAYPAL_NO_RESUME" }, { status: 409 });
      await cancelPaypalSubscription(membership.providerRef);
      await syncPaypalSubscription(membership.providerRef, session.user.id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "This membership is managed by support", code: "MANUAL" }, { status: 409 });
  } catch (error) {
    console.error("[plus] manage failed", { action, error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ error: "That did not work. Please try again.", code: "MANAGE_FAILED" }, { status: 502 });
  }
}
