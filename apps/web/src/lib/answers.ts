import { NFL_TIME_ZONE, kickoffDisplay } from "@sbgg/core";
import { gamesBehind, sortStandings, type StandingRow } from "./standings";
import { makeI18n, type I18n } from "@/i18n/translate";

const EN = makeI18n("en");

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
  /** First sentence of the answer (record and place); dates like "28. September" make splitting on periods unsafe. */
  headline: string;
  /** `spoilerId`: the game whose result the answer gives away (covered in spoiler-free mode). */
  faq: Array<{ question: string; answer: string; spoilerId?: string }>;
}

export function teamSnapshot(
  team: { id: string; name: string; division: string | null; conference: string | null },
  divisionRows: Array<StandingRow & { lastUpdated: Date; team: StandingRow["team"] & { id?: string } }>,
  games: SummaryGame[],
  now = new Date(),
  i18n: I18n = EN,
): TeamSnapshot {
  const sorted = sortStandings(divisionRows);
  const index = sorted.findIndex((row) => row.team.slug && row.team.name === team.name);
  const own = index >= 0 ? sorted[index]! : null;
  const leader = sorted[0] ?? null;
  const divisionRank = own ? own.divisionRank ?? index + 1 : null;
  const gamesBack = own && leader ? gamesBehind(own.wins, own.losses, own.ties, leader.wins, leader.losses, leader.ties) : null;
  const finals = games.filter((game) => game.status === "FINAL").sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  const upcoming = games.filter((game) => game.status === "SCHEDULED" && game.scheduledAt > now).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());

  const { t } = i18n;
  const describe = (game: SummaryGame, withResult: boolean) => {
    const home = game.homeTeamId === team.id;
    const opponent = home ? game.awayTeam.name : game.homeTeam.name;
    const own = home ? game.homeScore : game.awayScore;
    const opp = home ? game.awayScore : game.homeScore;
    const label = game.seasonType === "POST" ? t("answers.playoffsLabel") : t("common.week", { week: game.week });
    if (withResult) {
      const where = home ? t("answers.vsHome") : t("answers.atAway");
      return t(own > opp ? "answers.won" : own < opp ? "answers.lost" : "answers.tied", { own, opp, where, opponent, label });
    }
    const when = i18n.locale === "en" ? kickoffDisplay(game.scheduledAt).replace(/,([^,]*)$/, " at$1") : i18n.kickoff(game.scheduledAt);
    return t(home ? "answers.hostNext" : "answers.visitNext", { opponent, when, label });
  };
  const lastGame = finals[0] ? { id: finals[0].id, text: describe(finals[0], true) } : null;
  const nextGame = upcoming[0] ? { id: upcoming[0].id, text: describe(upcoming[0], false) } : null;
  const division = team.division ?? null;
  const record = own ? recordText(own) : null;
  const gbText = (gb: number) => (gb === 1 ? t("answers.gameBack") : t("answers.gamesBack", { count: i18n.number(gb) }));
  const rank = divisionRank ? i18n.ordinal(divisionRank) : "";

  const parts: string[] = [];
  if (own && record) {
    const date = i18n.date(own.lastUpdated, { month: "long", day: "numeric", year: "numeric" });
    let place = "";
    if (divisionRank && division) {
      place = t("answers.teamPlace", { rank, division });
      if (divisionRank > 1 && leader && gamesBack) place += t("answers.teamBehind", { gb: gbText(gamesBack), leader: leader.team.name });
      if (divisionRank === 1) place += t("answers.teamLeading", { division });
    }
    parts.push(t("answers.teamRecord", { date, team: team.name, record, place }));
    parts.push(t("answers.teamPoints", { pf: own.pointsFor, pa: own.pointsAgainst }));
  } else {
    parts.push(t("answers.teamNoGames", { team: team.name }));
  }
  if (lastGame) parts.push(t("answers.lastGame", { text: lastGame.text }));
  if (nextGame) parts.push(t("answers.nextGame", { text: nextGame.text }));

  const faq: TeamSnapshot["faq"] = [];
  if (record && own) faq.push({ question: t("answers.faqRecordQ", { team: team.name }), answer: t("answers.faqRecordA", { team: team.name, record, pf: own.pointsFor, pa: own.pointsAgainst }) });
  if (divisionRank && division) faq.push({ question: t("answers.faqPlaceQ", { team: team.name, division }), answer: t("answers.faqPlaceA", { team: team.name, rank, division, behind: divisionRank > 1 && leader && gamesBack ? t("answers.faqPlaceBehind", { gb: gbText(gamesBack), leader: leader.team.name }) : "" }) });
  if (nextGame) faq.push({ question: t("answers.faqNextQ", { team: team.name }), answer: t("answers.faqNextA", { team: team.name, text: nextGame.text }) });
  if (lastGame) faq.push({ question: t("answers.faqLastQ", { team: team.name }), answer: t("answers.faqLastA", { team: team.name, text: lastGame.text }), spoilerId: lastGame.id });

  return { record, divisionRank, division, leaderName: leader?.team.name ?? null, gamesBack, lastGame, nextGame, answer: parts.join(" "), headline: parts[0] ?? "", faq };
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
export function standingsSummary(rows: LeagueRow[], i18n: I18n = EN) {
  const { t } = i18n;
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
  const date = updated ? i18n.date(updated, { month: "long", day: "numeric", year: "numeric" }) : "";
  const answer = !played || !updated
    ? t("answers.noGames")
    : `${best ? t("answers.bestRecord", { date, team: best.team.name, record: recordText(best) }) : ""} ${t("answers.leaders", { list: leaders.map(({ division, leader }) => `${division} – ${leader.team.shortName ?? leader.team.name} (${recordText(leader)})`).join("; ") })}`.trim();
  const faq = played ? [
    ...(best ? [{ question: t("answers.faqBestQ"), answer: t("answers.faqBestA", { team: best.team.name, record: recordText(best) }) }] : []),
    ...leaders.map(({ division, leader }) => ({ question: t("answers.faqLeaderQ", { division }), answer: t("answers.faqLeaderA", { team: leader.team.name, division, record: recordText(leader) }) })),
  ] : [];
  return { answer, faq, leaders, updated };
}
