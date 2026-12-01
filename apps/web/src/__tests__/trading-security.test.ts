import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { Wallet as EvmWallet } from "ethers";
import { Keypair, SystemProgram, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { payloadHash, sealCredentials, openCredentials } from "@/lib/trading/crypto";
import { trustedGeo, jurisdictionAllowed, providerGeoAllows, ownerTestActivated, rolloutAllowsOrders, rolloutMode, managedMappingCurrent } from "@/lib/trading/policy";
import { polyAuthPayload, polySignedOrder, priceBound, maximumPolyFeeMicros, verifiesTypedSignature } from "@/lib/trading/polymarket-order";
import { transactionMessageHash, validateSignedDflow, validateDflowTransaction, type DflowPrepared } from "@/lib/trading/dflow-transaction";
import type { TypedDataPayload } from "@polymarket/client";

// Synthetic cryptographic/adversarial fixtures ONLY. No provider order is sent by this suite.
const secret = Buffer.alloc(32, 7).toString("base64");
const now = 1_800_000_000_000;

function geoRequest(country = "ES", region = "", timestamp = now, path = "/api/trading/polymarket/quote", key = "0123456789abcdef") {
  const encoded = Buffer.from(JSON.stringify({ ip: "198.51.100.23", country, region, timestamp })).toString("base64url");
  const signature = createHmac("sha256", Buffer.from(secret, "base64")).update(`POST\n${path}\n${key}\n${encoded}`).digest("hex");
  return new Request(`https://superbowl.gg${path}`, { method: "POST", headers: { "x-trading-geo": encoded, "x-trading-geo-signature": signature, "idempotency-key": key } });
}

afterEach(() => vi.unstubAllEnvs());

describe("Trading credential isolation", () => {
  it("encrypts with random IVs and binds the envelope to the exact account/provider", () => {
    const value = { key: "test-api-key", secret: "test-only", passphrase: "test" };
    const first = sealCredentials(value, "u1:wallet1:POLYMARKET", secret);
    expect(first).not.toContain("test-api-key");
    expect(first).not.toEqual(sealCredentials(value, "u1:wallet1:POLYMARKET", secret));
    expect(openCredentials(first, "u1:wallet1:POLYMARKET", secret)).toEqual(value);
    expect(() => openCredentials(first, "u2:wallet1:POLYMARKET", secret)).toThrow();
    expect(() => openCredentials(first, "u1:wallet1:DFLOW", secret)).toThrow();
  });
  it("rejects an absent key and tampered ciphertext", () => {
    vi.stubEnv("TRADING_CREDENTIALS_KEY", "");
    expect(() => sealCredentials({}, "context")).toThrow();
    const parts = sealCredentials({}, "context", secret).split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => openCredentials(parts.join("."), "context", secret)).toThrow();
  });
  it("hashes canonical JSON without losing large signed integers", () => {
    expect(payloadHash({ b: 1, a: 9007199254740993n })).toBe(payloadHash({ a: "9007199254740993", b: 1 }));
    expect(payloadHash({ a: 0 })).not.toBe(payloadHash({ a: null }));
  });
});

describe("Fail-closed geographic and activation gates", () => {
  it("requires current managed mapping evidence without overriding legacy operator review", () => {
    const game = { scheduledAt: new Date(now), homeTeam: { name: "Washington Commanders" }, awayTeam: { name: "Indianapolis Colts" } };
    const evidence = { source: "polymarket-gamma-nfl-moneyline-v1", observedAt: new Date(now).toISOString(), gameKickoff: game.scheduledAt.toISOString(), homeTeam: game.homeTeam.name, awayTeam: game.awayTeam.name };
    expect(managedMappingCurrent(evidence, game, now)).toBe(true);
    expect(managedMappingCurrent(null, game, now)).toBe(true);
    expect(managedMappingCurrent({ ...evidence, observedAt: new Date(now - 1_800_001).toISOString() }, game, now)).toBe(false);
    expect(managedMappingCurrent({ ...evidence, observedAt: new Date(now + 60_001).toISOString() }, game, now)).toBe(false);
    expect(managedMappingCurrent({ ...evidence, homeTeam: game.awayTeam.name }, game, now)).toBe(false);
    expect(managedMappingCurrent({ ...evidence, gameKickoff: "unknown" }, game, now)).toBe(false);
  });
  it("accepts only recent edge evidence bound to method, path and idempotency key", () => {
    expect(trustedGeo(geoRequest(), secret, now)).toMatchObject({ country: "ES" });
    expect(trustedGeo(geoRequest(), undefined, now)).toBeNull();
    expect(trustedGeo(geoRequest("ES", "", now - 30_001), secret, now)).toBeNull();
    const request = geoRequest();
    request.headers.set("idempotency-key", "different-key-1234");
    expect(trustedGeo(request, secret, now)).toBeNull();
    const original = geoRequest();
    expect(trustedGeo(new Request("https://superbowl.gg/api/trading/polymarket/submit", { method: "POST", headers: original.headers }), secret, now)).toBeNull();
  });
  it("does not trust unsigned browser country headers", () => {
    expect(trustedGeo(new Request("https://superbowl.gg", { headers: { "cf-ipcountry": "ES", "x-forwarded-for": "198.51.100.23" } }), secret, now)).toBeNull();
    expect(jurisdictionAllowed("DFLOW", null, "ES")).toBe(false);
    expect(jurisdictionAllowed("DFLOW", { country: "ES", region: "", observedAt: now }, undefined)).toBe(false);
  });
  it("blocks US/Germany/close-only regions even if accidentally allowlisted", () => {
    for (const country of ["US", "DE", "FR", "GB", "JP", "MT", "IR", "AR", "SI"]) expect(jurisdictionAllowed("POLYMARKET", { country, region: "", observedAt: now }, country)).toBe(false);
    for (const country of ["US", "AR", "SI"]) expect(jurisdictionAllowed("POLYMARKET", { country, region: "", observedAt: now }, "*")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "CA", region: "ON", observedAt: now }, "CA")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "CA", region: "", observedAt: now }, "CA")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "ES", region: "", observedAt: now }, "ES")).toBe(true);
  });
  it("rejects unknown provider responses instead of treating them as unblocked", () => {
    expect(providerGeoAllows({ blocked: false, country: "ES", ip: "198.51.100.23" })).toBe(true);
    for (const raw of [{ blocked: "false" }, { country: "ES" }, { blocked: true, country: "ES", ip: "198.51.100.23" }, null]) expect(providerGeoAllows(raw)).toBe(false);
  });
  it("requires an owner-test reference and exact approved wallet, not just a feature flag", () => {
    vi.stubEnv("TRADING_POLYMARKET_OWNER_TEST_REFERENCE", "");
    vi.stubEnv("TRADING_POLYMARKET_APPROVED_WALLETS", "0xabc");
    expect(ownerTestActivated("POLYMARKET", "0xabc")).toBe(false);
    vi.stubEnv("TRADING_POLYMARKET_OWNER_TEST_REFERENCE", "approved-test-20261003");
    expect(ownerTestActivated("POLYMARKET", "0xAbC")).toBe(true);
    expect(ownerTestActivated("POLYMARKET", "0xdef")).toBe(false);
  });
  it("lifts only the pilot-wallet restriction for an explicitly configured public rollout", () => {
    vi.stubEnv("TRADING_POLYMARKET_OWNER_TEST_REFERENCE", "");
    vi.stubEnv("TRADING_POLYMARKET_APPROVED_WALLETS", "");
    vi.stubEnv("TRADING_POLYMARKET_ROLLOUT", "PUBLIC");
    expect(rolloutMode("POLYMARKET")).toBe("PUBLIC");
    expect(rolloutAllowsOrders("POLYMARKET", "0xabc")).toBe(true);
    // Rollout approval cannot create valid user geography or waive provider policy.
    expect(jurisdictionAllowed("POLYMARKET", null, "*")).toBe(false);
    for (const country of ["US", "DE", "IR", "XX", "ZZ", "AA"]) expect(jurisdictionAllowed("POLYMARKET", { country, region: "", observedAt: now }, "*")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "CA", region: "", observedAt: now }, "*")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "ES", region: "", observedAt: now }, "*")).toBe(true);
    expect(jurisdictionAllowed("DFLOW", { country: "ES", region: "", observedAt: now }, "*")).toBe(false);
    expect(jurisdictionAllowed("POLYMARKET", { country: "ES", region: "", observedAt: now }, "*,ES")).toBe(false);
  });
  it("defaults to the pilot and rejects misspelled or disabled rollout modes", () => {
    vi.stubEnv("TRADING_POLYMARKET_OWNER_TEST_REFERENCE", "approved-test-20261003");
    vi.stubEnv("TRADING_POLYMARKET_APPROVED_WALLETS", "0xabc");
    for (const mode of ["", "PILOT"]) {
      vi.stubEnv("TRADING_POLYMARKET_ROLLOUT", mode);
      expect(rolloutAllowsOrders("POLYMARKET", "0xAbC")).toBe(true);
      expect(rolloutAllowsOrders("POLYMARKET", "0xdef")).toBe(false);
    }
    for (const mode of ["public", "DISABLED", "unrecognized"]) {
      vi.stubEnv("TRADING_POLYMARKET_ROLLOUT", mode);
      expect(rolloutAllowsOrders("POLYMARKET", "0xabc")).toBe(false);
    }
    vi.stubEnv("TRADING_DFLOW_ROLLOUT", "");
    expect(rolloutAllowsOrders("DFLOW", "any-address")).toBe(false);
  });
});

describe("Polymarket owner signatures and exact spending bounds", () => {
  it("verifies the L1 authentication payload without server wallet keys", async () => {
    const wallet = EvmWallet.createRandom(), payload = polyAuthPayload(wallet.address, now);
    const types = { ClobAuth: [...payload.types.ClobAuth] };
    const signature = await wallet.signTypedData(payload.domain, types, payload.message);
    expect(verifiesTypedSignature(payload, signature, wallet.address)).toBe(true);
    expect(verifiesTypedSignature({ ...payload, message: { ...payload.message, nonce: 1 } }, signature, wallet.address)).toBe(false);
    expect(verifiesTypedSignature(payload, signature, EvmWallet.createRandom().address)).toBe(false);
  });
  it("rounds price protection down, never above the approved slippage", () => {
    expect(priceBound(0.5, 0.01, 50)).toBe("0.500000");
    expect(priceBound(0.9, 0.001, 50)).toBe("0.904000");
    expect(() => priceBound(0.9999, 0.01, 50)).toThrow();
    expect(() => priceBound(Number.NaN, 0.01, 50)).toThrow();
  });
  it("distinguishes observed zero fees from unsupported fee inputs", () => {
    expect(maximumPolyFeeMicros("10000000", "5000000", 0.5, 0, 0, 0)).toBe(0n);
    expect(maximumPolyFeeMicros("10000000", "5000000", 0.8, 0.01, 1, 0.001)).toBe(30_000n);
    expect(() => maximumPolyFeeMicros("10000000", "5000000", 0.5, Number.NaN, 1, 0)).toThrow();
  });
  it("binds the ERC-7739 envelope to owner, deposit wallet and market", async () => {
    const owner = EvmWallet.createRandom(), deposit = EvmWallet.createRandom().address;
    const zero = `0x${"00".repeat(32)}`;
    const types = {
      Order: [{ name: "salt", type: "uint256" }, { name: "maker", type: "address" }, { name: "signer", type: "address" }, { name: "tokenId", type: "uint256" }, { name: "makerAmount", type: "uint256" }, { name: "takerAmount", type: "uint256" }, { name: "side", type: "uint8" }, { name: "signatureType", type: "uint8" }, { name: "timestamp", type: "uint256" }, { name: "metadata", type: "bytes32" }, { name: "builder", type: "bytes32" }],
      TypedDataSign: [{ name: "contents", type: "Order" }, { name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }, { name: "salt", type: "bytes32" }],
    };
    const payload: TypedDataPayload = { domain: { name: "Polymarket CTF Exchange", version: "2", chainId: 137, verifyingContract: "0xE111180000d2663C0091e4f400237545B87B996B" as TypedDataPayload["domain"]["verifyingContract"] }, types, primaryType: "TypedDataSign", message: { name: "DepositWallet", version: "1", chainId: 137, verifyingContract: deposit, salt: zero, contents: { salt: "1234", maker: deposit, signer: deposit, tokenId: "123", makerAmount: "1000000", takerAmount: "2000000", side: 0, signatureType: 3, timestamp: String(now), metadata: zero, builder: zero } } };
    const signature = await owner.signTypedData(payload.domain, types, payload.message);
    const result = polySignedOrder(payload, signature, owner.address, deposit, "123");
    expect(result.order.orderType).toBe("FOK");
    expect(result.order.signature.startsWith(signature)).toBe(true);
    expect(result.orderHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(() => polySignedOrder(payload, signature, owner.address, deposit, "456")).toThrow();
    expect(() => polySignedOrder(payload, signature, EvmWallet.createRandom().address, deposit, "123")).toThrow();
    expect(() => polySignedOrder({ ...payload, domain: { ...payload.domain, chainId: 1 } }, signature, owner.address, deposit, "123")).toThrow();
  });
});

describe("Immutable non-custodial Solana signatures", () => {
  function fixture() {
    const owner = Keypair.generate(), recipient = Keypair.generate().publicKey;
    const transaction = new VersionedTransaction(new TransactionMessage({ payerKey: owner.publicKey, recentBlockhash: Keypair.generate().publicKey.toBase58(), instructions: [SystemProgram.transfer({ fromPubkey: owner.publicKey, toPubkey: recipient, lamports: 1 })] }).compileToV0Message());
    const prepared: DflowPrepared = { owner: owner.publicKey.toBase58(), transaction: Buffer.from(transaction.serialize()).toString("base64"), messageHash: transactionMessageHash(transaction), contextSlot: 1, lastValidBlockHeight: 10, amountMicros: "1000000", minOutAmount: "1000000", outputMint: recipient.toBase58() };
    return { owner, transaction, prepared };
  }
  it("accepts only a verified signature over the exact prepared message", () => {
    const { owner, transaction, prepared } = fixture();
    transaction.sign([owner]);
    expect(validateSignedDflow(Buffer.from(transaction.serialize()).toString("base64"), prepared).signature).toMatch(/^[1-9A-HJ-NP-Za-km-z]+$/);
  });
  it("rejects message changes, unsigned transactions and a different fee payer", () => {
    const { owner, transaction, prepared } = fixture();
    expect(() => validateSignedDflow(prepared.transaction, prepared)).toThrow();
    transaction.message.recentBlockhash = Keypair.generate().publicKey.toBase58(); transaction.sign([owner]);
    expect(() => validateSignedDflow(Buffer.from(transaction.serialize()).toString("base64"), prepared)).toThrow();
    expect(() => validateSignedDflow(prepared.transaction, { ...prepared, owner: Keypair.generate().publicKey.toBase58() })).toThrow();
  });
  it("does not accept asynchronous/v1/incomplete provider transactions", async () => {
    for (const raw of [null, { transaction: "AAAA", transactionVersion: "v1", executionMode: "sync" }, { transaction: "AAAA", transactionVersion: "v0", executionMode: "async" }]) await expect(validateDflowTransaction(raw, "owner", "mint", "1000000", 50, "1000000")).rejects.toThrow();
  });
});
