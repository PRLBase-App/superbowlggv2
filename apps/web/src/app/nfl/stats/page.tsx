import Image from "next/image";
import type { Metadata } from "next";
import Link from "@/components/link";
import { BarChart3, Database, TimerReset } from "lucide-react";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { getSeason } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";
import { sumObserved } from "@sbgg/core";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const year = currentNflSeasonYear();
  const [season, { t, locale, number }] = await Promise.all([getSeason(), getI18n()]);
  let leaderNote = "";
  if (season) {
    const rows = await prisma.playerGameStats.findMany({
      where: { game: { seasonId: season.id, seasonType: "REGULAR", status: "FINAL" } },
      select: { passingYards: true, rushingYards: true, receivingYards: true, player: { select: { name: true } } },
    });
    const byPlayer = new Map<string, { name: string; pass: number; rush: number; rec: number }>();
    for (const r of rows) {
      const cur = byPlayer.get(r.player.name) ?? { name: r.player.name, pass: 0, rush: 0, rec: 0 };
      cur.pass += r.passingYards ?? 0;
      cur.rush += r.rushingYards ?? 0;
      cur.rec += r.receivingYards ?? 0;
      byPlayer.set(r.player.name, cur);
    }
    const list = [...byPlayer.values()];
    const topPass = [...list].sort((a, b) => b.pass - a.pass)[0];
    const topRush = [...list].sort((a, b) => b.rush - a.rush)[0];
    if (topPass && topPass.pass > 0) {
      leaderNote = topRush && topRush.rush > 0
        ? t("st.leadersBoth", { pass: topPass.name, passYds: number(topPass.pass), rush: topRush.name, rushYds: number(topRush.rush) })
        : t("st.leadersPass", { pass: topPass.name, passYds: number(topPass.pass) });
    }
  }
  return buildPageMetadata({
    title: [t("st.metaTitle", { year }), t("st.metaTitleSuffix")],
    description: t("st.metaDescription", { year, note: leaderNote }),
    canonical: "/nfl/stats",
    locale,
  });
}

export const revalidate = 600;

type LeaderRow = {
  playerId: string;
  slug: string;
  name: string;
  position: string | null;
  headshotUrl: string | null;
  team: { abbreviation: string; logoUrl: string | null } | null;
  games: number;
  passingYards: number | null;
  rushingYards: number | null;
  receivingYards: number | null;
  fantasyPoints: number | null;
};

function LeaderTable({ title, rows, value, format, i18n }: { title: string; rows: LeaderRow[]; value: (row: LeaderRow) => number | null; format: (number: number) => string; i18n: Awaited<ReturnType<typeof getI18n>> }) {
  const { t, number } = i18n;
  return (
    <Card className="overflow-hidden !p-0">
      <div className="flex items-center justify-between border-b border-brand-border bg-brand-surface2 px-4 py-3"><h2 className="font-display text-base font-semibold normal-case text-brand-text">{title}</h2><BarChart3 className="h-4 w-4 text-brand-primary" /></div>
      {rows.length ? <table className="w-full text-sm"><thead><tr className="border-b border-brand-border text-left text-[11px] font-bold uppercase tracking-wider text-brand-muted"><th className="px-4 py-2">{t("st.rank")}</th><th className="px-2 py-2">{t("st.player")}</th><th className="px-4 py-2 text-right">{t("st.total")}</th></tr></thead><tbody className="divide-y divide-brand-border">{rows.map((row, index) => (
        <tr key={row.playerId} className="transition hover:bg-brand-surface2">
          <td className="px-4 py-3 font-display font-bold text-brand-muted">{index + 1}</td>
          <td className="px-2 py-3"><div className="flex items-center gap-2.5">{row.headshotUrl ? <Image src={row.headshotUrl} alt="" width={36} height={36} className="h-9 w-9 rounded-xl bg-brand-surface2 object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary/10 text-xs font-bold text-brand-primary">{row.position ?? "NFL"}</span>}<div><Link href={`/nfl/players/${row.slug}`} className="font-semibold text-brand-text hover:text-brand-primary">{row.name}</Link><p className="text-[11px] text-brand-muted">{row.team?.abbreviation ?? "NFL"} · {row.games === 1 ? t("st.gameOne") : t("st.games", { count: number(row.games) })}</p></div></div></td>
          <td className="scoreboard-num px-4 py-3 text-right font-bold text-brand-primary">{value(row) == null ? "—" : format(value(row)!)}</td>
        </tr>
      ))}</tbody></table> : <div className="p-5 text-sm leading-6 text-brand-muted">{t("st.noRows")}</div>}
    </Card>
  );
}

export default async function NflStatsPage() {
  const currentYear = currentNflSeasonYear();
  const i18n = await getI18n();
  const { t, number, date } = i18n;
  const season = await getSeason();
  const [gameStats, latestSync] = await Promise.all([
    season ? prisma.playerGameStats.findMany({
      where: { game: { seasonId: season.id, seasonType: "REGULAR", status: "FINAL" } },
      include: { player: { include: { team: true } } },
    }) : [],
    prisma.integrationSyncLog.findFirst({ where: { jobType: "SYNC_LIVE_GAMES", status: "SUCCESS" }, orderBy: { finishedAt: "desc" }, select: { finishedAt: true, provider: true } }),
  ]);

  const totals = new Map<string, LeaderRow>();
  for (const stat of gameStats) {
    const existing = totals.get(stat.playerId) ?? {
      playerId: stat.playerId,
      slug: stat.player.slug,
      name: stat.player.name,
      position: stat.player.position,
      headshotUrl: stat.player.headshotUrl,
      team: stat.player.team ? { abbreviation: stat.player.team.abbreviation, logoUrl: stat.player.team.logoUrl } : null,
      games: 0,
      passingYards: 0,
      rushingYards: 0,
      receivingYards: 0,
      fantasyPoints: 0,
    };
    existing.games++;
    existing.passingYards = sumObserved([existing.passingYards, stat.passingYards]);
    existing.rushingYards = sumObserved([existing.rushingYards, stat.rushingYards]);
    existing.receivingYards = sumObserved([existing.receivingYards, stat.receivingYards]);
    existing.fantasyPoints = sumObserved([existing.fantasyPoints, stat.fantasyPoints]);
    totals.set(stat.playerId, existing);
  }
  const all = [...totals.values()];
  const top = (key: keyof Pick<LeaderRow, "passingYards" | "rushingYards" | "receivingYards" | "fantasyPoints">) => [...all].filter((row) => row[key] != null && row[key]! > 0).sort((left, right) => right[key]! - left[key]!).slice(0, 10);
  const topPassers = top("passingYards").slice(0, 5);
  const statsSchema = topPassers.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: t("st.schemaName", { year: currentYear }),
    itemListElement: topPassers.map((row, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: { "@type": "Person", name: row.name, url: `https://superbowl.gg/nfl/players/${row.slug}` },
    })),
  } : null;

  return (
    <>
      {statsSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(statsSchema).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("st.breadcrumb", { year: currentYear }) }]} />
      <SeoHubShell title={t("st.title", { year: currentYear })} description={t("st.description")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="flex items-center gap-3"><Database className="h-6 w-6 text-brand-primary" /><div><p className="scoreboard-num text-xl text-brand-text">{number(gameStats.length)}</p><p className="text-xs text-brand-muted">{t("st.lines")}</p></div></Card>
          <Card className="flex items-center gap-3"><BarChart3 className="h-6 w-6 text-brand-secondary" /><div><p className="scoreboard-num text-xl text-brand-text">{number(all.length)}</p><p className="text-xs text-brand-muted">{t("st.players")}</p></div></Card>
          <Card className="flex items-center gap-3"><TimerReset className="h-6 w-6 text-brand-gold" /><div><p className="text-sm font-bold text-brand-text">{latestSync?.finishedAt ? date(latestSync.finishedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : t("st.awaiting")}</p><p className="text-xs text-brand-muted">{t("st.latest")}</p></div></Card>
        </div>

        {!season || gameStats.length === 0 ? <EmptyState title={t("st.emptyTitle", { year: currentYear })} body={t("st.emptyBody")} /> : null}

        <div className="grid gap-4 md:grid-cols-2">
          <LeaderTable i18n={i18n} title={t("st.passing")} rows={top("passingYards")} value={(row) => row.passingYards} format={(n) => t("st.yds", { n: number(n) })} />
          <LeaderTable i18n={i18n} title={t("st.rushing")} rows={top("rushingYards")} value={(row) => row.rushingYards} format={(n) => t("st.yds", { n: number(n) })} />
          <LeaderTable i18n={i18n} title={t("st.receiving")} rows={top("receivingYards")} value={(row) => row.receivingYards} format={(n) => t("st.yds", { n: number(n) })} />
          <LeaderTable i18n={i18n} title={t("st.fantasy")} rows={top("fantasyPoints")} value={(row) => row.fantasyPoints} format={(n) => t("st.pts", { n: number(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })} />
        </div>

        <section className="rounded-2xl border border-brand-border bg-brand-surface p-6"><h2 className="font-display text-2xl font-semibold normal-case text-brand-text">{t("st.howTitle", { year: currentYear })}</h2><p className="mt-3 max-w-4xl text-sm leading-7 text-brand-muted">{t("st.howBody", { year: currentYear })}</p><p className="mt-3 text-sm text-brand-muted">{t("st.explore")} <Link href="/nfl/standings" className="font-semibold text-brand-primary hover:underline">{t("st.linkStandings")}</Link> · <Link href="/nfl/power-rankings" className="font-semibold text-brand-primary hover:underline">{t("st.linkRankings")}</Link> · <Link href="/nfl/players" className="font-semibold text-brand-primary hover:underline">{t("st.linkPlayers")}</Link></p></section>
        <RelatedNflHubs context="stats" excludeHref="/nfl/stats" />
      </SeoHubShell>
    </>
  );
}
