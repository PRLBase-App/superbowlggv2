import { NFL_TIME_ZONE, kickoffDisplay } from "@sbgg/core";
import { gamesBehind, sortStandings, type StandingRow } from "./standings";

/**
 * Answer-first summaries for search engines and AI answer engines (Bing/Copilot, ChatGPT search,
 * Perplexity). Every sentence is derived from stored provider data; nothing is guessed.
 */

export function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`;
}

export function recordText(row: { wins: number; losses: number; ties: number }): string {
  return `${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""}`;
}

export function asOfDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: NFL_TIME_ZONE });
}

type SummaryGame = {
  id: string;
  status: string;
  week: number;
  seasonType: string;
  scheduledAt: Date;
  homeTeamId: string;
  homeScore: number;
  awayScore: number;
  homeTeam: { name: string; abbreviation: string };
  awayTeam: { name: string; abbreviation: string };
};

export interface TeamSnapshot {
  record: string | null;
  divisionRank: number | null;
  division: string | null;
  leaderName: string | null;
  gamesBack: number | null;
  lastGame: { text: string; id: string } | null;
  nextGame: { text: string; id: string } | null;
  answer: string;
  faq: Array<{ question: string; answer: string }>;
}

export function teamSnapshot(
  team: { id: string; name: string; division: string | null; conference: string | null },
  divisionRows: Array<StandingRow & { lastUpdated: Date; team: StandingRow["team"] & { id?: string } }>,
  games: SummaryGame[],
  now = new Date(),
): TeamSnapshot {
  const sorted = sortStandings(divisionRows);
  const index = sorted.findIndex((row) => row.team.slug && row.team.name === team.name);
  const own = index >= 0 ? sorted[index]! : null;
  const leader = sorted[0] ?? null;
  const divisionRank = own ? own.divisionRank ?? index + 1 : null;
  const gamesBack = own && leader ? gamesBehind(own.wins, own.losses, own.ties, leader.wins, leader.losses, leader.ties) : null;
  const finals = games.filter((game) => game.status === "FINAL").sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  const upcoming = games.filter((game) => game.status === "SCHEDULED" && game.scheduledAt > now).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());

  const describe = (game: SummaryGame, withResult: boolean) => {
    const home = game.homeTeamId === team.id;
    const opponent = home ? game.awayTeam.name : game.homeTeam.name;
    const own = home ? game.homeScore : game.awayScore;
    const opp = home ? game.awayScore : game.homeScore;
    const label = game.seasonType === "POST" ? "playoffs" : `Week ${game.week}`;
    if (withResult) return `${own > opp ? "won" : own < opp ? "lost" : "tied"} ${own}-${opp} ${home ? "vs." : "at"} the ${opponent} (${label})`;
    return `${home ? "host" : "visit"} the ${opponent} on ${kickoffDisplay(game.scheduledAt).replace(/,([^,]*)$/, " at$1")} (${label})`;
  };
  const lastGame = finals[0] ? { id: finals[0].id, text: describe(finals[0], true) } : null;
  const nextGame = upcoming[0] ? { id: upcoming[0].id, text: describe(upcoming[0], false) } : null;
  const division = team.division ?? null;
  const record = own ? recordText(own) : null;

  const parts: string[] = [];
  if (own && record) {
    const date = asOfDate(own.lastUpdated);
    const place = divisionRank && division
      ? `, ${ordinal(divisionRank)} in the ${division}${divisionRank > 1 && leader && gamesBack ? ` and ${gamesBack} game${gamesBack === 1 ? "" : "s"} behind the ${leader.team.name}` : divisionRank === 1 ? "" : ""}`
      : "";
    parts.push(`As of ${date}, the ${team.name} are ${record}${place}${divisionRank === 1 && division ? `, leading the ${division}` : ""}.`);
    parts.push(`They have scored ${own.pointsFor} points and allowed ${own.pointsAgainst}.`);
  } else {
    parts.push(`The ${team.name} have no completed regular-season games in the current standings yet.`);
  }
  if (lastGame) parts.push(`Most recently they ${lastGame.text}.`);
  if (nextGame) parts.push(`Next, they ${nextGame.text}.`);

  const faq: TeamSnapshot["faq"] = [];
  if (record) faq.push({ question: `What is the ${team.name}' record?`, answer: `The ${team.name} are ${record} in the current NFL regular season${own ? ` (${own.pointsFor} points scored, ${own.pointsAgainst} allowed)` : ""}.` });
  if (divisionRank && division) faq.push({ question: `Where are the ${team.name} in the ${division} standings?`, answer: `The ${team.name} are ${ordinal(divisionRank)} in the ${division}${divisionRank > 1 && leader && gamesBack ? `, ${gamesBack} game${gamesBack === 1 ? "" : "s"} behind the ${leader.team.name}` : ""}.` });
  if (nextGame) faq.push({ question: `When do the ${team.name} play next?`, answer: `The ${team.name} ${nextGame.text}.` });
  if (lastGame) faq.push({ question: `Did the ${team.name} win their last game?`, answer: `In their last game the ${team.name} ${lastGame.text}.` });

  return { record, divisionRank, division, leaderName: leader?.team.name ?? null, gamesBack, lastGame, nextGame, answer: parts.join(" "), faq };
}

export function faqJsonLd(faq: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
  };
}

type LeagueRow = StandingRow & { lastUpdated: Date };

/** League-wide standings summary: division leaders and best records, for /nfl/standings. */
export function standingsSummary(rows: LeagueRow[]) {
  const divisions = new Map<string, LeagueRow[]>();
  for (const row of rows) {
    const division = row.team.division;
    if (!division) continue;
    divisions.set(division, [...(divisions.get(division) ?? []), row]);
  }
  const leaders = [...divisions.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([division, members]) => ({ division, leader: sortStandings(members)[0]! }));
  const best = sortStandings(rows).slice(0, 1)[0] ?? null;
  const updated = rows.length ? new Date(Math.max(...rows.map((row) => row.lastUpdated.getTime()))) : null;
  const played = rows.some((row) => row.wins + row.losses + row.ties > 0);
  const answer = !played || !updated
    ? "No regular-season games have been completed yet, so every team is 0-0."
    : `As of ${asOfDate(updated)}, the ${best ? `${best.team.name} have the NFL's best record at ${recordText(best)}` : "standings are updated"}. Division leaders: ${leaders.map(({ division, leader }) => `${division} – ${leader.team.shortName ?? leader.team.name} (${recordText(leader)})`).join("; ")}.`;
  const faq = played ? [
    ...(best ? [{ question: "Who has the best record in the NFL right now?", answer: `The ${best.team.name} lead the NFL at ${recordText(best)}.` }] : []),
    ...leaders.map(({ division, leader }) => ({ question: `Who is leading the ${division}?`, answer: `The ${leader.team.name} lead the ${division} at ${recordText(leader)}.` })),
  ] : [];
  return { answer, faq, leaders, updated };
}
