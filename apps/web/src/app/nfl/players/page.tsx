import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { prisma, type Prisma } from "@sbgg/db";
import { getTeams } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("pl.metaTitle"), t("pl.metaTitleSuffix")],
    description: t("pl.metaDescription"),
    canonical: "/nfl/players",
    locale,
  });
}
export const revalidate = 600;

export default async function NflPlayersPage({ searchParams }: { searchParams: Promise<{ team?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const { t, number } = await getI18n();
  const q = (sp.q ?? "").trim().slice(0, 100);
  const rosterYear = currentNflSeasonYear();
  const hasSeasonRoster = await prisma.player.count({ where: { league: { slug: "NFL" }, rosterSeason: rosterYear } }) > 0;
  const where: Prisma.PlayerWhereInput = {
    league: { slug: "NFL" },
    ...(sp.team ? { teamId: sp.team } : {}),
    ...(q
      ? { name: { contains: q, mode: "insensitive" } }
      : hasSeasonRoster ? { rosterSeason: rosterYear } : { rosterSeason: null, teamId: { not: null } }),
  };
  const [count, teams] = await Promise.all([prisma.player.count({ where }), getTeams()]);
  const pages = Math.max(1, Math.ceil(count / 48));
  const page = Math.min(pages, Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1));
  const players = await prisma.player.findMany({ where, include: { team: true }, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * 48, take: 48 });
  const pageUrl = (next: number) => `/nfl/players?${new URLSearchParams({ ...(sp.team ? { team: sp.team } : {}), ...(q ? { q } : {}), page: String(next) })}`;
  return <><Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("pl.breadcrumb") }]} />
    <SeoHubShell title={t("pl.title")} description={t("pl.description")}>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="text-sm">{t("pl.nameLabel")}<input name="q" defaultValue={q} maxLength={100} placeholder={t("pl.placeholder")} className="ml-2 rounded border border-brand-border bg-brand-surface p-2" /></label>
        <label className="text-sm">{t("pl.teamLabel")}<select name="team" defaultValue={sp.team ?? ""} className="ml-2 rounded border border-brand-border bg-brand-surface p-2"><option value="">{t("pl.allTeams")}</option>{teams.map(team => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
        <button type="submit" className="tab">{t("pl.search")}</button>
      </form>
      <p className="text-sm text-brand-muted">{t("pl.count", { count: number(count) })}{!hasSeasonRoster && !q ? ` ${t("pl.syncNote")}` : ""}</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{players.map(p => <Link key={p.id} href={`/nfl/players/${p.slug}`} className="card card-hover !p-3"><p className="font-semibold">{p.name}</p><p className="text-xs text-brand-muted">{p.position ?? t("pl.noPosition")}{p.rosterSeason === currentNflSeasonYear() && p.team ? ` · ${p.team.abbreviation}` : ` · ${t("pl.archived")}`}</p></Link>)}</div>
      {!players.length ? <p>{t("pl.none")}</p> : null}
      <nav aria-label={t("pl.pagesLabel")} className="flex gap-4 text-sm">{page > 1 ? <Link href={pageUrl(page - 1)} className="underline">{t("pl.prev")}</Link> : null}<span>{t("nw.pageOf", { page, total: pages })}</span>{page < pages ? <Link href={pageUrl(page + 1)} className="underline">{t("pl.next")}</Link> : null}</nav>
    </SeoHubShell></>;
}
