import { Prisma, prisma } from "@sbgg/db";
import { editorialSubmissionSchema, validateEditorialSubmission, type EvidenceBundle } from "@sbgg/core";
import { buildEvidenceBundle } from "./editorial";

/**
 * Data-driven editorial writer. Turns a game's evidence bundle into a short preview or recap in which every
 * number cites its evidence ([[E:fact.id]], stripped when rendered). Uses the same validation as external
 * writers and only publishes when it passes and `editorial.autoPublish` is on. No generative text.
 */
export const WRITER_AGENT = "sbgg-writer";

type Bundle = Awaited<ReturnType<typeof buildEvidenceBundle>>["bundle"];
type Team = Bundle["teams"]["home"];
export interface Draft { title: string; slug: string; excerpt: string; body: string; tags: string[]; sourceLinks: { title: string; url: string }[] }

function facts(bundle: Bundle) {
  const map = new Map(bundle.facts.map((item) => [item.id, item.value]));
  const num = (id: string) => { const value = map.get(id); return typeof value === "number" ? value : typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : null; };
  const text = (id: string) => { const value = map.get(id); return value == null ? null : String(value); };
  const cite = (...ids: string[]) => ids.filter((id) => map.has(id)).map((id) => ` [[E:${id}]]`).join("");
  return { map, num, text, cite };
}

const nick = (team: Team) => team.name.split(" ").at(-1) ?? team.name;
const teamLink = (team: Team) => `[${team.name}](/nfl/teams/${team.slug})`;
const SAFE_ID = /^[A-Za-z0-9_.:-]+$/;

export function easternDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function quarterLabel(quarter: number | null): string {
  if (!quarter) return "Q?";
  return quarter >= 5 ? "OT" : `Q${quarter}`;
}

interface ScoringEvent { id: string; quarter: number | null; team: "home" | "away"; points: number; label: string; home: number; away: number }

/** Score changes from the play list, with a PAT or two-point try folded into its touchdown. */
export function scoringEvents(plays: Bundle["plays"]): ScoringEvent[] {
  const events: ScoringEvent[] = [];
  let home = 0;
  let away = 0;
  for (const play of plays) {
    if (play.homeScore == null || play.awayScore == null || !SAFE_ID.test(play.id)) continue;
    const homeDiff = play.homeScore - home;
    const awayDiff = play.awayScore - away;
    if (homeDiff < 0 || awayDiff < 0) {
      // Score went back (overturned or corrected play): drop that team's last score so a re-scored play is counted once.
      for (const [team, diff] of [["home", homeDiff], ["away", awayDiff]] as const) {
        if (diff >= 0) continue;
        const index = events.map((event) => event.team).lastIndexOf(team);
        if (index >= 0) events.splice(index, 1);
      }
      home = play.homeScore;
      away = play.awayScore;
      continue;
    }
    home = play.homeScore;
    away = play.awayScore;
    if (homeDiff <= 0 && awayDiff <= 0) continue;
    const team = homeDiff > 0 ? "home" : "away";
    const points = Math.max(homeDiff, awayDiff);
    const description = play.description ?? "";
    const label = /field goal/i.test(description) && points === 3 ? "field goal"
      : /safety/i.test(description) && points === 2 ? "safety"
      : points >= 6 ? "touchdown"
      : points === 1 ? "extra point"
      : points === 2 ? "two-point conversion"
      : points === 3 ? "field goal" : "score";
    const previous = events.at(-1);
    if (previous && previous.team === team && previous.label === "touchdown" && (label === "extra point" || label === "two-point conversion")) {
      events[events.length - 1] = { ...previous, id: play.id, points: previous.points + points, label: label === "extra point" ? "touchdown (extra point good)" : "touchdown and two-point conversion", home, away };
      continue;
    }
    events.push({ id: play.id, quarter: play.quarter == null ? null : Number(play.quarter) || null, team, points, label, home, away });
  }
  return events;
}

function topPerformer(bundle: Bundle, stat: "passingYards" | "rushingYards" | "receivingYards") {
  const { num, text } = facts(bundle);
  let best: { id: string; name: string; value: number } | null = null;
  for (const item of bundle.facts) {
    const match = new RegExp(`^player\\.(.+)\\.${stat}$`).exec(item.id);
    if (!match) continue;
    const value = num(item.id);
    const name = text(`player.${match[1]}.name`);
    if (value == null || value <= 0 || !name || /\d/.test(name)) continue;
    if (!best || value > best.value) best = { id: item.id, name, value };
  }
  return best;
}

export function writeRecap(bundle: Bundle): Draft | null {
  const { num, text, cite } = facts(bundle);
  const homeScore = num("game.homeScore");
  const awayScore = num("game.awayScore");
  const week = num("game.week");
  const kickoff = text("game.kickoffEastern");
  if (bundle.status !== "FINAL" || homeScore == null || awayScore == null || !(bundle.boxScoreAvailable || bundle.playsAvailable)) return null;
  const { home, away } = bundle.teams;
  const tie = homeScore === awayScore;
  const [winner, loser] = homeScore > awayScore ? [home, away] : [away, home];
  const hi = Math.max(homeScore, awayScore);
  const lo = Math.min(homeScore, awayScore);
  const lines: string[] = [];
  const when = `${kickoff ? ` on ${kickoff}` : ""}${week ? ` in Week ${week}` : ""}`;
  lines.push(tie
    ? `${teamLink(away)} and ${teamLink(home)} played to a ${hi}-${lo} tie${when}.${cite("game.homeScore", "game.awayScore", "game.kickoffEastern", "game.week")}`
    : `${teamLink(winner)} beat ${teamLink(loser)} ${hi}-${lo}${when}.${cite("game.homeScore", "game.awayScore", "game.kickoffEastern", "game.week")}`);
  lines.push("");

  const scoring = scoringEvents(bundle.plays);
  if (scoring.length) {
    lines.push("## Scoring summary", "");
    for (const event of scoring.slice(0, 22)) {
      const scorer = event.team === "home" ? home : away;
      lines.push(`- ${quarterLabel(event.quarter)}: ${nick(scorer)} ${event.label}. ${nick(away)} ${event.away}, ${nick(home)} ${event.home}.${cite(`play.${event.id}.homeScore`, `play.${event.id}.awayScore`)}`);
    }
    lines.push("");
  }

  const teamRows = [away, home].flatMap((team) => {
    const id = team.id;
    const yards = num(`team.${id}.yards`);
    const turnovers = num(`team.${id}.turnovers`);
    if (yards == null && turnovers == null) return [];
    const parts = [yards != null ? `${yards} total yards` : null, turnovers != null ? `${turnovers} turnover${turnovers === 1 ? "" : "s"}` : null].filter(Boolean);
    return [`- ${nick(team)}: ${parts.join(", ")}.${cite(`team.${id}.yards`, `team.${id}.turnovers`)}`];
  });
  if (teamRows.length) lines.push("## Team stats", "", ...teamRows, "");

  const performers = ([["Passing", "passingYards"], ["Rushing", "rushingYards"], ["Receiving", "receivingYards"]] as const).flatMap(([label, stat]) => {
    const best = topPerformer(bundle, stat);
    return best ? [`- ${label}: ${best.name}, ${best.value} yards.${cite(best.id)}`] : [];
  });
  if (performers.length) lines.push("## Top performers", "", ...performers, "");

  lines.push("## Go deeper", "");
  lines.push(`Replay every drive, the full box score and the win-probability chart in the [game center](/games/${bundle.gameId}). See where both teams stand in the [NFL standings](/nfl/standings) and what comes next on the [NFL schedule](/nfl/schedule).`);

  const date = easternDate(bundle.kickoff);
  return {
    title: tie ? `${away.name} and ${home.name} tie ${hi}-${lo}${week ? `: Week ${week} recap` : " recap"}` : `${winner.name} beat ${loser.name} ${hi}-${lo}${week ? `: Week ${week} recap` : " recap"}`,
    slug: `${away.slug}-at-${home.slug}-recap-${date}`,
    excerpt: tie
      ? `${away.name} and ${home.name} finished tied ${hi}-${lo}. Scoring summary${teamRows.length ? ", team stats and top performers" : ""} from the verified game data.`
      : `${winner.name} beat ${loser.name} ${hi}-${lo}. Scoring summary${teamRows.length ? ", team stats and top performers" : ""} from the verified game data.`,
    body: lines.join("\n"),
    tags: ["NFL recap", ...(week ? [`Week ${week}`] : []), home.name, away.name],
    sourceLinks: bundle.sources,
  };
}

export function writePreview(bundle: Bundle, now = new Date()): Draft | null {
  const { num, text, cite } = facts(bundle);
  if (bundle.status !== "SCHEDULED" || Date.parse(bundle.kickoff) <= now.getTime()) return null;
  const week = num("game.week");
  const kickoff = text("game.kickoffEastern");
  const { home, away } = bundle.teams;
  const lines: string[] = [];
  lines.push(`${teamLink(away)} visit ${teamLink(home)}${week ? ` in Week ${week}` : ""}${kickoff ? `, kicking off ${kickoff}` : ""}.${cite("game.week", "game.kickoffEastern")}`, "");

  const record = (team: Team) => {
    const id = team.id;
    const wins = num(`standing.${id}.wins`);
    const losses = num(`standing.${id}.losses`);
    const ties = num(`standing.${id}.ties`);
    const pointsFor = num(`standing.${id}.pointsFor`);
    const pointsAgainst = num(`standing.${id}.pointsAgainst`);
    if (wins == null || losses == null) return null;
    return { id, wins, losses, ties: ties ?? 0, pointsFor, pointsAgainst };
  };
  const awayRecord = record(away);
  const homeRecord = record(home);
  const recordLines = ([[away, awayRecord], [home, homeRecord]] as const).flatMap(([team, row]) => {
    if (!row) return [];
    const points = row.pointsFor != null && row.pointsAgainst != null ? `, with ${row.pointsFor} points scored and ${row.pointsAgainst} allowed` : "";
    return [`- ${teamLink(team)}: ${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""}${points}.${cite(`standing.${row.id}.wins`, `standing.${row.id}.losses`, `standing.${row.id}.ties`, `standing.${row.id}.pointsFor`, `standing.${row.id}.pointsAgainst`)}`];
  });
  if (recordLines.length) lines.push("## Season records", "", ...recordLines, "");

  const recent = bundle.recentGames.filter((game) => SAFE_ID.test(game.id) && game.homeScore != null && game.awayScore != null).slice(0, 6);
  if (recent.length) {
    lines.push("## Recent results", "");
    for (const game of recent) lines.push(`- ${game.away} ${game.awayScore} at ${game.home} ${game.homeScore}.${cite(`recent.${game.id}.homeScore`, `recent.${game.id}.awayScore`)}`);
    lines.push("");
  }

  const watch: string[] = [];
  if (awayRecord?.pointsFor != null && homeRecord?.pointsFor != null && awayRecord.pointsFor !== homeRecord.pointsFor) {
    const [more, less] = awayRecord.pointsFor > homeRecord.pointsFor ? [away, home] : [home, away];
    watch.push(`- Offense: the ${nick(more)} have scored more points this season than the ${nick(less)}.`);
  }
  if (awayRecord?.pointsAgainst != null && homeRecord?.pointsAgainst != null && awayRecord.pointsAgainst !== homeRecord.pointsAgainst) {
    const [stingier, other] = awayRecord.pointsAgainst < homeRecord.pointsAgainst ? [away, home] : [home, away];
    watch.push(`- Defense: the ${nick(stingier)} have allowed fewer points than the ${nick(other)}.`);
  }
  if (awayRecord && homeRecord) {
    const pct = (row: { wins: number; losses: number; ties: number }) => (row.wins + row.ties / 2) / Math.max(1, row.wins + row.losses + row.ties);
    const diff = pct(awayRecord) - pct(homeRecord);
    if (Math.abs(diff) > 0.01) watch.push(diff > 0
      ? `- Form: the ${nick(away)} bring the better record on the road, while the ${nick(home)} have home field.`
      : `- Form: the ${nick(home)} have both the better record and home field.`);
  }
  if (watch.length) lines.push("## What to watch", "", ...watch, "");

  lines.push("## Make your pick", "");
  lines.push(`Make a free one-tap pick and follow live odds and Polymarket prices in the [game center](/games/${bundle.gameId}). Prediction markets carry risk; please play responsibly ([responsible gaming](/responsible-gaming)).`);

  const date = easternDate(bundle.kickoff);
  return {
    title: `${away.name} at ${home.name} preview${week ? `: Week ${week}` : ""} kickoff, records and form`,
    slug: `${away.slug}-at-${home.slug}-preview-${date}`,
    excerpt: `${away.name} at ${home.name}: kickoff time, season records, recent results and what to watch${week ? ` ahead of Week ${week}` : ""}.`,
    body: lines.join("\n"),
    tags: ["NFL preview", ...(week ? [`Week ${week}`] : []), home.name, away.name],
    sourceLinks: bundle.sources,
  };
}

const submissionShape = editorialSubmissionSchema.omit({ agent: true, evidenceVersion: true });

/** Validation errors for a draft, identical to the checks applied to external writers. */
export function draftErrors(draft: Draft, bundle: Bundle, type: string): string[] {
  const parsed = submissionShape.safeParse(draft);
  if (!parsed.success) return parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  return validateEditorialSubmission({ ...parsed.data, agent: "agy", evidenceVersion: "0".repeat(64) }, bundle as unknown as EvidenceBundle, type);
}

/** Claim pending jobs, write and validate articles, publish the valid ones. Recent recaps and the next previews first. */
export async function runEditorialWriter(limit = 10, now = new Date()): Promise<{ processed: number; published: number; drafts: number; expired: number }> {
  const flag = await prisma.featureFlag.findUnique({ where: { key: "editorial.autoPublish" }, select: { enabled: true } });
  const expired = await prisma.editorialJob.updateMany({
    where: { type: "PREVIEW", status: { in: ["PENDING", "RETRY"] }, game: { scheduledAt: { lte: now } } },
    data: { status: "EXPIRED", error: "Kickoff passed before a preview was written", claimedAt: null },
  });
  const [previews, recaps] = await Promise.all([
    prisma.editorialJob.findMany({ where: { type: "PREVIEW", status: { in: ["PENDING", "RETRY"] }, game: { scheduledAt: { gt: now, lte: new Date(now.getTime() + 4 * 86_400_000) } } }, orderBy: { game: { scheduledAt: "asc" } }, take: limit, select: { id: true } }),
    prisma.editorialJob.findMany({ where: { type: "RECAP", status: { in: ["PENDING", "RETRY"] }, game: { status: "FINAL" } }, orderBy: { game: { scheduledAt: "desc" } }, take: limit, select: { id: true } }),
  ]);
  const queue = [...previews.slice(0, Math.ceil(limit / 2)), ...recaps].slice(0, limit);
  let published = 0;
  let drafts = 0;
  const author = await prisma.articleAuthor.upsert({
    where: { slug: "superbowl-gg-editorial" }, update: {},
    create: { slug: "superbowl-gg-editorial", name: "Superbowl.gg Editorial", type: "ORGANIZATION", bio: "Source-backed NFL analysis from the Superbowl.gg editorial desk." },
  });
  for (const { id } of queue) {
    const claimed = await prisma.editorialJob.updateMany({ where: { id, status: { in: ["PENDING", "RETRY"] } }, data: { status: "CLAIMED", agent: WRITER_AGENT, claimedAt: new Date(), attempts: { increment: 1 } } });
    if (claimed.count !== 1) continue;
    const job = await prisma.editorialJob.findUniqueOrThrow({ where: { id } });
    try {
      const { bundle, evidenceVersion } = await buildEvidenceBundle(job.gameId);
      const draft = job.type === "RECAP" ? writeRecap(bundle) : writePreview(bundle, now);
      if (!draft) {
        await prisma.editorialJob.update({ where: { id }, data: { status: job.type === "RECAP" ? "NEEDS_DATA" : "EXPIRED", claimedAt: null, evidenceVersion, evidence: bundle as unknown as Prisma.InputJsonValue } });
        continue;
      }
      const errors = draftErrors(draft, bundle, job.type);
      const slugOwner = await prisma.article.findUnique({ where: { slug: draft.slug }, select: { id: true } });
      if (slugOwner && slugOwner.id !== job.articleId) errors.push("Article slug is already in use");
      const publish = errors.length === 0 && flag?.enabled === true;
      const status = publish ? "PUBLISHED" : "DRAFT";
      const data = {
        slug: slugOwner && slugOwner.id !== job.articleId ? `${job.gameId}-${job.type.toLowerCase()}-review` : draft.slug,
        title: draft.title, excerpt: draft.excerpt, body: draft.body,
        category: job.type === "RECAP" ? "Game Recap" : "Game Preview", tags: draft.tags,
        status: status as "PUBLISHED" | "DRAFT", authorId: author.id,
        sourceLinks: draft.sourceLinks as Prisma.InputJsonValue,
        publishedAt: publish ? new Date() : null,
      };
      await prisma.$transaction(async (tx) => {
        const saved = job.articleId ? await tx.article.update({ where: { id: job.articleId }, data }) : await tx.article.create({ data });
        await tx.articleGame.upsert({ where: { gameId_role: { gameId: job.gameId, role: job.type } }, create: { gameId: job.gameId, role: job.type, articleId: saved.id }, update: { articleId: saved.id } });
        await tx.editorialJob.update({ where: { id }, data: { status, articleId: saved.id, evidenceVersion, evidence: bundle as unknown as Prisma.InputJsonValue, error: errors.length ? errors.join("; ").slice(0, 2000) : null, claimedAt: null } });
      });
      if (publish) published += 1; else drafts += 1;
      if (errors.length) console.warn(`[editorial] ${job.type.toLowerCase()} for ${job.gameId} kept as draft: ${errors.slice(0, 3).join("; ")}`);
    } catch (error) {
      await prisma.editorialJob.update({ where: { id }, data: { status: job.attempts + 1 < 3 ? "RETRY" : "FAILED", claimedAt: null, error: error instanceof Error ? error.message.slice(0, 500) : "Writer failed" } });
    }
  }
  return { processed: queue.length, published, drafts, expired: expired.count };
}
