import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { getPlusStatus } from "@/lib/plus/membership";
import { createStripeCheckout, stripeConfigured } from "@/lib/plus/stripe";
import { createPaypalOrder, createPaypalSubscription, paypalConfigured } from "@/lib/plus/paypal";
import { appUrl, sameOrigin } from "@/lib/plus/http";
import { DEFAULT_LOCALE, LOCALES } from "@/i18n/config";

const bodySchema = z.object({
  plan: z.enum(["ANNUAL", "LIFETIME"]),
  provider: z.enum(["stripe", "paypal"]),
  /** Immediate access and loss of the EU withdrawal right for digital content must be accepted explicitly. */
  consent: z.literal(true),
  /** Language of the page the checkout started from; the return pages use it. */
  locale: z.enum(LOCALES).optional(),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in to join SBGG+", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a plan and accept the terms", code: "INVALID_REQUEST" }, { status: 400 });
  const { plan, provider, locale } = parsed.data;
  // Provider return URLs only; the origin always comes from APP_URL.
  const returnBase = `${appUrl()}${locale && locale !== DEFAULT_LOCALE ? `/${locale}` : ""}`;

  const status = await getPlusStatus(session.user.id);
  if (status.active && (status.membership?.plan === "LIFETIME" || plan === "ANNUAL")) {
    return NextResponse.json({ error: "You already have SBGG+", code: "ALREADY_MEMBER" }, { status: 409 });
  }
  const user = { id: session.user.id, email: session.user.email, name: session.user.name };
  const consentAt = new Date();
  try {
    if (provider === "stripe") {
      if (!stripeConfigured()) return NextResponse.json({ error: "Card payments are not available yet", code: "NOT_CONFIGURED" }, { status: 503 });
      return NextResponse.json({ url: await createStripeCheckout({ user, plan, consentAt, appUrl: returnBase }) });
    }
    if (!paypalConfigured()) return NextResponse.json({ error: "PayPal is not available yet", code: "NOT_CONFIGURED" }, { status: 503 });
    const url = plan === "ANNUAL"
      ? await createPaypalSubscription({ user, consentAt, appUrl: returnBase })
      : await createPaypalOrder({ user, consentAt, appUrl: returnBase });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[plus] checkout failed", { provider, plan, error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ error: "Checkout could not be started. Please try again.", code: "CHECKOUT_FAILED" }, { status: 502 });
  }
}
