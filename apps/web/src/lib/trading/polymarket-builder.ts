import { TradingError } from "./errors";

export type ObservedBuilder = { code: string; maker: number; taker: number; observedAt: string };

/** A configured code is not proof of an enabled builder or an observed zero fee. */
export function validatedBuilderFees(raw: unknown, code: string, observedAt = new Date().toISOString()): ObservedBuilder | null {
  if (!/^0x[0-9a-fA-F]{64}$/.test(code) || !raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.code !== "string" || value.code.toLowerCase() !== code.toLowerCase() || value.enabled !== true) return null;
  const maker = value.builder_maker_fee_rate_bps, taker = value.builder_taker_fee_rate_bps;
  if (typeof maker !== "number" || typeof taker !== "number" || !Number.isInteger(maker) || !Number.isInteger(taker) || maker < 0 || maker > 50 || taker < 0 || taker > 100) return null;
  return { code, maker: maker / 10_000, taker: taker / 10_000, observedAt };
}

export async function observedPolyBuilder(code = process.env.POLYMARKET_BUILDER_CODE): Promise<ObservedBuilder> {
  if (!code || !/^0x[0-9a-fA-F]{64}$/.test(code)) throw new TradingError("Builder attribution is not configured", 503);
  const response = await fetch(`https://clob.polymarket.com/fees/builder-fees/${code}`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7_000) });
  const observed = response.ok ? validatedBuilderFees(await response.json(), code) : null;
  if (!observed) throw new TradingError("Builder code is disabled or its current fee configuration is unavailable", 503);
  return observed;
}
