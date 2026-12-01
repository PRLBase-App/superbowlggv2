import { prisma } from "@sbgg/db";
import { jurisdictionAllowed, trustedGeo } from "@/lib/trading/policy";
import { tradeJson } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

/**
 * Anonymous "can this visitor trade in-app?" hint for choosing which call to action to show.
 * Uses the same signed edge location evidence as trading (POST so the geo worker signs it).
 * It is only a UI hint: every quote and order re-checks eligibility server-side.
 */
export async function POST(request: Request) {
  const geo = trustedGeo(request);
  const flag = await prisma.featureFlag.findUnique({ where: { key: "trading.polymarket.quotes" }, select: { enabled: true } });
  const polymarket = Boolean(flag?.enabled) && jurisdictionAllowed("POLYMARKET", geo, process.env.TRADING_POLYMARKET_COUNTRIES);
  return tradeJson({ country: geo?.country ?? null, polymarket });
}
