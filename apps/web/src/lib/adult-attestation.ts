import { createHmac, timingSafeEqual } from "node:crypto";

export const ADULT_ATTESTATION_COOKIE = "sbgg_adult_attestation";
const TOKEN_VERSION = "v1";

function signature(expiresAt: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${TOKEN_VERSION}:21+:${expiresAt}`)
    .digest("base64url");
}

export function createAdultAttestation(secret: string, expiresAt: number): string {
  return `${TOKEN_VERSION}.${expiresAt}.${signature(expiresAt, secret)}`;
}

export function verifyAdultAttestation(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token) return false;
  const [version, rawExpiry, supplied] = token.split(".");
  const expiresAt = Number(rawExpiry);
  if (version !== TOKEN_VERSION || !Number.isSafeInteger(expiresAt) || expiresAt <= now || !supplied) return false;
  const expected = signature(expiresAt, secret);
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
