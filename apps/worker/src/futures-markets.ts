import { prisma } from "@sbgg/db";

/**
 * Season-long NFL prediction markets from Polymarket's public Gamma API (read-only, no geoblock).
 * Each team-level Yes/No market is mapped to our Team by exact name; anything unmatched is stored
 * without a team (e.g. MVP candidates) or skipped ("Other").
 */
const GAMMA = "https://gamma-api.polymarket.com/events";

type GammaMarket = { id: string; conditionId: string; slug: string; groupItemTitle?: string; outcomePrices?: string | null; volumeNum?: number; closed?: boolean; active?: boolean };
type GammaEvent = { slug: string; title: string; closed?: boolean; markets?: GammaMarket[] };

export function classifyFuturesEvent(title: string): { kind: string; scope: string | null } | null {
  const clean = title.replace(/\s+/g, " ").trim();
  let match = clean.match(/^Pro Football: (\d{4}) Champion$/i);
  if (match) return { kind: "CHAMPION", scope: null };
  match = clean.match(/^Pro Football: \d{4} (NFC|AFC) Champion$/i);
  if (match) return { kind: "CONFERENCE", scope: match[1]!.toUpperCase() };
  match = clean.match(/^Pro Football: (NFC|AFC) (East|North|South|West) Champion$/i);
  if (match) return { kind: "DIVISION", scope: `${match[1]!.toUpperCase()} ${match[2]![0]!.toUpperCase()}${match[2]!.slice(1).toLowerCase()}` };
  if (/^Pro Football: Team to Make Postseason$/i.test(clean)) return { kind: "POSTSEASON", scope: null };
  if (/^Pro Football: \d{4} MVP Winner$/i.test(clean)) return { kind: "MVP", scope: null };
  return null;
}

export function yesPrice(outcomePrices: string | null | undefined): number | null {
  if (!outcomePrices) return null;
  try {
    const prices = JSON.parse(outcomePrices) as string[];
    const value = Number(prices[0]);
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  } catch {
    return null;
  }
}

async function fetchNflEvents(): Promise<GammaEvent[]> {
  const events: GammaEvent[] = [];
  for (let offset = 0; offset < 300; offset += 100) {
    const response = await fetch(`${GAMMA}?tag_slug=nfl&closed=false&limit=100&offset=${offset}`, { headers: { "Accept-Encoding": "gzip" }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Gamma events HTTP ${response.status}`);
    const page = await response.json() as GammaEvent[];
    events.push(...page);
    if (page.length < 100) break;
  }
  return events;
}

export async function syncFuturesMarkets(now = new Date()): Promise<{ processed: number; error?: string }> {
  const [events, teams] = await Promise.all([fetchNflEvents(), prisma.team.findMany({ where: { league: { slug: "NFL" } }, select: { id: true, name: true } })]);
  const teamByName = new Map(teams.map((team) => [team.name.toLowerCase(), team.id]));
  const seen: string[] = [];
  let processed = 0;
  for (const event of events) {
    const kind = classifyFuturesEvent(event.title);
    if (!kind || event.closed) continue;
    for (const market of event.markets ?? []) {
      const price = yesPrice(market.outcomePrices);
      const label = market.groupItemTitle?.trim();
      if (market.closed || price === null || !label || /^other$/i.test(label)) continue;
      const teamId = teamByName.get(label.toLowerCase()) ?? null;
      if (kind.kind !== "MVP" && !teamId) continue;
      const data = {
        kind: kind.kind, scope: kind.scope, eventSlug: event.slug, eventTitle: event.title.trim(), marketId: market.id, marketSlug: market.slug,
        label, teamId, yesPrice: price, volume: market.volumeNum ?? null, url: `https://polymarket.com/event/${event.slug}`, active: true, observedAt: now,
      };
      await prisma.futuresMarket.upsert({
        where: { provider_conditionId: { provider: "POLYMARKET", conditionId: market.conditionId } },
        create: { provider: "POLYMARKET", conditionId: market.conditionId, ...data },
        update: data,
      });
      seen.push(market.conditionId);
      processed += 1;
    }
  }
  // Markets that disappeared or closed are kept for history but hidden from the site.
  if (seen.length) await prisma.futuresMarket.updateMany({ where: { provider: "POLYMARKET", conditionId: { notIn: seen }, active: true }, data: { active: false } });
  return { processed };
}
