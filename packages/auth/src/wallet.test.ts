import { describe, expect, it } from "vitest";
import { walletSignInMessage } from "./wallet";

describe("walletSignInMessage", () => {
  it("formats a domain-bound, non-trading EIP-4361 SIWE message", () => {
    const issuedAt = new Date("2026-12-04T00:00:00.000Z");
    const expiresAt = new Date("2026-12-04T00:05:00.000Z");
    const message = walletSignInMessage({
      checksumAddress: "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
      origin: "https://superbowl.gg",
      nonce: "0123456789abcdef0123456789abcdef0123",
      chainId: 137,
      issuedAt,
      expiresAt,
    });

    expect(message).toContain("superbowl.gg wants you to sign in with your Ethereum account:");
    expect(message).toContain("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    expect(message).toContain("does not authorize a trade");
    expect(message).toContain("URI: https://superbowl.gg");
    expect(message).toContain("Chain ID: 137");
    expect(message).toContain("Nonce: 0123456789abcdef0123456789abcdef0123");
    expect(message).toContain("Issued At: 2026-12-04T00:00:00.000Z");
    expect(message).toContain("Expiration Time: 2026-12-04T00:05:00.000Z");
  });
});
