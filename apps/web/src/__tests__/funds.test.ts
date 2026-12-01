import { afterEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "ethers";
import { createDepositAddresses, depositAssetSummary, parseBridgeAddresses, parseBridgeStatus, resolveDestination, type SupportedAsset } from "@/lib/trading/bridge";
import { validRecipient, WITHDRAW_DESTINATIONS } from "@/lib/trading/withdraw-destinations";
import { driveWorkflow, OnChainTransactionRequired, openWalletOp, serializeSignatureRequest, signatureMatches, takeWalletOp, type SignatureRequest, type Workflow } from "@/lib/trading/wallet-ops";
import { TradingError } from "@/lib/trading/errors";

const asset = (chainId: string, chainName: string, symbol: string, address: string, minCheckoutUsd: number | null = 2): SupportedAsset => ({ chainId, chainName, symbol, name: symbol, address, decimals: 6, minCheckoutUsd });

describe("bridge parsing", () => {
  it("reads nested and flat address shapes and rejects malformed EVM addresses", () => {
    const evm = "0x23566f8b2E82aDfCf01846E54899d110e97AC053";
    expect(parseBridgeAddresses({ address: { evm, svm: "CrvTBvzryYxBHbWu2TiQpcqD5M7Le7iBKzVmEj3f36Jb", btc: "bc1q8eau83qffxcj8ht4hsjdza3lha9r3egfqysj3g" } })).toEqual({ evm, svm: "CrvTBvzryYxBHbWu2TiQpcqD5M7Le7iBKzVmEj3f36Jb", btc: "bc1q8eau83qffxcj8ht4hsjdza3lha9r3egfqysj3g", tron: null });
    expect(parseBridgeAddresses({ evm }).evm).toBe(evm);
    expect(() => parseBridgeAddresses({ address: { evm: "0xnot-an-address-but-long-enough" } })).toThrow(TradingError);
  });

  it("parses bridge status rows newest-first as given", () => {
    const rows = parseBridgeStatus({ transactions: [{ fromChainId: "1", fromAmountBaseUnit: "1000000", toChainId: "137", status: "COMPLETED", txHash: "0xabc", createdTimeMs: 5 }, { status: 7 }] });
    expect(rows).toEqual([{ fromChainId: "1", fromAmountBaseUnit: "1000000", toChainId: "137", status: "COMPLETED", txHash: "0xabc", createdTimeMs: 5 }]);
    expect(parseBridgeStatus(null)).toEqual([]);
  });

  it("groups deposit assets by address family and drops exotic networks and duplicates", () => {
    const summary = depositAssetSummary([
      asset("1", "Ethereum", "USDC", "0xA0b8"), asset("1", "Ethereum", "USDC", "0xdup"), asset("1151111081099710", "Solana", "SOL", "111"),
      asset("8253038", "Bitcoin", "BTC", "bc1"), asset("728126428", "Tron", "USDT", "TR7"), asset("29780", "Lightning", "BTC", "x"), asset("1", "Ethereum", "PYUSD", "0x6c"),
    ]);
    expect(summary).toEqual([
      { family: "evm", chain: "Ethereum", symbol: "USDC", minimumUsd: 2 },
      { family: "svm", chain: "Solana", symbol: "SOL", minimumUsd: 2 },
      { family: "btc", chain: "Bitcoin", symbol: "BTC", minimumUsd: 2 },
      { family: "tron", chain: "Tron", symbol: "USDT", minimumUsd: 2 },
    ]);
  });
});

describe("withdrawal destinations", () => {
  const supported = WITHDRAW_DESTINATIONS.map((row) => asset(row.chainId, row.label, "USDC", row.token.toLowerCase(), row.id === "ethereum-usdc" ? 3 : 2));

  it("accepts only reviewed destinations that the bridge still lists, with the bridge minimum", () => {
    expect(resolveDestination("ethereum-usdc", supported).minimumMicros).toBe(3_000_000n);
    expect(resolveDestination("base-usdc", supported).destination.chainId).toBe("8453");
    expect(() => resolveDestination("ethereum-eth", supported)).toThrow("supported withdrawal destination");
    expect(() => resolveDestination("base-usdc", supported.filter((row) => row.chainId !== "8453"))).toThrow("temporarily not supported");
  });

  it("validates recipients per address family", () => {
    expect(validRecipient("evm", "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045")).toBe(true);
    expect(validRecipient("evm", "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA9604")).toBe(false);
    expect(validRecipient("svm", "CrvTBvzryYxBHbWu2TiQpcqD5M7Le7iBKzVmEj3f36Jb")).toBe(true);
    expect(validRecipient("svm", "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045")).toBe(false);
    expect(validRecipient("tron", "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t")).toBe(true);
    expect(validRecipient("tron", "XR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t")).toBe(false);
  });
});

describe("bridge requests", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("sends the builder code header only when it is a valid bytes32", async () => {
    const calls: RequestInit[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => { calls.push(init); return new Response(JSON.stringify({ address: { evm: "0x23566f8b2E82aDfCf01846E54899d110e97AC053" } }), { status: 200 }); }));
    vi.stubEnv("POLYMARKET_BUILDER_CODE", `0x${"ab".repeat(32)}`);
    await createDepositAddresses("0x9156dd10bea4c8d7e2d591b633d1694b1d764756");
    vi.stubEnv("POLYMARKET_BUILDER_CODE", "not-a-code");
    await createDepositAddresses("0x9156dd10bea4c8d7e2d591b633d1694b1d764756");
    expect((calls[0]!.headers as Record<string, string>)["X-Builder-Code"]).toBe(`0x${"ab".repeat(32)}`);
    expect((calls[1]!.headers as Record<string, string>)["X-Builder-Code"]).toBeUndefined();
    expect(JSON.parse(String(calls[0]!.body))).toEqual({ address: "0x9156dd10bea4c8d7e2d591b633d1694b1d764756" });
  });

  it("rejects an invalid deposit wallet before calling the bridge", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(createDepositAddresses("0x123")).rejects.toThrow("Invalid deposit wallet");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

const typedPayload = {
  domain: { name: "DepositWallet", version: "1", chainId: 137, verifyingContract: "0x9156dd10bea4c8d7e2d591b633d1694b1d764756" },
  types: { EIP712Domain: [{ name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }], Batch: [{ name: "nonce", type: "uint256" }, { name: "data", type: "bytes" }] },
  primaryType: "Batch",
  message: { nonce: 7n, data: "0x1234" },
};

describe("wallet workflow driver", () => {
  it("answers address requests itself, pauses for signatures and finishes with the SDK result", async () => {
    const seen: unknown[] = [];
    async function* workflow(): AsyncGenerator<{ kind: string; payload?: unknown }, string, unknown> {
      seen.push(yield { kind: "requestAddress" });
      seen.push(yield { kind: "signGaslessTypedData", payload: typedPayload });
      return "handle";
    }
    const generator = workflow() as unknown as Workflow;
    const first = await driveWorkflow(generator, "0xOwner");
    expect(first).toEqual({ status: "signature", request: { kind: "signGaslessTypedData", payload: typedPayload } });
    expect(seen).toEqual(["0xOwner"]);
    const done = await driveWorkflow(generator, "0xOwner", "0xsig");
    expect(done).toEqual({ status: "done", result: "handle" });
    expect(seen).toEqual(["0xOwner", "0xsig"]);
  });

  it("refuses on-chain transactions and closes the workflow", async () => {
    let closed = false;
    async function* workflow(): AsyncGenerator<{ kind: string }, void, unknown> {
      try { yield { kind: "sendErc20TransferTransaction" }; } finally { closed = true; }
    }
    await expect(driveWorkflow(workflow() as unknown as Workflow, "0xOwner")).rejects.toBeInstanceOf(OnChainTransactionRequired);
    expect(closed).toBe(true);
  });

  it("serializes bigint fields for the browser wallet", () => {
    const serialized = serializeSignatureRequest({ kind: "signGaslessTypedData", payload: typedPayload as never }) as unknown as { payload: { message: { nonce: unknown } } };
    expect(serialized.payload.message.nonce).toBe("7");
  });
});

describe("signature checks", () => {
  it("accepts typed-data and message signatures only from the linked owner", async () => {
    const owner = Wallet.createRandom();
    const other = Wallet.createRandom();
    const types = { Batch: typedPayload.types.Batch };
    const typed: SignatureRequest = { kind: "signGaslessTypedData", payload: typedPayload as never };
    const signature = await owner.signTypedData(typedPayload.domain, types, typedPayload.message);
    expect(signatureMatches(typed, signature, owner.address)).toBe(true);
    expect(signatureMatches(typed, signature, other.address)).toBe(false);
    expect(signatureMatches(typed, "0x1234", owner.address)).toBe(false);

    const message: SignatureRequest = { kind: "signGaslessMessage", payload: "0x" + "11".repeat(32) };
    const messageSignature = await owner.signMessage(new Uint8Array(32).fill(0x11));
    expect(signatureMatches(message, messageSignature, owner.address)).toBe(true);
    expect(signatureMatches(message, messageSignature, other.address)).toBe(false);
  });
});

describe("wallet operation sessions", () => {
  const workflow = () => (async function* () { yield { kind: "noop" }; })() as unknown as Workflow;
  const pending: SignatureRequest = { kind: "signGaslessMessage", payload: "0x11" };

  it("keeps one open operation per user, binds it to that user and uses it once", () => {
    const base = { userId: "user-a", walletId: "w", owner: "0xOwner", kind: "WITHDRAW" as const, operationId: "op-1", workflow: workflow(), pending };
    const first = openWalletOp(base).session;
    const { session: second, replaced } = openWalletOp({ ...base, operationId: "op-2", workflow: workflow() });
    expect(replaced.map((session) => session.operationId)).toContain("op-1");
    expect(takeWalletOp(first.id, "user-a")).toBeNull();
    expect(takeWalletOp(second.id, "user-b")).toBeNull();
    expect(takeWalletOp(second.id, "user-a")?.operationId).toBe("op-2");
    expect(takeWalletOp(second.id, "user-a")).toBeNull();
  });

  it("expires operations after five minutes", () => {
    const now = Date.now();
    const { session } = openWalletOp({ userId: "user-c", walletId: "w", owner: "0xOwner", kind: "APPROVALS", operationId: "op-3", workflow: workflow(), pending }, now);
    expect(takeWalletOp(session.id, "user-c", now + 5 * 60_000 + 1)).toBeNull();
  });
});
