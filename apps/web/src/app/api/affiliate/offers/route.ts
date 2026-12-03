import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { filterOffersForVisitor } from "@/lib/affiliate-offers";

export const dynamic = "force-dynamic";

/**
 * Anonymous visitor-geo-filtered active affiliate offers.
 * Never cached at the edge (nginx/Cloudflare bypass `/api/*`) so US state rules apply per visitor.
 * Destination URLs are intentionally omitted: all clicks route through `/go/[slug]` for geo/age/click logging.
 */
export async function GET(request: Request) {
  const country = (
    request.headers.get("cf-ipcountry")
    ?? request.headers.get("x-vercel-ip-country")
    ?? request.headers.get("x-country-code")
    ?? ""
  ).trim().toUpperCase() || null;

  const regionCode = (
    request.headers.get("cf-region-code")
    ?? request.headers.get("x-vercel-ip-country-region")
    ?? ""
  ).trim().toUpperCase() || null;

  const flag = await prisma.featureFlag.findUnique({ where: { key: "affiliate" }, select: { enabled: true } });
  if (!flag?.enabled) {
    return NextResponse.json(
      { country, region: country && regionCode ? `${country}-${regionCode}` : null, offers: [] },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const now = new Date();
  const rows = await prisma.affiliateOffer.findMany({
    where: {
      status: "ACTIVE",
      partner: { active: true, approvedAt: { not: null } },
      AND: [
        { OR: [{ startAt: null }, { startAt: { lte: now } }] },
        { OR: [{ endAt: null }, { endAt: { gte: now } }] },
      ],
    },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      promoCode: true,
      category: true,
      minimumAge: true,
      geoRestrictions: true,
      partner: { select: { name: true, slug: true, website: true } },
    },
    orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    take: 24,
  });

  const offers = filterOffersForVisitor(rows, { country, region: regionCode });

  return NextResponse.json(
    { country, region: country && regionCode ? `${country}-${regionCode}` : null, offers },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
