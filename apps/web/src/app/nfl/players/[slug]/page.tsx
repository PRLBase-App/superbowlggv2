import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound, permanentRedirect } from "next/navigation";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { PlayerPortrait } from "@/components/player-portrait";
import { ExternalMarkets } from "@/components/external-markets";
import { NextGameCta } from "@/components/next-game-cta";
import { getPlayer, resolveRenamedPlayerSlug } from "@/lib/data";
import { playerStatColumns } from "@/lib/player-stats";
import { observedProfileHeight, observedRosterStatus } from "@/lib/player-profile-facts";
import { currentNflSeasonYear } from "@/lib/season";
import { getI18n } from "@/i18n/server";
import { buildPageMetadata } from "@/lib/seo-titles";
import { observedStat } from "@sbgg/core";
import { prisma, type PlayerGameStats } from "@sbgg/db";

export const revalidate = 600;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { t, locale, tag } = await getI18n();
  const player = await prisma.player.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      position: true,
      jerseyNumber: true,
      team: { select: { name: true, abbreviation: true } },
    },
  });
  if (!player) return { title: t("pp.notFound") };
  const year = currentNflSeasonYear();
  const [statsCount, seasonRows] = await Promise.all([
    prisma.playerGameStats.count({ where: { playerId: player.id } }),
    prisma.playerGameStats.findMany({
      where: { playerId: player.id, game: { season: { year }, seasonType: "REGULAR", status: "FINAL" } },
      select: { passingYards: true, passingTds: true, rushingYards: true, rushingTds: true, receivingYards: true, receivingTds: true },
    }),
  ]);
  const totals = seasonRows.reduce(
    (acc, row) => ({
      passYds: acc.passYds + (row.passingYards ?? 0),
      passTd: acc.passTd + (row.passingTds ?? 0),
      rushYds: acc.rushYds + (row.rushingYards ?? 0),
      rushTd: acc.rushTd + (row.rushingTds ?? 0),
      recYds: acc.recYds + (row.receivingYards ?? 0),
      recTd: acc.recTd + (row.receivingTds ?? 0),
    }),
    { passYds: 0, passTd: 0, rushYds: 0, rushTd: 0, recYds: 0, recTd: 0 },
  );
  const statBits: string[] = [];
  if (totals.passYds > 0) statBits.push(t("pp.bitPass", { yds: totals.passYds.toLocaleString(tag), td: totals.passTd }));
  if (totals.rushYds > 0) statBits.push(t(totals.rushTd ? "pp.bitRushTd" : "pp.bitRush", { yds: totals.rushYds.toLocaleString(tag), td: totals.rushTd }));
  if (totals.recYds > 0) statBits.push(t(totals.recTd ? "pp.bitRecTd" : "pp.bitRec", { yds: totals.recYds.toLocaleString(tag), td: totals.recTd }));
  const teamTag = player.team?.abbreviation
    ? ` (${player.team.abbreviation}${player.position ? ` ${player.position}` : ""})`
    : player.position
      ? ` (${player.position})`
      : null;
  const roleLabel = [player.team?.name, player.position, player.jerseyNumber != null ? `#${player.jerseyNumber}` : null].filter(Boolean).join(" · ");
  const description = t("pp.descMain", {
    subject: `${player.name}${roleLabel ? ` (${roleLabel})` : ""}`,
    year,
    games: seasonRows.length ? t("pp.descGames", { n: seasonRows.length }) : "",
    bits: statBits.length ? ` — ${statBits.slice(0, 2).join("; ")}` : "",
  });
  return buildPageMetadata({
    title: [t("pp.titleStats", { name: player.name, year }), teamTag, t("pp.titleSuffix")],
    description,
    canonical: `/nfl/players/${player.slug}`,
    locale,
    robots: statsCount === 0 ? { index: false, follow: true } : undefined,
  });
}

function ageOn(birthDate: Date, date: Date): number {
  let years = date.getUTCFullYear() - birthDate.getUTCFullYear();
  if (date.getUTCMonth() < birthDate.getUTCMonth() || (date.getUTCMonth() === birthDate.getUTCMonth() && date.getUTCDate() < birthDate.getUTCDate())) years--;
  return years;
}

function formatDate(date: Date, tag = "en-US"): string {
  return date.toLocaleDateString(tag, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

async function nextTeamGame(teamId: string) {
  const cutoff = new Date(Date.now() - 6 * 60 * 60_000);
  return prisma.game.findFirst({ where: { status: { in: ["SCHEDULED", "LIVE"] }, scheduledAt: { gte: cutoff }, OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] }, orderBy: { scheduledAt: "asc" }, select: { id: true } });
}

export default async function PlayerPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ season?: string; phase?: string; page?: string }>;
}) {
  const { slug } = await params;
  const { t, locale, tag } = await getI18n();
  const query = await searchParams;
  const current = currentNflSeasonYear();
  const requested = Number(query.season);
  const year = Number.isInteger(requested) && requested >= 1920 && requested <= current ? requested : current;
  const phase = query.phase === "PRE" || query.phase === "POST" ? query.phase : "REGULAR";
  const player = await getPlayer(slug, year, phase);
  if (!player) {
    const current = await resolveRenamedPlayerSlug(slug);
    if (current) permanentRedirect(`/nfl/players/${current}`);
    notFound();
  }
  const [careerRows, linkedArticles, nextGame] = await Promise.all([
    prisma.playerGameStats.findMany({
      where: { playerId: player.id, game: { league: { slug: "NFL" }, status: "FINAL" } },
      include: { game: { select: { seasonType: true, season: { select: { year: true } } } } },
      orderBy: { game: { scheduledAt: "desc" } },
    }),
    prisma.articleGame.findMany({
      where: { gameId: { in: player.gameStats.slice(0, 20).map((row) => row.gameId) }, article: { status: "PUBLISHED", publishedAt: { lte: new Date() } } },
      include: { article: true }, take: 6,
    }),
    player.teamId ? nextTeamGame(player.teamId) : Promise.resolve(null),
  ]);
  const columns = playerStatColumns(player.position);
  const pageCount = Math.max(1, Math.ceil(player.gameStats.length / 10));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const rows = player.gameStats.slice((page - 1) * 10, page * 10);
  const years = [...new Set([current, year, ...careerRows.map((row) => row.game.season.year)])].sort((a, b) => b - a);
  const phaseLabel = t(phase === "PRE" ? "pp.phasePre" : phase === "POST" ? "pp.phasePost" : "pp.phaseReg");
  const lc = (value: string) => (locale === "en" ? value.toLowerCase() : value);
  const pageUrl = (next: number) => `/nfl/players/${slug}?season=${year}&phase=${phase}&page=${next}`;
  const career = new Map<string, PlayerGameStats[]>();
  for (const row of careerRows) {
    const key = `${row.game.season.year}|${row.game.seasonType}`;
    career.set(key, [...(career.get(key) ?? []), row]);
  }
  const articles = [...new Map(linkedArticles.map((row) => [row.article.id, row.article])).values()];
  const height = observedProfileHeight(player.height);
  const rosterStatus = observedRosterStatus(player.status);
  const ambiguousProfileFacts = Boolean((player.height && !height) || (player.status && !rosterStatus));
  const profileFacts = [
    [t("pp.fPosition"), player.position], [t("pp.fJersey"), player.jerseyNumber == null ? null : `#${player.jerseyNumber}`],
    [t("pp.fStatus"), rosterStatus], [t("pp.fHeight"), height], [t("pp.fWeight"), player.weight == null ? null : `${player.weight} lb`],
    [t("pp.fBorn"), player.birthDate ? t("pp.bornValue", { date: formatDate(player.birthDate, tag), age: ageOn(player.birthDate, new Date()) }) : null],
    [t("pp.fCollege"), player.college], [t("pp.fExperience"), player.experienceYears == null ? null : t("pp.seasons", { n: player.experienceYears })],
    [t("pp.fDraft"), player.draftYear == null ? null : `${player.draftYear}${player.draftRound == null ? "" : t("pp.round", { n: player.draftRound })}${player.draftPick == null ? "" : t("pp.pick", { n: player.draftPick })}`],
  ] as const;
  const schema = {
    "@context": "https://schema.org", "@type": "Person", name: player.name,
    description: `${player.name}${player.position ? `, ${player.position}` : ""}${player.team ? ` for the ${player.team.name}` : ""}. NFL statistics and game log with data provenance.`,
    jobTitle: player.position ?? undefined,
    url: `https://superbowl.gg/nfl/players/${player.slug}`,
    image: player.headshotUrl ?? undefined,
    birthDate: player.birthDate?.toISOString().slice(0, 10),
    height: height ?? undefined,
    weight: player.weight == null ? undefined : { "@type": "QuantitativeValue", value: player.weight, unitText: "lb" },
    memberOf: player.team ? { "@type": "SportsTeam", name: player.team.name, url: `https://superbowl.gg/nfl/teams/${player.team.slug}` } : undefined,
    alumniOf: player.college ? { "@type": "CollegeOrUniversity", name: player.college } : undefined,
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("pl.breadcrumb"), href: "/nfl/players" }, { label: player.name }]} />
    <SeoHubShell title={player.name} description={t("pp.subtitle", { position: player.position ?? t("pp.fallbackPlayer"), year, phase: lc(phaseLabel) })}>
      <Card className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <PlayerPortrait name={player.name} src={player.headshotUrl} team={player.team?.abbreviation ?? null} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-primary">{t("pp.eyebrow")}</p>
          <h2 className="mt-1 font-display text-2xl font-bold">{player.name}</h2>
          {player.team ? <Link href={`/nfl/teams/${player.team.slug}`} className="mt-1 inline-block font-semibold text-brand-primary hover:underline">{player.team.name}</Link> : <p className="mt-1 text-sm text-brand-muted">{t("pp.teamNA")}</p>}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">{profileFacts.filter(([, value]) => value != null).map(([label, value]) => <div key={label}><dt className="text-xs text-brand-muted">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
          {ambiguousProfileFacts ? <p className="mt-4 text-xs text-brand-muted">{t("pp.ambiguous")}</p> : null}
          {player.injuries[0] ? <p className="mt-4 text-sm text-brand-muted">{t("pp.injury")} <strong className="text-brand-text">{player.injuries[0].status}</strong>{player.injuries[0].bodyPart ? ` · ${player.injuries[0].bodyPart}` : ""} · {formatDate(player.injuries[0].reportedAt, tag)}</p> : null}
        </div>
      </Card>
      {player.teamId ? <div className="mt-6"><NextGameCta teamId={player.teamId} heading={t("nextGame.teamNext", { team: player.team?.shortName ?? player.team?.name ?? "" })} /></div> : null}
      {nextGame ? <ExternalMarkets gameId={nextGame.id} /> : null}
      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="text-sm">{t("pp.season")}<select name="season" defaultValue={year} className="ml-2 rounded border border-brand-border bg-brand-surface p-2">{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="text-sm">{t("pp.phase")}<select name="phase" defaultValue={phase} className="ml-2 rounded border border-brand-border bg-brand-surface p-2"><option value="REGULAR">{t("pp.phaseReg")}</option><option value="PRE">{t("pp.phasePre")}</option><option value="POST">{t("pp.phasePostOpt")}</option></select></label>
        <button className="tab" type="submit">{t("pp.show")}</button>
      </form>
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">{t("pp.totalsHeading", { year, phase: lc(phaseLabel) })}</h2>
        {player.gameStats.length ? <Card><p className="mb-4 text-sm text-brand-muted">{t("pp.gamesWithStats", { n: player.gameStats.length })}</p><dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{columns.map((column) => {
          // Totals over the games that report this stat; a partial total is marked with the game count.
          const complete = column.value(player.gameStats);
          const reporting = complete == null ? player.gameStats.filter((row) => column.value([row]) != null) : player.gameStats;
          const value = complete ?? (reporting.length ? column.value(reporting) : null);
          return <div key={column.label}><dt className="text-xs text-brand-muted">{column.label}</dt><dd className="scoreboard-num text-xl">{observedStat(value, column.decimals)}</dd>{complete == null && value != null ? <dd className="text-[11px] text-brand-muted">{t("pp.partial", { n: reporting.length, total: player.gameStats.length })}</dd> : null}</div>;
        })}</dl></Card> : <EmptyState title={t("pp.unavailTitle")} body={t("pp.unavailBody")} />}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">{t("pp.recent")}</h2>
        {rows.length ? <><div className="max-w-full overflow-x-auto rounded-xl border border-brand-border" role="region" aria-label={t("pp.logLabel")} tabIndex={0}><table className="w-full min-w-[740px] text-sm"><caption className="sr-only">{t("pp.logCaption", { name: player.name, year, phase: phaseLabel })}</caption><thead><tr><th scope="col" className="bg-brand-surface px-3 py-3 text-left">{t("pp.dateGame")}</th>{columns.map((column) => <th scope="col" key={column.label} className="bg-brand-surface px-3 py-3 text-left">{column.label}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-brand-border"><td className="px-3 py-3"><Link className="text-brand-primary" href={`/games/${row.gameId}`}>{row.game.awayTeam.abbreviation} @ {row.game.homeTeam.abbreviation}</Link><p className="text-xs text-brand-muted">{row.game.scheduledAt.toLocaleDateString(tag, { timeZone: "America/New_York" })} · {t("pp.weekN", { week: row.game.week })}</p></td>{columns.map((column) => <td key={column.label} className="scoreboard-num px-3 py-3">{observedStat(column.value([row]), column.decimals)}</td>)}</tr>)}</tbody></table></div><nav aria-label={t("pp.pagesLabel")} className="flex items-center gap-4 text-sm">{page > 1 ? <Link href={pageUrl(page - 1)} className="underline">{t("pp.prev")}</Link> : null}<span>{t("pp.pageOf", { page, total: pageCount })}</span>{page < pageCount ? <Link href={pageUrl(page + 1)} className="underline">{t("pp.next")}</Link> : null}</nav></> : <p className="text-sm text-brand-muted">{t("pp.noLog")}</p>}
      </section>
      {career.size ? <section className="space-y-3"><h2 className="font-display text-xl font-semibold">{t("pp.career")}</h2><div className="max-w-full overflow-x-auto rounded-xl border border-brand-border" role="region" aria-label={t("pp.careerLabel")} tabIndex={0}><table className="w-full min-w-[740px] text-sm"><thead><tr><th className="bg-brand-surface px-3 py-3 text-left">{t("pp.season")}</th><th className="bg-brand-surface px-3 py-3 text-left">{t("pp.gamesWithData")}</th>{columns.map((column) => <th key={column.label} className="bg-brand-surface px-3 py-3 text-left">{column.label}</th>)}</tr></thead><tbody>{[...career.entries()].map(([key, gameRows]) => <tr key={key} className="border-t border-brand-border"><td className="px-3 py-3">{key.replace("|", " · ")}</td><td className="px-3 py-3">{gameRows.length}</td>{columns.map((column) => <td key={column.label} className="scoreboard-num px-3 py-3">{observedStat(column.value(gameRows), column.decimals)}</td>)}</tr>)}</tbody></table></div></section> : null}
      {articles.length ? <section className="space-y-3"><h2 className="font-display text-xl font-semibold">{t("pp.analysis")}</h2><div className="grid gap-3 sm:grid-cols-2">{articles.map((article) => <Link key={article.id} href={`/blog/${article.slug}`} className="card card-hover block"><h3 className="font-semibold">{article.title}</h3><p className="mt-1 text-sm text-brand-muted">{article.excerpt}</p></Link>)}</div></section> : null}
      <p className="text-sm leading-6 text-brand-muted">{t("pp.footnote")} <Link href="/data-methodology" className="underline">{t("pp.sources")}</Link>.</p>
    </SeoHubShell>
  </>;
}
