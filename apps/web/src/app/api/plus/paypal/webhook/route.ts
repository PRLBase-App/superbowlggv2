import { NextResponse } from "next/server";
import { claimBillingEvent, completeBillingEvent, releaseBillingEvent } from "@/lib/plus/membership";
import { afterMembershipChange } from "@/lib/plus/lifecycle";
import { handlePaypalEvent, paypalConfigured, verifyPaypalWebhook, type PaypalEvent } from "@/lib/plus/paypal";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!paypalConfigured()) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  const event = (await request.json().catch(() => null)) as PaypalEvent | null;
  if (!event?.id || !event.event_type) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  if (!(await verifyPaypalWebhook(request.headers, event))) return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  const claim = await claimBillingEvent("PAYPAL", event.id, event.event_type);
  if (claim === "done") return NextResponse.json({ received: true });
  if (claim === "busy") return NextResponse.json({ received: false }, { status: 409 });
  try {
    const membership = await handlePaypalEvent(event);
    await afterMembershipChange(membership);
    await completeBillingEvent("PAYPAL", event.id, { userId: membership?.userId, membershipId: membership?.id });
    return NextResponse.json({ received: true });
  } catch (error) {
    await releaseBillingEvent("PAYPAL", event.id);
    console.error("[plus] paypal webhook failed", { eventId: event.id, type: event.event_type, error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
