import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export type TradingProvider = "POLYMARKET" | "DFLOW";
export type GeoEvidence = { country: string; region: string; observedAt: number };

/** Auto-discovery evidence must still match the owned schedule before a quote or submission. */
export function managedMappingCurrent(evidence: unknown, game: { scheduledAt: Date; homeTeam: { name: string }; awayTeam: { name: string } }, now = Date.now()): boolean {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) return true; // Operator-reviewed legacy mapping.
  const value = evidence as Record<string, unknown>;
  if (value.source !== "polymarket-gamma-nfl-moneyline-v1") return true;
  const observed = typeof value.observedAt === "string" ? Date.parse(value.observedAt) : NaN;
  return Number.isFinite(observed) && now - observed <= 30 * 60_000 && observed <= now + 60_000 && value.gameKickoff === game.scheduledAt.toISOString() && value.homeTeam === game.homeTeam.name && value.awayTeam === game.awayTeam.name;
}

// Conservative new-position policy, re-checked against docs.polymarket.com geoblock list on 2026-12-01
// (added AR, SI). Live provider checks are also mandatory.
const polyNoNewPositions = new Set("IR SY CU KP AR AU BY BE BI BR CF CD ET FR DE IQ IT LB LY MM NZ NI PL RU SG SO SK SI SS SD TW TH GB US UM VE YE ZW IE JP MT NL KR".split(" "));
const canadaNoNewPositions = new Set(["BC", "ON", "AB", "QC"]);

export function trustedGeo(request: Request, secret = process.env.TRADING_GEO_HMAC_KEY, now = Date.now()): GeoEvidence | null {
  try {
    if (!secret || Buffer.from(secret, "base64").length !== 32) return null;
    const encoded = request.headers.get("x-trading-geo");
    const signature = request.headers.get("x-trading-geo-signature");
    if (!encoded || encoded.length > 800 || !signature || !/^[0-9a-f]{64}$/.test(signature)) return null;
    const message = `${request.method}\n${new URL(request.url).pathname}\n${request.headers.get("idempotency-key") || ""}\n${encoded}`;
    const expected = createHmac("sha256", Buffer.from(secret, "base64")).update(message).digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return null;
    const geo = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Record<string, unknown>;
    if (typeof geo.ip !== "string" || !isIP(geo.ip) || typeof geo.country !== "string" || !/^[A-Z]{2}$/.test(geo.country)) return null;
    if (typeof geo.region !== "string" || !/^[A-Z0-9-]{0,12}$/.test(geo.region)) return null;
    if (typeof geo.timestamp !== "number" || !Number.isSafeInteger(geo.timestamp) || Math.abs(now - geo.timestamp) > 30_000) return null;
    return { country: geo.country, region: geo.region, observedAt: geo.timestamp };
  } catch { return null; }
}

export function jurisdictionAllowed(provider: TradingProvider, geo: GeoEvidence | null, countries: string | undefined): boolean {
  if (!geo || !countries || !/^[A-Z]{2}$/.test(geo.country) || ["XX", "ZZ", "AA"].includes(geo.country)) return false;
  const allowed = countries.split(",").map((value) => value.trim());
  // A public Polymarket rollout may cover every provider-permitted country. It
  // never overrides the restrictions below or the live provider response.
  const global = provider === "POLYMARKET" && countries === "*";
  if (!global && (!allowed.length || allowed.some((value) => !/^[A-Z]{2}$/.test(value)) || !allowed.includes(geo.country))) return false;
  if (provider === "POLYMARKET") {
    if (polyNoNewPositions.has(geo.country)) return false;
    if (geo.country === "CA" && (!geo.region || canadaNoNewPositions.has(geo.region.replace(/^CA-/, "")))) return false;
    if (geo.country === "UA" && (!geo.region || ["43", "14", "09"].includes(geo.region.replace(/^UA-/, "")))) return false;
  }
  return true;
}

export function providerGeoAllows(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const value = raw as Record<string, unknown>;
  return value.blocked === false && typeof value.country === "string" && /^[A-Z]{2}$/.test(value.country) && typeof value.ip === "string" && Boolean(isIP(value.ip));
}

export function ownerTestActivated(provider: TradingProvider, address: string): boolean {
  const reference = process.env[`TRADING_${provider}_OWNER_TEST_REFERENCE`];
  const addresses = process.env[`TRADING_${provider}_APPROVED_WALLETS`]?.split(",").map((value) => value.trim());
  // Controlled launch: only explicitly approved wallets, even if someone enables the DB flag.
  return Boolean(reference && /^[A-Za-z0-9_-]{12,100}$/.test(reference) && addresses?.some((value) => provider === "POLYMARKET" ? value.toLowerCase() === address.toLowerCase() : value === address));
}

export function rolloutMode(provider: TradingProvider): "PUBLIC" | "PILOT" | "DISABLED" {
  const mode = process.env[`TRADING_${provider}_ROLLOUT`];
  if (mode === "PUBLIC") return "PUBLIC";
  if (!mode || mode === "PILOT") return "PILOT";
  return "DISABLED";
}

/** Rollout approval is not a wallet signature, KYC evidence or an instruction to spend. */
export function rolloutAllowsOrders(provider: TradingProvider, address: string): boolean {
  const mode = rolloutMode(provider);
  return mode === "PUBLIC" || mode === "PILOT" && ownerTestActivated(provider, address);
}
