import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { absoluteSiteUrl, buildSportsEventJsonLd, buildWebPageItemListJsonLd, schemaEventStatus, type SportsEventInput } from "@/lib/event-schema";
import { findVenueLocation, normalizeVenueName, VENUE_LOCATIONS } from "@/lib/venue-locations";

const game: SportsEventInput = {
  name: "Seattle Seahawks at Philadelphia Eagles",
  url: "https://superbowl.gg/games/game-1",
  startDate: "2026-12-19T22:00:00.000Z",
  status: "SCHEDULED",
  venue: "Lincoln Financial Field",
  homeTeam: { name: "Philadelphia Eagles", url: "https://superbowl.gg/nfl/teams/philadelphia-eagles" },
  awayTeam: { name: "Seattle Seahawks", url: "https://superbowl.gg/nfl/teams/seattle-seahawks" },
  image: "https://superbowl.gg/games/game-1/opengraph-image",
  league: { slug: "NFL", name: "National Football League" },
  week: 15,
  seasonType: "REGULAR",
};

describe("SportsEvent JSON-LD", () => {
  it("emits all required fields and truthful recommended game data", () => {
    const event = buildSportsEventJsonLd(game);
    expect(event).toMatchObject({
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      name: game.name,
      url: game.url,
      startDate: "2026-12-19T22:00:00.000Z",
      description: "Seattle Seahawks at Philadelphia Eagles: National Football League regular-season matchup, week 15.",
      image: "https://superbowl.gg/games/game-1/opengraph-image",
      eventStatus: "https://schema.org/EventScheduled",
      sport: "American football",
      location: {
        "@type": "Place",
        name: "Lincoln Financial Field",
        address: {
          "@type": "PostalAddress",
          streetAddress: "1020 Pattison Avenue",
          addressLocality: "Philadelphia",
          addressRegion: "PA",
          postalCode: "19147",
          addressCountry: "US",
        },
      },
      organizer: { "@type": "SportsOrganization", name: "National Football League", url: "https://www.nfl.com/" },
      homeTeam: { "@type": "SportsTeam", name: "Philadelphia Eagles" },
      awayTeam: { "@type": "SportsTeam", name: "Seattle Seahawks" },
      performer: [
        { "@type": "SportsTeam", name: "Philadelphia Eagles" },
        { "@type": "SportsTeam", name: "Seattle Seahawks" },
      ],
    });
    expect(event).not.toHaveProperty("offers");
    expect(event).not.toHaveProperty("endDate");
  });

  it("supports date-only events without inventing teams, offers or an end time", () => {
    const event = buildSportsEventJsonLd({
      name: "Super Bowl LXI",
      url: "https://superbowl.gg/super-bowl",
      startDate: "2027-02-14",
      venue: "SoFi Stadium",
      organizer: { name: "National Football League", url: "https://www.nfl.com/" },
    });
    expect(event).toMatchObject({
      "@type": "SportsEvent",
      startDate: "2027-02-14",
      location: { address: { streetAddress: "1001 South Stadium Drive", postalCode: "90301", addressCountry: "US" } },
    });
    expect(event).not.toHaveProperty("performer");
    expect(event).not.toHaveProperty("offers");
    expect(event).not.toHaveProperty("endDate");
  });

  it("returns null instead of emitting incomplete or invalid events", () => {
    expect(buildSportsEventJsonLd({ ...game, venue: "Unverified venue" })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, venue: null })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, startDate: new Date("invalid") })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, url: "" })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, url: "not a url" })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, url: "/games/game-1" })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, url: "ftp://superbowl.gg/game-1" })).toBeNull();
    expect(buildSportsEventJsonLd({ ...game, name: " " })).toBeNull();

    for (const startDate of [
      "not-a-date",
      "2027-02-30",
      "2026-02-29",
      "12/19/2026 10:00 PM",
      "2026-12-19T22:00:00",
      "2026-12-19T25:00:00Z",
      "2026-12-19T22:00:00+15:00",
    ]) expect(buildSportsEventJsonLd({ ...game, startDate }), startDate).toBeNull();

    for (const startDate of [
      "2028-02-29",
      "2026-12-19T22:00:00Z",
      "2026-12-19T17:00:00-05:00",
      "2026-12-19T22:00:00.123Z",
    ]) expect(buildSportsEventJsonLd({ ...game, startDate }), startDate).not.toBeNull();
  });

  it("maps known statuses and omits unknown statuses and unverified NCAAF organizers", () => {
    expect(schemaEventStatus("SCHEDULED")).toBe("https://schema.org/EventScheduled");
    expect(schemaEventStatus("LIVE")).toBe("https://schema.org/EventInProgress");
    expect(schemaEventStatus("FINAL")).toBe("https://schema.org/EventCompleted");
    expect(schemaEventStatus("CANCELLED")).toBe("https://schema.org/EventCancelled");
    expect(schemaEventStatus("POSTPONED")).toBe("https://schema.org/EventPostponed");
    expect(schemaEventStatus("SUSPENDED")).toBe("https://schema.org/EventPostponed");
    expect(schemaEventStatus("RESCHEDULED")).toBe("https://schema.org/EventRescheduled");
    expect(schemaEventStatus("SOMETHING_NEW")).toBeNull();
    expect(schemaEventStatus(null)).toBeNull();

    const unknown = buildSportsEventJsonLd({ ...game, status: "SOMETHING_NEW" });
    expect(unknown).not.toBeNull();
    expect(unknown).not.toHaveProperty("eventStatus");
    const ncaaf = buildSportsEventJsonLd({ ...game, league: { slug: "NCAAF", name: "NCAAF" } });
    expect(ncaaf).not.toBeNull();
    expect(ncaaf).not.toHaveProperty("organizer");
  });
});

describe("venue address curation", () => {
  it("resolves current names, former names, punctuation and accents", () => {
    expect(findVenueLocation("Heinz Field")?.espnId).toBe("3752");
    expect(findVenueLocation("GEHA Field at Arrowhead Stadium")?.espnId).toBe("3622");
    expect(findVenueLocation("FC Bayern Munich Stadium")?.address.addressCountry).toBe("DE");
    expect(findVenueLocation("Maracana Stadium")?.espnId).toBe("11931");
    expect(findVenueLocation("Levis Stadium")?.espnId).toBe("4738");
    expect(findVenueLocation("US Bank Stadium")?.espnId).toBe("5239");
    expect(normalizeVenueName("  M&T Bank Stadium ")).toBe(normalizeVenueName("M and T Bank Stadium"));
  });

  it("covers every venue used by the 2026 NFL season feed", () => {
    const currentSeasonVenues = [
      "AT&T Stadium", "Acrisure Stadium", "Allegiant Stadium", "Arrowhead Stadium",
      "Bank of America Stadium", "Caesars Superdome", "Empower Field at Mile High",
      "Estadio Banorte", "EverBank Stadium", "FC Bayern Munich Stadium", "Ford Field",
      "Gillette Stadium", "Hard Rock Stadium", "Highmark Stadium", "Huntington Bank Field",
      "Lambeau Field", "Levi's Stadium", "Lincoln Financial Field", "Lucas Oil Stadium",
      "Lumen Field", "M&T Bank Stadium", "Maracanã Stadium", "Melbourne Cricket Ground",
      "Mercedes-Benz Stadium", "MetLife Stadium", "Nissan Stadium", "Northwest Stadium",
      "Paycor Stadium", "Raymond James Stadium", "Reliant Stadium", "Santiago Bernabéu",
      "SoFi Stadium", "Soldier Field", "Stade de France", "State Farm Stadium",
      "Tottenham Hotspur Stadium", "U.S. Bank Stadium", "Wembley Stadium",
    ];
    for (const name of currentSeasonVenues) expect(findVenueLocation(name), name).not.toBeNull();
  });

  it("keeps every curated address complete, sourced and uniquely keyed", () => {
    expect(VENUE_LOCATIONS.length).toBeGreaterThanOrEqual(38);
    const espnIds = new Set<string>();
    const aliasOwners = new Map<string, string>();
    for (const venue of VENUE_LOCATIONS) {
      expect(espnIds.has(venue.espnId), `duplicate ESPN id ${venue.espnId}`).toBe(false);
      espnIds.add(venue.espnId);
      expect(venue.source).toMatch(/^https:\/\//);
      expect(venue.names.length).toBeGreaterThan(0);
      expect(venue.address.streetAddress.trim()).not.toBe("");
      expect(venue.address.addressLocality.trim()).not.toBe("");
      expect(venue.address.addressRegion.trim()).not.toBe("");
      expect(venue.address.postalCode.trim()).not.toBe("");
      expect(venue.address.addressCountry).toMatch(/^[A-Z]{2}$/);
      for (const name of venue.names) {
        const key = normalizeVenueName(name);
        expect(aliasOwners.get(key) ?? venue.espnId, `duplicate alias ${name}`).toBe(venue.espnId);
        aliasOwners.set(key, venue.espnId);
      }
    }
  });
});

describe("schedule ItemList JSON-LD", () => {
  it("links canonical WebPages instead of emitting incomplete SportsEvents", () => {
    const list = buildWebPageItemListJsonLd("NFL Week 15", [
      { name: "Seahawks at Eagles", url: absoluteSiteUrl("/games/game-1") },
      { name: "Bears at Bills", url: absoluteSiteUrl("/games/game-2") },
    ]);
    expect(list).toMatchObject({
      "@type": "ItemList",
      name: "NFL Week 15",
      itemListElement: [
        { "@type": "ListItem", position: 1, item: { "@type": "WebPage", name: "Seahawks at Eagles", url: "https://superbowl.gg/games/game-1" } },
        { "@type": "ListItem", position: 2, item: { "@type": "WebPage", name: "Bears at Bills", url: "https://superbowl.gg/games/game-2" } },
      ],
    });
    expect(JSON.stringify(list)).not.toContain("SportsEvent");
    expect(JSON.stringify(list)).not.toContain("startDate");
  });
});

function collectPageFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return collectPageFiles(full);
    return entry.name === "page.tsx" ? [full] : [];
  });
}

describe("event schema usage", () => {
  it("does not allow pages to bypass the central event helper", () => {
    const appDir = new URL("../app", import.meta.url).pathname;
    const files = collectPageFiles(appDir);
    expect(files.length).toBeGreaterThan(30);
    for (const file of files) {
      expect(readFileSync(file, "utf8"), file).not.toContain('"@type": "SportsEvent"');
    }
  });

  it("keeps provider venues, localized list URLs and versioned event images at call sites", () => {
    const readAppFile = (path: string) => readFileSync(new URL(`../app/${path}`, import.meta.url), "utf8");
    for (const path of ["games/[gameId]/page.tsx", "blog/[slug]/page.tsx"]) {
      expect(readAppFile(path), path).not.toContain("venue: game.venue || game.homeTeam.stadium");
      expect(readAppFile(path), path).toContain("venue: game.venue");
    }
    for (const path of [
      "nfl/schedule/page.tsx",
      "nfl/scores/page.tsx",
      "nfl/tv-schedule/page.tsx",
      "nfl/week/[week]/page.tsx",
    ]) expect(readAppFile(path), path).toContain('absoluteSiteUrl(href(`/games/${game.id}`))');
    expect(readAppFile("super-bowl/page.tsx")).toContain("opengraph-image?v=${latest.number}");
  });
});
