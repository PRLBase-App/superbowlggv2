import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { faqJsonLd } from "@/lib/answers";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/messages";

const GROUPS: Array<{ label: MessageKey; positions: string[] }> = [
  { label: "roster.group.qb", positions: ["QB"] },
  { label: "roster.group.rb", positions: ["RB", "FB", "HB"] },
  { label: "roster.group.wr", positions: ["WR"] },
  { label: "roster.group.te", positions: ["TE"] },
  { label: "roster.group.ol", positions: ["T", "G", "C", "OT", "OG", "OL"] },
  { label: "roster.group.dl", positions: ["DE", "DT", "NT", "DL"] },
  { label: "roster.group.lb", positions: ["LB", "ILB", "OLB", "MLB"] },
  { label: "roster.group.db", positions: ["CB", "S", "FS", "SS", "DB", "SAF"] },
  { label: "roster.group.st", positions: ["K", "P", "LS", "PK"] },
];

const load = cache(async (slug: string) => {
  const team = await prisma.team.findUnique({ where: { slug }, select: { id: true, name: true, shortName: true, slug: true, conference: true } });
  if (!team) return null;
  const year = currentNflSeasonYear();
  const seasonRoster = await prisma.player.count({ where: { teamId: team.id, rosterSeason: year } });
  const players = await prisma.player.findMany({
    where: { teamId: team.id, ...(seasonRoster ? { rosterSeason: year } : {}) },
    select: { id: true, name: true, slug: true, position: true, jerseyNumber: true, status: true, college: true, experienceYears: true },
    orderBy: [{ position: "asc" }, { jerseyNumber: "asc" }],
  });
  return { team, players, year };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [data, { t, locale }] = await Promise.all([load(slug), getI18n()]);
  if (!data) return { title: "Team not found" };
  const { team, players, year } = data;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";
  const qbs = players.filter((player) => player.position === "QB").slice(0, 2).map((player) => player.name).join(", ");
  const skill = players.filter((player) => ["RB", "WR", "TE"].includes((player.position ?? "").toUpperCase())).slice(0, 2).map((player) => player.name).join(", ");
  const highlights = (qbs ? t("roster.metaQbs", { names: qbs }) : t("roster.metaAllGroups")) + (skill ? t("roster.metaPlus", { names: skill }) : "");
  return buildPageMetadata({
    title: [t("roster.metaTitle", { team: team.name, year }), t("roster.metaTitleSuffix")],
    description: t("roster.metaDescription", { year, team: team.name, count: players.length, highlights }),
    canonical: `/nfl/teams/${team.slug}/roster`,
    locale,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 3600;

export default async function TeamRosterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [data, { t }] = await Promise.all([load(slug), getI18n()]);
  if (!data) notFound();
  const { team, players, year } = data;
  const grouped = GROUPS.map((group) => ({ ...group, players: players.filter((player) => player.position && group.positions.includes(player.position.toUpperCase())) }));
  const other = players.filter((player) => !player.position || !GROUPS.some((group) => group.positions.includes(player.position!.toUpperCase())));
  const qbs = players.filter((player) => player.position === "QB").map((player) => player.name);
  const rosterFaq = [
    { question: t("roster.faqCountQ", { team: team.name, year }), answer: t("roster.faqCountA", { team: team.name, year, count: players.length }) },
    ...(qbs.length ? [{ question: t("roster.faqQbQ", { team: team.name, year }), answer: t("roster.faqQbA", { team: team.name, year, names: qbs.join(", ") }) }] : []),
  ];
  const teamRosterSchema = {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    name: team.name,
    url: `https://superbowl.gg/nfl/teams/${team.slug}`,
    sport: "American football",
    athlete: players.slice(0, 25).map((player) => ({
      "@type": "Person",
      name: player.name,
      url: `https://superbowl.gg/nfl/players/${player.slug}`,
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(teamRosterSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(rosterFaq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.teams"), href: "/nfl/teams" }, { label: team.name, href: `/nfl/teams/${team.slug}` }, { label: t("teamSched.linkRoster") }]} />
      <SeoHubShell title={t("roster.title", { team: team.name, year })} description={t("roster.description", { count: players.length })} links={[{ href: `/nfl/teams/${team.slug}`, label: t("teamSched.linkStandings") }, { href: `/nfl/teams/${team.slug}/schedule`, label: t("common.schedule") }, { href: "/nfl/injuries", label: t("roster.injuries") }]}>
        <div className="grid gap-4 md:grid-cols-2">
          {[...grouped, ...(other.length ? [{ label: "roster.group.other" as MessageKey, positions: [], players: other }] : [])].filter((group) => group.players.length).map((group) => (
            <section key={group.label} className="card !p-4">
              <h2 className="mb-2 font-display text-lg font-semibold text-brand-text">{t(group.label)}</h2>
              <ul className="divide-y divide-brand-border text-sm">
                {group.players.map((player) => (
                  <li key={player.id} className="flex items-center justify-between gap-3 py-1.5">
                    <Link href={`/nfl/players/${player.slug}`} className="min-w-0 truncate font-semibold text-brand-text hover:text-brand-primary"><span className="scoreboard-num mr-2 inline-block w-7 text-brand-muted">{player.jerseyNumber ?? "–"}</span>{player.name}</Link>
                    <span className="shrink-0 text-xs text-brand-muted">{player.position}{player.status && player.status !== "ACT" ? ` · ${player.status}` : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("common.faq", { topic: t("roster.faqTopic", { team: team.shortName }) })}</h2>
          {rosterFaq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="roster" excludeHref={`/nfl/teams/${team.slug}/roster`} />
      </SeoHubShell>
    </>
  );
}
