import { afterEach, describe, expect, it, vi } from "vitest";
import { observedPolyBuilder, validatedBuilderFees } from "@/lib/trading/polymarket-builder";

const code = `0x${"12".repeat(32)}`;
const observed = { code, enabled: true, builder_maker_fee_rate_bps: 0, builder_taker_fee_rate_bps: 0 };
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Observed Polymarket builder attribution", () => {
  it("preserves explicitly observed zero rates", () => {
    expect(validatedBuilderFees(observed, code)).toMatchObject({ code, maker: 0, taker: 0 });
    expect(validatedBuilderFees({ ...observed, builder_maker_fee_rate_bps: 50, builder_taker_fee_rate_bps: 100 }, code)).toMatchObject({ maker: 0.005, taker: 0.01 });
  });
  it("fails closed for disabled, mismatched, absent or malformed provider fees", () => {
    for (const raw of [null, [], { ...observed, enabled: false }, { ...observed, enabled: "true" }, { ...observed, code: `0x${"34".repeat(32)}` }, { code, enabled: true }, { ...observed, builder_taker_fee_rate_bps: "0" }, { ...observed, builder_taker_fee_rate_bps: 101 }, { ...observed, builder_maker_fee_rate_bps: 51 }, { ...observed, builder_taker_fee_rate_bps: -1 }, { ...observed, builder_taker_fee_rate_bps: 0.5 }]) expect(validatedBuilderFees(raw, code)).toBeNull();
  });
  it("uses the actual public fee endpoint without credentials or cached defaults", async () => {
    const fetchStub = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => Response.json(observed)); vi.stubGlobal("fetch", fetchStub);
    expect(await observedPolyBuilder(code)).toMatchObject({ code, taker: 0 });
    expect(fetchStub).toHaveBeenCalledWith(`https://clob.polymarket.com/fees/builder-fees/${code}`, expect.objectContaining({ cache: "no-store", redirect: "error" }));
    expect(fetchStub.mock.calls[0]?.[1]).not.toHaveProperty("headers");
  });
  it("rejects missing configuration and failed provider reads before any order operation", async () => {
    vi.stubEnv("POLYMARKET_BUILDER_CODE", "");
    const fetchStub = vi.fn(async () => new Response(null, { status: 404 })); vi.stubGlobal("fetch", fetchStub);
    await expect(observedPolyBuilder()).rejects.toThrow("not configured");
    expect(fetchStub).not.toHaveBeenCalled();
    await expect(observedPolyBuilder(code)).rejects.toThrow("unavailable");
  });
});
