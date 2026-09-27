import { NextResponse } from "next/server";
import { recordAffiliateClick } from "@sbgg/affiliate";
import { getSessionUser } from "@/lib/session";
import { env } from "@sbgg/core";
import { cookies } from "next/headers";
import { ADULT_ATTESTATION_COOKIE, verifyAdultAttestation } from "@/lib/adult-attestation";

/**
 * /go/[slug] — affiliate redirect. Records the click (with geo/utm/device),
 * then 302s to the partner destination. Geo-blocked offers get a notice page.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const user = await getSessionUser();
  const configuration = env();
  const cookieStore = await cookies();
  const adultAttested = verifyAdultAttestation(cookieStore.get(ADULT_ATTESTATION_COOKIE)?.value, configuration.AUTH_SECRET);
  const value = (name: string, max = 120) => url.searchParams.get(name)?.slice(0, max) || undefined;
  const placementKey = value("p", 80);

  const country = req.headers.get("cf-ipcountry")
    ?? req.headers.get("x-vercel-ip-country")
    ?? req.headers.get("x-country-code")
    ?? undefined;
  const regionCode = req.headers.get("cf-region-code") ?? req.headers.get("x-vercel-ip-country-region") ?? undefined;
  const result = await recordAffiliateClick({
    offerSlug: slug,
    visitor: { country, region: country && regionCode ? `${country}-${regionCode}` : undefined, age: adultAttested ? 21 : null },
    userId: user?.id,
    sessionId: value("s"),
    referrer: req.headers.get("referer") ?? undefined,
    utm: {
      source: value("utm_source"),
      medium: value("utm_medium"),
      campaign: value("utm_campaign"),
    },
    device: /mobile|android|iphone/i.test(req.headers.get("user-agent") ?? "") ? "mobile" : "desktop",
    placementKey: placementKey && /^[a-z0-9_-]+$/i.test(placementKey) ? placementKey : undefined,
  });

  if (!result) {
    return NextResponse.redirect(new URL("/marketplace", configuration.APP_URL), 302);
  }
  if (!result.allowed) {
    if (!adultAttested && /age|must be/i.test(result.reason ?? "")) {
      const ageCheck = new URL(`/offer-age-check/${slug}`, configuration.APP_URL);
      if (placementKey) ageCheck.searchParams.set("p", placementKey);
      return NextResponse.redirect(ageCheck, 302);
    }
    // geo-restricted: show notice instead of redirecting
    const notice = new URL("/offer-restricted", configuration.APP_URL);
    notice.searchParams.set("offer", slug);
    notice.searchParams.set("reason", result.reason ?? "restricted");
    return NextResponse.redirect(notice, 302);
  }
  return NextResponse.redirect(result.destinationUrl, 302);
}
