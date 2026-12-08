import { randomBytes } from "node:crypto";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { EMBED_LICENSE_KEY, MAX_LICENSE_DOMAINS, normalizeLicenseDomain, parseEmbedAccent } from "@/lib/embed";
import { getPlusStatus } from "@/lib/plus/membership";

export interface EmbedLicense {
  domains: string[];
  accent: string | null;
}

/** License behind a `?key=` in an embed URL; only while the owner is an SBGG+ member and has a domain set. */
export const getEmbedLicense = cache(async (key: string | undefined): Promise<EmbedLicense | null> => {
  if (!key || !EMBED_LICENSE_KEY.test(key)) return null;
  const license = await prisma.widgetLicense.findUnique({ where: { key }, select: { userId: true, domains: true, accent: true } });
  if (!license?.domains.length) return null;
  if (!(await getPlusStatus(license.userId)).active) return null;
  return { domains: license.domains, accent: parseEmbedAccent(license.accent) };
});

export async function getOwnWidgetLicense(userId: string) {
  return prisma.widgetLicense.findUnique({ where: { userId }, select: { key: true, domains: true, accent: true } });
}

export type LicenseInput = { domains: string[]; accent: string | null };

/** Normalizes the settings form; returns the first entry that cannot be licensed. */
export function parseLicenseInput(input: LicenseInput): { ok: true; domains: string[]; accent: string | null } | { ok: false; invalid: string } {
  const domains: string[] = [];
  for (const entry of input.domains) {
    if (!entry.trim()) continue;
    const domain = normalizeLicenseDomain(entry);
    if (!domain) return { ok: false, invalid: entry.trim().slice(0, 80) };
    if (!domains.includes(domain)) domains.push(domain);
  }
  if (domains.length > MAX_LICENSE_DOMAINS) return { ok: false, invalid: domains[MAX_LICENSE_DOMAINS]! };
  if (input.accent !== null && !parseEmbedAccent(input.accent)) return { ok: false, invalid: input.accent };
  return { ok: true, domains, accent: parseEmbedAccent(input.accent) };
}

export function newLicenseKey(): string {
  return randomBytes(12).toString("base64url");
}

export async function saveWidgetLicense(userId: string, domains: string[], accent: string | null) {
  return prisma.widgetLicense.upsert({
    where: { userId },
    create: { userId, key: newLicenseKey(), domains, accent },
    update: { domains, accent },
    select: { key: true, domains: true, accent: true },
  });
}
