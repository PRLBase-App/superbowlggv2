export interface NewsTeamCandidate {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
}

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Match only complete team names, nicknames or unambiguous abbreviations. */
export function matchNewsTeam(text: string, teams: NewsTeamCandidate[]): string | null {
  for (const team of teams) {
    const candidates = [team.name, team.shortName, team.abbreviation.length >= 3 ? team.abbreviation : ""].filter(Boolean);
    if (candidates.some((candidate) => new RegExp(`(^|[^a-z0-9])${escapePattern(candidate)}([^a-z0-9]|$)`, "i").test(text))) {
      return team.id;
    }
  }
  return null;
}

export const ESPN_NFL_NEWS_JSON = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=50";

export interface ParsedNewsItem { sourceGuid: string; title: string; excerpt: string | null; author: string | null; url: string; publishedAt: Date; teamNames: string[] }

/**
 * ESPN's public news JSON (same host as the scoreboard feed, reachable from our servers where the
 * www.espn.com RSS is blocked). Only headline, summary and link are kept; article text and photos are not copied.
 */
export function parseEspnNewsJson(body: unknown): ParsedNewsItem[] {
  const articles = body && typeof body === "object" && Array.isArray((body as { articles?: unknown }).articles) ? (body as { articles: unknown[] }).articles : [];
  return articles.flatMap((raw): ParsedNewsItem[] => {
    const article = raw && typeof raw === "object" ? raw as Record<string, unknown> : null;
    if (!article) return [];
    const title = typeof article.headline === "string" ? article.headline.trim() : "";
    const href = (article.links as { web?: { href?: unknown } } | undefined)?.web?.href;
    const publishedAt = typeof article.published === "string" ? new Date(article.published) : null;
    if (!title || typeof href !== "string" || !publishedAt || Number.isNaN(publishedAt.getTime())) return [];
    let url: URL;
    try { url = new URL(href); } catch { return []; }
    if (url.protocol !== "https:" || (url.hostname !== "espn.com" && !url.hostname.endsWith(".espn.com"))) return [];
    const categories = Array.isArray(article.categories) ? article.categories as Array<Record<string, unknown>> : [];
    return [{
      sourceGuid: url.toString(), title, url: url.toString(), publishedAt,
      excerpt: typeof article.description === "string" && article.description.trim() ? article.description.trim() : null,
      author: typeof article.byline === "string" && article.byline.trim() ? article.byline.trim() : null,
      teamNames: categories.filter((category) => category.type === "team" && typeof category.description === "string").map((category) => String(category.description)),
    }];
  });
}
