import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { NextGameCta } from "@/components/next-game-cta";
import { faqJsonLd, recordText } from "@/lib/answers";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { Spoiler } from "@/components/spoiler";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";

const load = cache(async (slug: string) => {
  const team = await prisma.team.findUnique({ where: { slug }, select: { id: true, name: true, shortName: true, slug: true, division: true, conference: true } });
  if (!team) return null;
  const year = currentNflSeasonYear();
  const games = await prisma.game.findMany({
    where: { season: { year }, seasonType: { not: "PRE" }, OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }] },
    include: { homeTeam: { select: { name: true, shortName: true, abbreviation: true, slug: true } }, awayTeam: { select: { name: true, shortName: true, abbreviation: true, slug: true } } },
    orderBy: { scheduledAt: "asc" },
  });
  const standing = await prisma.standing.findFirst({ where: { teamId: team.id, season: { year } }, select: { wins: true, losses: true, ties: true } });
  return { team, games, standing, year };
});

/** "Week 5", "Preseason 2", "Wild Card" … in the reader's language. */
function weekLabel(i18n: I18n, seasonType: string, week: number | null, conference: string | null): string {
  const { t } = i18n;
  if (seasonType === "PRE") return t("teamSched.preseason", { week: week ?? "" });
  if (seasonType === "POST") {
    if (week === 1) return t("ui.bracket.wildCard");
    if (week === 2) return t("ui.bracket.divisional");
    if (week === 3) return t("ui.bracket.conference", { conference: conference ?? "" }).trim();
    return t("ui.bracket.superBowl");
  }
  return t("common.week", { week: week ?? "" });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [data, { t, locale, date }] = await Promise.all([load(slug), getI18n()]);
  if (!data) return { title: "Team not found" };
  const { team, games, year, standing } = data;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";
  const next = games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE");
  const opp = next ? (next.homeTeamId === team.id ? next.awayTeam : next.homeTeam) : null;
  const record = standing ? ` (${recordText(standing)})` : "";
  const nextWhen = next ? `${date(next.scheduledAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} ET${next.broadcast ? `, ${next.broadcast}` : ""}` : "";
  const nextText = next && opp ? t(next.homeTeamId === team.id ? "teamSched.metaNextHome" : "teamSched.metaNextAway", { opponent: opp.shortName, when: nextWhen }) : "";
  return buildPageMetadata({
    title: [t("teamSched.metaTitle", { team: team.shortName, year }), record || null, t("teamSched.metaTitleSuffix")],
    description: t("teamSched.metaDescription", { year, team: team.name, record, next: nextText }),
    canonical: `/nfl/teams/${team.slug}/schedule`,
    locale,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 600;

export default async function TeamSchedulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [data, i18n] = await Promise.all([load(slug), getI18n()]);
  if (!data) notFound();
  const { t, kickoff } = i18n;
  const { team, games, standing, year } = data;
  const next = games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE");
  const remaining = games.filter((game) => game.status === "SCHEDULED");
  const opponentOf = (game: (typeof games)[number]) => (game.homeTeamId === team.id ? game.awayTeam : game.homeTeam);
  const nextHome = next ? next.homeTeamId === team.id : false;
  const answer = [
    standing ? t("teamSched.answerRecord", { team: team.name, count: games.length, year, record: recordText(standing) }) : t("teamSched.answer", { team: team.name, count: games.length, year }),
    next ? t(nextHome ? "teamSched.answerNextHome" : "teamSched.answerNextAway", { opponent: opponentOf(next).name, when: kickoff(next.scheduledAt), tv: next.broadcast ? t("teamSched.onTv", { tv: next.broadcast }) : "" }) : "",
    remaining.length === 1 ? t("teamSched.remainingOne") : remaining.length ? t("teamSched.remaining", { count: remaining.length }) : t("teamSched.complete"),
  ].filter(Boolean).join(" ");
  const faq = [
    ...(next ? [{ question: t("teamSched.faqNextQ", { team: team.shortName }), answer: t(nextHome ? "teamSched.faqNextHomeA" : "teamSched.faqNextAwayA", { team: team.name, opponent: opponentOf(next).name, when: kickoff(next.scheduledAt) }) }] : []),
    ...(next?.broadcast ? [{ question: t("teamSched.faqTvQ", { team: team.shortName }), answer: t(nextHome ? "teamSched.faqTvHomeA" : "teamSched.faqTvAwayA", { team: team.shortName, opponent: opponentOf(next).shortName, tv: next.broadcast }) }] : []),
    { question: t("teamSched.faqLeftQ", { team: team.shortName }), answer: remaining.length === 1 ? t("teamSched.faqLeftOneA", { year }) : remaining.length ? t("teamSched.faqLeftA", { count: remaining.length, year }) : t("teamSched.faqLeftNoneA", { year }) },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.teams"), href: "/nfl/teams" }, { label: team.name, href: `/nfl/teams/${team.slug}` }, { label: t("common.schedule") }]} />
      <SeoHubShell title={t("teamSched.title", { team: team.name, year })} description={t("teamSched.description")} links={[{ href: `/nfl/teams/${team.slug}`, label: t("teamSched.linkStandings") }, { href: `/nfl/teams/${team.slug}/roster`, label: t("teamSched.linkRoster") }, { href: "/nfl/tv-schedule", label: t("teamSched.linkTv") }]}>
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer}</p>
        <NextGameCta teamId={team.id} sticky />
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-brand-surface"><tr><th className="table-head px-3 py-2 text-left">{t("teamSched.colWeek")}</th><th className="table-head px-3 py-2 text-left">{t("teamSched.colDate")}</th><th className="table-head px-3 py-2 text-left">{t("teamSched.colOpponent")}</th><th className="table-head px-3 py-2 text-left">{t("teamSched.colTv")}</th><th className="table-head px-3 py-2 text-right">{t("teamSched.colResult")}</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {games.map((game) => {
                const home = game.homeTeamId === team.id;
                const opponent = opponentOf(game);
                const own = home ? game.homeScore : game.awayScore;
                const opp = home ? game.awayScore : game.homeScore;
                const final = game.status === "FINAL";
                const letter = own > opp ? t("teamSched.win") : own < opp ? t("teamSched.loss") : t("teamSched.tie");
                return (
                  <tr key={game.id} className="hover:bg-brand-surface">
                    <td className="px-3 py-2 text-brand-muted">{weekLabel(i18n, game.seasonType, game.week, team.conference)}</td>
                    <td className="px-3 py-2">{kickoff(game.scheduledAt)}</td>
                    <td className="px-3 py-2"><Link href={`/games/${game.id}`} className="font-semibold text-brand-text hover:text-brand-primary">{home ? t("common.vs") : "@"} {opponent.name}</Link></td>
                    <td className="px-3 py-2 text-brand-muted">{game.broadcast ?? "—"}</td>
                    <td className={`scoreboard-num px-3 py-2 text-right ${final ? (own > opp ? "text-brand-success" : own < opp ? "text-brand-danger" : "") : ""}`}>{final ? <Spoiler id={game.id}>{`${letter} ${own}-${opp}`}</Spoiler> : game.status === "LIVE" ? <>{t("common.live").toUpperCase()} <Spoiler id={game.id}>{`${own}-${opp}`}</Spoiler></> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("common.faq", { topic: t("teamSched.faqTopic", { team: team.shortName }) })}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="schedule" excludeHref={`/nfl/teams/${team.slug}/schedule`} />
      </SeoHubShell>
    </>
  );
}
