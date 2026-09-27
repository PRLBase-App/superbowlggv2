import { describe, expect, it } from "vitest";
import { createAdultAttestation, verifyAdultAttestation } from "@/lib/adult-attestation";

describe("adult attestation token", () => {
  const secret = "test-secret-that-is-at-least-thirty-two-characters";
  it("accepts an unmodified token before expiry", () => {
    const now = Date.UTC(2026, 8, 27);
    expect(verifyAdultAttestation(createAdultAttestation(secret, now + 60_000), secret, now)).toBe(true);
  });
  it("rejects expired and tampered tokens", () => {
    const now = Date.UTC(2026, 8, 27);
    const token = createAdultAttestation(secret, now + 60_000);
    expect(verifyAdultAttestation(token, secret, now + 60_001)).toBe(false);
    expect(verifyAdultAttestation(`${token}x`, secret, now)).toBe(false);
  });
});
