import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { env } from "@sbgg/core";
import { claimBillingEvent, completeBillingEvent, releaseBillingEvent } from "@/lib/plus/membership";
import { afterMembershipChange } from "@/lib/plus/lifecycle";
import { handleStripeEvent, stripe } from "@/lib/plus/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = env().STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !env().STRIPE_SECRET_KEY || !signature) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  // Stripe signs the exact bytes, so read the raw body before any parsing.
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  const claim = await claimBillingEvent("STRIPE", event.id, event.type);
  if (claim === "done") return NextResponse.json({ received: true });
  if (claim === "busy") return NextResponse.json({ received: false }, { status: 409 });
  try {
    const membership = await handleStripeEvent(event);
    await afterMembershipChange(membership);
    await completeBillingEvent("STRIPE", event.id, { userId: membership?.userId, membershipId: membership?.id });
    return NextResponse.json({ received: true });
  } catch (error) {
    await releaseBillingEvent("STRIPE", event.id);
    console.error("[plus] stripe webhook failed", { eventId: event.id, type: event.type, error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
