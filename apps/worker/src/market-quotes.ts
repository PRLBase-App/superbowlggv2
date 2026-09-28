import { Prisma, prisma } from "@sbgg/db";

function observedPrice(value: unknown): number | null {
  const price = typeof value === "string" || typeof value === "number" ? Number(value) : NaN;
  return Number.isFinite(price) && price > 0 && price < 1 ? price : null;
}

async function providerQuote(provider: string, marketId: string): Promise<{ outcome: string; price: number; source: string; raw: Record<string, unknown> } | null> {
  if (provider === "POLYMARKET") {
    if (!/^\d{10,100}$/.test(marketId)) return null;
    const url = new URL("https://clob.polymarket.com/midpoint");
    url.searchParams.set("token_id", marketId);
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const raw = await response.json() as Record<string, unknown>;
    const price = observedPrice(raw.mid_price);
    return price == null ? null : { outcome: "token", price, source: "Polymarket CLOB midpoint (indicative)", raw: { mid_price: raw.mid_price } };
  }
  if (provider === "DFLOW") {
    const base = process.env.DFLOW_METADATA_API_BASE;
    const apiKey = process.env.DFLOW_API_KEY;
    if (!base || !apiKey || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(marketId)) return null;
    const endpoint = new URL(`/api/v1/market/by-mint/${marketId}`, base);
    if (endpoint.protocol !== "https:" || !(endpoint.hostname === "dflow.net" || endpoint.hostname.endsWith(".dflow.net"))) return null;
    const response = await fetch(endpoint, { headers: { "x-api-key": apiKey }, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const raw = await response.json() as Record<string, unknown>;
    if (raw.status !== "active") return null;
    const price = observedPrice(raw.yesAsk);
    return price == null ? null : { outcome: "yes", price, source: "dFlow tokenized Kalshi market ask (indicative)", raw: { yesAsk: raw.yesAsk, status: raw.status, ticker: raw.ticker } };
  }
  return null;
}

export async function syncMarketQuotes(): Promise<number> {
  const flag = await prisma.featureFlag.findUnique({ where: { key: "markets.read" }, select: { enabled: true } });
  if (!flag?.enabled) return 0;
  const mappings = await prisma.externalMarketMapping.findMany({
    where: { status: "VERIFIED", verifiedAt: { not: null }, game: { status: { in: ["SCHEDULED", "LIVE"] }, scheduledAt: { gte: new Date(Date.now() - 8 * 60 * 60_000), lte: new Date(Date.now() + 7 * 24 * 60 * 60_000) } } },
    take: 100,
  });
  let stored = 0;
  for (const mapping of mappings) {
    try {
      const quote = await providerQuote(mapping.provider, mapping.providerMarketId);
      if (!quote) continue;
      const observedAt = new Date();
      await prisma.marketQuoteSnapshot.create({ data: {
        mappingId: mapping.id, outcome: quote.outcome, price: quote.price, source: quote.source,
        observedAt, expiresAt: new Date(observedAt.getTime() + 10 * 60_000), raw: quote.raw as Prisma.InputJsonValue,
      } });
      stored++;
    } catch (error) { console.warn(`[markets] quote unavailable for ${mapping.id}`, error); }
  }
  return stored;
}
