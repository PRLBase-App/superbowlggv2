import { createHash } from "node:crypto";
import { Prisma, prisma } from "@sbgg/db";

type EvidenceFact = { id: string; value: string | number; source: string; observedAt: string };

function fact(id: string, value: string | number | null | undefined, source: string, observedAt: Date | null | undefined): EvidenceFact | null {
  return value == null ? null : { id, value, source, observedAt: (observedAt ?? new Date(0)).toISOString() };
}

/** Keep the article evidence bounded without losing observed scoring changes. */
export function selectEditorialPlays<T extends { homeScore: number | null; awayScore: number | null; description: string | null; type: string }>(events: T[]): T[] {
  let home = 0;
  let away = 0;
  const scoring = new Set<T>();
  for (const event of events) {
    if (event.homeScore == null || event.awayScore == null) continue;
    if (event.homeScore !== home || event.awayScore !== away) scoring.add(event);
    home = event.homeScore;
    away = event.awayScore;
  }
  const notable = events.filter((event) => scoring.has(event) || /touchdown|interception|fumble|field.goal|safety/i.test(`${event.type} ${event.description ?? ""}`));
  const selected = new Set([...scoring, ...notable.slice(0, 60)]);
  return events.filter((event) => selected.has(event));
}

export async function buildEvidenceBundle(gameId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { homeTeam: true, awayTeam: true, season: true, teamStats: true, playerStats: { include: { player: true }, orderBy: { playerId: "asc" } }, events: { where: { provider: "nflverse" }, orderBy: { sequence: "asc" }, take: 400 } },
  });
  if (!game) throw new Error("Editorial game not found");
  const editorialPlays = selectEditorialPlays(game.events);
  const [standings, recentGames, quoteRows] = await Promise.all([
    prisma.standing.findMany({ where: { seasonId: game.seasonId, teamId: { in: [game.homeTeamId, game.awayTeamId] } }, orderBy: { teamId: "asc" } }),
    prisma.game.findMany({
      where: { seasonId: game.seasonId, seasonType: "REGULAR", status: "FINAL", scheduledAt: { lt: game.scheduledAt }, OR: [{ homeTeamId: { in: [game.homeTeamId, game.awayTeamId] } }, { awayTeamId: { in: [game.homeTeamId, game.awayTeamId] } }] },
      include: { homeTeam: true, awayTeam: true }, orderBy: { scheduledAt: "desc" }, take: 8,
    }),
    prisma.marketQuoteSnapshot.findMany({ where: { mapping: { gameId, status: "VERIFIED" }, expiresAt: { gt: new Date() } }, include: { mapping: true }, orderBy: { observedAt: "desc" }, take: 12 }),
  ]);
  const facts: EvidenceFact[] = [
    fact("game.kickoff", game.scheduledAt.toISOString(), "sports schedule", game.providerUpdatedAt),
    fact("game.kickoffEastern", new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(game.scheduledAt), "sports schedule (Eastern Time)", game.providerUpdatedAt),
    fact("game.week", game.week, "sports schedule", game.providerUpdatedAt),
    fact("game.home", game.homeTeam.name, "team database", game.homeTeam.updatedAt),
    fact("game.away", game.awayTeam.name, "team database", game.awayTeam.updatedAt),
    ...(game.status === "FINAL" ? [
      fact("game.homeScore", game.homeScore, game.liveSource ?? "sports provider", game.providerUpdatedAt),
      fact("game.awayScore", game.awayScore, game.liveSource ?? "sports provider", game.providerUpdatedAt),
    ] : []),
    // Current standings are not an as-of-game snapshot. A historical recap
    // must not present later results as the record immediately after this game.
    ...(game.status === "FINAL" ? [] : standings).flatMap((row) => [
      fact(`standing.${row.teamId}.wins`, row.wins, "season standings", row.lastUpdated),
      fact(`standing.${row.teamId}.losses`, row.losses, "season standings", row.lastUpdated),
      fact(`standing.${row.teamId}.ties`, row.ties, "season standings", row.lastUpdated),
      fact(`standing.${row.teamId}.pointsFor`, row.pointsFor, "season standings", row.lastUpdated),
      fact(`standing.${row.teamId}.pointsAgainst`, row.pointsAgainst, "season standings", row.lastUpdated),
    ]),
    ...game.teamStats.flatMap((row) => [
      fact(`team.${row.teamId}.yards`, row.totalYards, row.source ?? "box score", row.sourceUpdatedAt ?? row.fetchedAt),
      fact(`team.${row.teamId}.turnovers`, row.turnovers, row.source ?? "box score", row.sourceUpdatedAt ?? row.fetchedAt),
    ]),
    ...game.playerStats.flatMap((row) => [
      fact(`player.${row.playerId}.name`, row.player.name, "roster", row.player.updatedAt),
      fact(`player.${row.playerId}.passingYards`, row.passingYards, row.source ?? "player box score", row.sourceUpdatedAt ?? row.fetchedAt),
      fact(`player.${row.playerId}.rushingYards`, row.rushingYards, row.source ?? "player box score", row.sourceUpdatedAt ?? row.fetchedAt),
      fact(`player.${row.playerId}.receivingYards`, row.receivingYards, row.source ?? "player box score", row.sourceUpdatedAt ?? row.fetchedAt),
    ]),
    ...recentGames.flatMap((row) => [
      fact(`recent.${row.id}.homeScore`, row.homeScore, row.liveSource ?? "sports provider", row.providerUpdatedAt),
      fact(`recent.${row.id}.awayScore`, row.awayScore, row.liveSource ?? "sports provider", row.providerUpdatedAt),
    ]),
    ...editorialPlays.flatMap((row) => [
      fact(`play.${row.providerEventKey}.homeScore`, row.homeScore, "nflverse play by play", row.providerUpdatedAt ?? row.observedAt),
      fact(`play.${row.providerEventKey}.awayScore`, row.awayScore, "nflverse play by play", row.providerUpdatedAt ?? row.observedAt),
    ]),
    ...quoteRows.map((row) => fact(`market.${row.id}.price`, row.price, row.source, row.observedAt)),
  ].filter((entry): entry is EvidenceFact => entry != null);
  const bundle = {
    gameId: game.id, season: game.season.year, status: game.status,
    teams: { home: { id: game.homeTeamId, name: game.homeTeam.name, slug: game.homeTeam.slug }, away: { id: game.awayTeamId, name: game.awayTeam.name, slug: game.awayTeam.slug } },
    kickoff: game.scheduledAt.toISOString(),
    recentGames: recentGames.map((row) => ({ id: row.id, home: row.homeTeam.name, away: row.awayTeam.name, homeScore: row.homeScore, awayScore: row.awayScore, seasonType: row.seasonType, scheduledAt: row.scheduledAt.toISOString() })),
    plays: editorialPlays.map((row) => ({ id: row.providerEventKey, sequence: row.sequence, quarter: row.quarter, clock: row.clock, description: row.description, homeScore: row.homeScore, awayScore: row.awayScore, observedAt: row.observedAt.toISOString(), source: row.provider })),
    fullPlayCount: game.events.length,
    playsAvailable: game.events.length > 0,
    boxScoreAvailable: game.teamStats.length >= 2 && game.playerStats.length > 0,
    sources: [
      { title: "Superbowl.gg game center", url: `https://superbowl.gg/games/${game.id}` },
      { title: "nflverse data releases", url: "https://github.com/nflverse/nflverse-data/releases" },
      { title: "NFL schedule", url: "https://www.nfl.com/schedules/" },
    ],
    facts,
  };
  const evidenceVersion = createHash("sha256").update(JSON.stringify(bundle)).digest("hex");
  return { bundle, evidenceVersion, readyForRecap: bundle.boxScoreAvailable || bundle.playsAvailable };
}

async function ensureMissingDataDraft(gameId: string, title: string, slug: string, evidenceVersion: string): Promise<string> {
  const author = await prisma.articleAuthor.upsert({
    where: { slug: "superbowl-gg-editorial" },
    update: {},
    create: { slug: "superbowl-gg-editorial", name: "Superbowl.gg Editorial", type: "ORGANIZATION", bio: "Source-backed NFL analysis from the Superbowl.gg editorial desk." },
  });
  const article = await prisma.article.upsert({
    where: { slug },
    update: {},
    create: {
      slug, title: `${title}: recap awaiting verified data`, excerpt: "The final score is recorded, but the full verified box score and play data are not available yet.",
      body: `Editorial draft. Game: ${title}. The recap will be written after the postgame box score or nflverse play by play is available. Evidence version: ${evidenceVersion}. No player or scoring claims are made in this draft.`,
      category: "Game Recap", tags: ["NFL recap"], status: "DRAFT", authorId: author.id,
      sourceLinks: [{ title: "nflverse data releases", url: "https://github.com/nflverse/nflverse-data/releases" }],
    },
  });
  await prisma.articleGame.upsert({
    where: { gameId_role: { gameId, role: "RECAP" } },
    create: { gameId, role: "RECAP", articleId: article.id },
    update: {},
  });
  return article.id;
}

export async function enqueueEditorialJobs(now = new Date()): Promise<number> {
  const lastRun = await prisma.appSetting.findUnique({ where: { key: "editorial.last_enqueued_at" } });
  if (lastRun && now.getTime() - Date.parse(lastRun.value) < 15 * 60_000) return 0;
  // A crashed external writer must not strand a claim forever. AGY has at
  // most three attempts, with the count preserved for audit.
  const staleClaims = await prisma.editorialJob.findMany({
    where: { status: "CLAIMED", claimedAt: { lt: new Date(now.getTime() - 30 * 60_000) } },
    select: { id: true, agent: true, attempts: true },
  });
  for (const job of staleClaims) {
    await prisma.editorialJob.updateMany({
      where: { id: job.id, status: "CLAIMED" },
      data: { status: job.attempts < 3 ? "RETRY" : "FAILED", claimedAt: null, error: "Writer claim expired after 30 minutes" },
    });
  }
  const firstRun = !lastRun;
  // A queued job may outlive the rolling discovery window. Keep its evidence
  // current until a writer claims it, even after the game's first week ends.
  const refreshable = await prisma.editorialJob.findMany({
    where: { status: { in: ["PENDING", "RETRY", "NEEDS_DATA"] } },
    select: { gameId: true, type: true },
  });
  const pendingPreviews = refreshable.filter((job) => job.type === "PREVIEW").map((job) => job.gameId);
  const pendingRecaps = refreshable.filter((job) => job.type === "RECAP").map((job) => job.gameId);
  const upcoming = await prisma.game.findMany({
    where: { season: { isCurrent: true, league: { slug: "NFL" } }, status: "SCHEDULED", OR: [
      { scheduledAt: { gte: new Date(now.getTime() + (firstRun ? 0 : 36) * 60 * 60_000), lte: new Date(now.getTime() + (firstRun ? 7 * 24 : 48) * 60 * 60_000) } },
      { id: { in: pendingPreviews }, scheduledAt: { gte: now } },
    ] },
    include: { homeTeam: true, awayTeam: true }, orderBy: { scheduledAt: "asc" },
  });
  const finished = await prisma.game.findMany({
    where: { season: { isCurrent: true, league: { slug: "NFL" } }, status: "FINAL", OR: [
      { scheduledAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60_000), lte: now }, OR: [
        { finalObservedAt: { lte: new Date(now.getTime() - 90 * 60_000) } },
        { finalObservedAt: null, scheduledAt: { lte: new Date(now.getTime() - 5 * 60 * 60_000) } },
      ] },
      { id: { in: pendingRecaps }, scheduledAt: { lte: now } },
    ] },
    include: { homeTeam: true, awayTeam: true }, orderBy: { scheduledAt: "asc" },
  });
  let created = 0;
  for (const [type, games] of [["PREVIEW", upcoming], ["RECAP", finished]] as const) {
    for (const game of games) {
      const existing = await prisma.editorialJob.findUnique({ where: { gameId_type: { gameId: game.id, type } } });
      if (existing && ["PUBLISHED", "CLAIMED", "FAILED", "DRAFT"].includes(existing.status)) continue;
      const { bundle, evidenceVersion, readyForRecap } = await buildEvidenceBundle(game.id);
      const ready = type === "PREVIEW" || readyForRecap;
      const draftId = type === "RECAP" && !ready
        ? await ensureMissingDataDraft(game.id, `${game.awayTeam.name} at ${game.homeTeam.name}`, `${game.seasonId}-${game.id}-recap`, evidenceVersion)
        : existing?.articleId ?? null;
      await prisma.editorialJob.upsert({
        where: { gameId_type: { gameId: game.id, type } },
        create: { gameId: game.id, type, evidenceVersion, evidence: bundle as unknown as Prisma.InputJsonValue, status: ready ? "PENDING" : "NEEDS_DATA", articleId: draftId, error: ready ? null : "Verified box score or postgame play by play is unavailable" },
        update: { evidenceVersion, evidence: bundle as unknown as Prisma.InputJsonValue, status: ready ? "PENDING" : "NEEDS_DATA", articleId: draftId, error: ready ? null : "Verified box score or postgame play by play is unavailable" },
      });
      if (!existing) created++;
      if (!ready) console.warn(`[editorial] recap draft waiting for data: ${game.id}`);
    }
  }
  await prisma.appSetting.upsert({ where: { key: "editorial.last_enqueued_at" }, create: { key: "editorial.last_enqueued_at", value: now.toISOString(), group: "editorial" }, update: { value: now.toISOString() } });
  return created;
}
