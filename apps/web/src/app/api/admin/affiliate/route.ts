import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { parseGeoRestrictions } from "@sbgg/affiliate";
import { requireAdmin } from "@/lib/session";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const upsertSchema = z.object({
  partnerName: z.string().trim().min(2).max(100),
  partnerSlug: z.string().trim().regex(slugPattern, "Partner slug must be lowercase letters, numbers and hyphens").max(80),
  partnerWebsite: z.string().trim().url().max(300).optional().or(z.literal("")),
  clickIdParam: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,40}$/).optional().or(z.literal("")),
  offerSlug: z.string().trim().regex(slugPattern, "Offer slug must be lowercase letters, numbers and hyphens").max(80),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(500),
  destinationUrl: z.string().trim().url().max(2_000),
  promoCode: z.string().trim().max(80).optional().or(z.literal("")),
  category: z.enum(["SPORTSBOOK", "PARTNER_DEAL", "PROMO_CODE", "DIGITAL_REWARD", "MERCHANDISE"]),
  minimumAge: z.coerce.number().int().min(18).max(100).optional().nullable(),
  allowedCountries: z.array(z.string().trim().regex(/^[A-Za-z]{2}$/)).max(50).optional(),
  blockedRegions: z.array(z.string().trim().regex(/^[A-Za-z]{2}-[A-Za-z0-9]{1,6}$/)).max(100).optional(),
  approveAndActivate: z.boolean().optional(),
}).strict();

function assertSafeHttpsUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const session = await requireAdmin();
  const parsed = upsertSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid affiliate offer payload" }, { status: 400 });
  }
  const input = parsed.data;
  const dest = assertSafeHttpsUrl(input.destinationUrl);
  if (!dest) return NextResponse.json({ error: "Destination URL must be a credential-free HTTPS URL" }, { status: 400 });
  if (input.partnerWebsite && !assertSafeHttpsUrl(input.partnerWebsite)) {
    return NextResponse.json({ error: "Partner website must be a valid HTTPS URL" }, { status: 400 });
  }

  const allowedCountries = [...new Set((input.allowedCountries ?? []).map((c) => c.toUpperCase()))];
  const blockedRegions = [...new Set((input.blockedRegions ?? []).map((r) => r.toUpperCase()))];
  const geoObject = {
    ...(allowedCountries.length ? { allowedCountries } : {}),
    ...(blockedRegions.length ? { blockedRegions } : {}),
    ...(input.minimumAge ? { minimumAge: input.minimumAge } : {}),
  };
  const geoJson = Object.keys(geoObject).length ? JSON.stringify(geoObject) : null;
  if (geoJson && parseGeoRestrictions(geoJson)?.invalid) {
    return NextResponse.json({ error: "Invalid geo restriction rules" }, { status: 400 });
  }

  if (input.approveAndActivate) {
    if (session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Super-admin role is required to approve and activate partner offers" }, { status: 403 });
    }
    if (input.category === "SPORTSBOOK" && ((input.minimumAge ?? 0) < 21 || allowedCountries.length === 0)) {
      return NextResponse.json({ error: "Sportsbook offers require minimumAge 21+ and an explicit country allowlist (e.g. US)" }, { status: 409 });
    }
  }

  const now = new Date();
  const ipAddress = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  const result = await prisma.$transaction(async (tx) => {
    const partner = await tx.affiliatePartner.upsert({
      where: { slug: input.partnerSlug },
      update: {
        name: input.partnerName,
        website: input.partnerWebsite || undefined,
        clickIdParam: input.clickIdParam || null,
        active: true,
        ...(input.approveAndActivate ? { approvedAt: now } : {}),
      },
      create: {
        name: input.partnerName,
        slug: input.partnerSlug,
        website: input.partnerWebsite || null,
        clickIdParam: input.clickIdParam || null,
        active: true,
        approvedAt: input.approveAndActivate ? now : null,
      },
    });

    const offer = await tx.affiliateOffer.upsert({
      where: { slug: input.offerSlug },
      update: {
        partnerId: partner.id,
        title: input.title,
        description: input.description,
        category: input.category,
        destinationUrl: dest.toString(),
        promoCode: input.promoCode || null,
        minimumAge: input.minimumAge ?? null,
        geoRestrictions: geoJson,
        ...(input.approveAndActivate ? { status: "ACTIVE" } : {}),
      },
      create: {
        partnerId: partner.id,
        slug: input.offerSlug,
        title: input.title,
        description: input.description,
        category: input.category,
        destinationUrl: dest.toString(),
        promoCode: input.promoCode || null,
        minimumAge: input.minimumAge ?? null,
        geoRestrictions: geoJson,
        status: input.approveAndActivate ? "ACTIVE" : "DRAFT",
      },
    });

    if (input.approveAndActivate) {
      await tx.featureFlag.upsert({
        where: { key: "affiliate" },
        update: { enabled: true },
        create: { key: "affiliate", enabled: true, description: "Enable geo-compliant affiliate offers and /go redirects" },
      });
    }

    await tx.adminAuditLog.create({
      data: {
        adminId: session.user.id,
        action: input.approveAndActivate ? "affiliate.upsertAndActivate" : "affiliate.upsertDraft",
        entityType: "AffiliateOffer",
        entityId: offer.id,
        details: { partnerSlug: partner.slug, offerSlug: offer.slug, category: offer.category, allowedCountries, blockedRegions },
        ipAddress,
      },
    });

    return { partnerId: partner.id, offerId: offer.id, slug: offer.slug, status: offer.status };
  });

  return NextResponse.json({ ok: true, ...result }, { status: 201 });
}
