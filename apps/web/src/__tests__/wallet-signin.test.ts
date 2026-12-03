import { describe, expect, it } from "vitest";
import { getAddress, Wallet } from "ethers";
import { walletSignInMessage } from "@sbgg/auth";
import { normalizeWalletAddress, verifyWalletChallenge } from "@/lib/wallet-link";

describe("1-step wallet sign-in signature verification", () => {
  it("accepts a genuine owner signature and rejects other signers or tampered messages", async () => {
    const owner = Wallet.createRandom();
    const attacker = Wallet.createRandom();
    const normalized = normalizeWalletAddress("EVM", owner.address);
    expect(normalized).toBe(owner.address.toLowerCase());

    const message = walletSignInMessage({
      checksumAddress: getAddress(normalized!),
      origin: "https://superbowl.gg",
      nonce: "aabbccddeeff00112233445566778899aabb",
      chainId: 137,
      issuedAt: new Date("2026-12-04T00:00:00.000Z"),
      expiresAt: new Date("2026-12-04T00:05:00.000Z"),
    });

    const ownerSig = await owner.signMessage(message);
    const attackerSig = await attacker.signMessage(message);

    expect(verifyWalletChallenge("EVM", normalized!, message, ownerSig)).toBe(true);
    expect(verifyWalletChallenge("EVM", normalized!, message, attackerSig)).toBe(false);
    expect(verifyWalletChallenge("EVM", normalized!, `${message}\nExtra`, ownerSig)).toBe(false);
  });
});
