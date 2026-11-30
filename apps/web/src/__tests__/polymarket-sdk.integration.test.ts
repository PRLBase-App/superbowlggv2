import { afterEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "ethers";
import { polySignedOrder } from "@/lib/trading/polymarket-order";
import evidence from "./fixtures/trading/polymarket-2026-10-03.json";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Official SDK interoperability with recorded real NFL READ responses", () => {
  it("produces exactly the SDK's Deposit Wallet order and ERC-7739 signature", async () => {
    const recorded = new Map(evidence.records.map((record) => [record.url, record.body]));
    const bookRecord = evidence.records.find((record) => record.url.includes("/book?"))!;
    const book = bookRecord.body as { asset_id: string; timestamp: string };
    const owner = Wallet.createRandom(); // Synthetic wallet, used ONLY inside this unit/integration test.
    const key = "11111111-1111-4111-8111-111111111111";
    const fetchStub = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const requestMethod = options?.method || (input instanceof Request ? input.method : "GET");
      if (requestMethod !== "GET") throw new Error("Test forbids every provider mutation");
      if (recorded.has(url.toString())) return Response.json(recorded.get(url.toString()));
      if (url.origin === "https://clob.polymarket.com" && url.pathname === "/auth/api-keys") return Response.json({ apiKeys: [key] });
      if (url.origin === "https://clob.polymarket.com" && url.pathname === "/time") return Response.json(Math.floor(Number(book.timestamp) / 1000));
      if (url.origin === "https://relayer-v2.polymarket.com" && url.pathname === "/deployed") return Response.json({ deployed: true });
      throw new Error(`No network request allowed: ${url.origin}${url.pathname}`);
    });
    vi.stubGlobal("fetch", fetchStub);
    vi.spyOn(Date, "now").mockReturnValue(Number(book.timestamp));
    const { createSecureClient, OrderSide, OrderType } = await import("@polymarket/client");
    const { prepareMarketOrder } = await import("@polymarket/client/actions");
    const noSigning = async (): Promise<never> => { throw new Error("No server signing authority"); };
    const client = await createSecureClient({
      signer: { getAddress: async () => owner.address as never, signMessage: noSigning, signTypedData: noSigning, sendTransaction: noSigning },
      credentials: { key: key as never, secret: Buffer.alloc(32, 2).toString("base64"), passphrase: "test-only" },
    });
    const workflow = await prepareMarketOrder(client, { assetId: book.asset_id, side: OrderSide.BUY, orderType: OrderType.FOK, amount: "1", maxSpend: "1", maxPrice: "0.500" });
    const step = await workflow.next();
    if (step.done) throw new Error("Missing signing step");
    const payload = step.value.payload;
    const types = Object.fromEntries(Object.entries(payload.types).filter(([name]) => name !== "EIP712Domain").map(([name, fields]) => [name, [...fields]]));
    const rawSignature = await owner.signTypedData(payload.domain, types, payload.message);
    const sdkResult = await workflow.next(rawSignature as never);
    expect(sdkResult.done).toBe(true);
    const independentlyCompleted = polySignedOrder(payload, rawSignature, owner.address, client.account.wallet, book.asset_id);
    expect(independentlyCompleted.order).toEqual(sdkResult.value);
    expect(fetchStub).toHaveBeenCalled();
  });
});
