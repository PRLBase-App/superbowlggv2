import { findVenueLocation } from "@/lib/venue-locations";

const SITE_ORIGIN = "https://superbowl.gg";

export interface EventTeamInput {
  name: string;
  url?: string;
}

export interface EventLeagueInput {
  slug: string;
  name: string;
}

export interface EventOrganizerInput {
  name: string;
  url: string;
}

export interface SportsEventInput {
  name: string;
  url: string;
  startDate: Date | string;
  status?: string | null;
  /** Verified event venue from the provider. Unknown venues return null. */
  venue?: string | null;
  homeTeam?: EventTeamInput | null;
  awayTeam?: EventTeamInput | null;
  description?: string | null;
  image?: string | null;
  sport?: string | null;
  league?: EventLeagueInput | null;
  organizer?: EventOrganizerInput | null;
  week?: number | null;
  seasonType?: string | null;
}

const LEAGUE_ORGANIZERS: Record<string, EventOrganizerInput> = {
  // NCAAF is deliberately absent: a league membership does not prove that the
  // NCAA organizes a particular regular-season game (conference/school may do so).
  NFL: { name: "National Football League", url: "https://www.nfl.com/" },
};

export function absoluteSiteUrl(path: string): string {
  return new URL(path, SITE_ORIGIN).toString();
}

export function schemaEventStatus(status: string | null | undefined): string | null {
  switch (status) {
    case "SCHEDULED": return "https://schema.org/EventScheduled";
    case "LIVE": return "https://schema.org/EventInProgress";
    case "FINAL": return "https://schema.org/EventCompleted";
    case "CANCELLED": return "https://schema.org/EventCancelled";
    case "POSTPONED":
    case "SUSPENDED": return "https://schema.org/EventPostponed";
    case "RESCHEDULED": return "https://schema.org/EventRescheduled";
    default: return null;
  }
}

function validCalendarDay(year: number, month: number, day: number): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1]!;
}

function normalizedStartDate(value: Date | string): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const text = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) {
    return validCalendarDay(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3])) ? text : null;
  }

  // ISO-8601 date and time with an explicit timezone. This rejects impossible
  // dates, locale-specific formats and ambiguous timezone-less values.
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  const zone = match[8]!;
  const offsetHour = Number(match[10] ?? 0);
  const offsetMinute = Number(match[11] ?? 0);
  if (!validCalendarDay(year, month, day) || hour > 23 || minute > 59 || second > 59) return null;
  if (zone !== "Z" && (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0))) return null;
  return text;
}

function normalizedAbsoluteUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function sportsTeam(team: EventTeamInput): Record<string, unknown> {
  const url = normalizedAbsoluteUrl(team.url);
  return {
    "@type": "SportsTeam",
    name: team.name,
    ...(url ? { url } : {}),
  };
}

/**
 * Build a truthful Google-eligible SportsEvent, or return null when required
 * real-world data is unavailable. In particular, no street address, ticket
 * offer or end time is invented to make a validator warning disappear.
 */
export function buildSportsEventJsonLd(input: SportsEventInput): Record<string, unknown> | null {
  const name = input.name.trim();
  const url = normalizedAbsoluteUrl(input.url);
  const venueName = input.venue?.trim();
  const startDate = normalizedStartDate(input.startDate);
  const venue = findVenueLocation(venueName);
  if (!name || !url || !startDate || !venueName || !venue) return null;

  const rawOrganizer = input.organizer ?? (input.league ? LEAGUE_ORGANIZERS[input.league.slug.toUpperCase()] ?? null : null);
  const organizerUrl = normalizedAbsoluteUrl(rawOrganizer?.url);
  const organizer = rawOrganizer?.name.trim() && organizerUrl ? { name: rawOrganizer.name.trim(), url: organizerUrl } : null;
  const image = normalizedAbsoluteUrl(input.image);
  const eventStatus = schemaEventStatus(input.status);
  const teams = [input.homeTeam, input.awayTeam].filter((team): team is EventTeamInput => Boolean(team?.name.trim()));
  const phase = input.seasonType === "POST"
    ? "playoff matchup"
    : input.seasonType === "PRE"
      ? "preseason matchup"
      : input.seasonType === "REGULAR"
        ? "regular-season matchup"
        : "matchup";
  const description = input.description?.trim() || `${name}: ${organizer?.name ?? input.sport ?? "American football"} ${phase}${input.week ? `, week ${input.week}` : ""}.`;

  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name,
    url,
    startDate,
    description,
    ...(image ? { image } : {}),
    ...(eventStatus ? { eventStatus } : {}),
    sport: input.sport?.trim() || "American football",
    location: {
      "@type": "Place",
      name: venueName,
      address: { "@type": "PostalAddress", ...venue.address },
    },
    ...(organizer ? { organizer: { "@type": "SportsOrganization", ...organizer } } : {}),
    ...(input.homeTeam ? { homeTeam: sportsTeam(input.homeTeam) } : {}),
    ...(input.awayTeam ? { awayTeam: sportsTeam(input.awayTeam) } : {}),
    // Sports teams are the event participants. This uses schema.org's
    // Organization-or-Person performer range without mislabeling them as bands.
    ...(teams.length ? { performer: teams.map(sportsTeam) } : {}),
    // offers and endDate are intentionally omitted unless real ticket
    // inventory and an actual end time exist; neither is currently stored.
  };
}

/** ItemList links for schedule pages; nested WebPages avoid incomplete Events. */
export function buildWebPageItemListJsonLd(
  name: string,
  items: ReadonlyArray<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: { "@type": "WebPage", name: item.name, url: item.url },
    })),
  };
}
