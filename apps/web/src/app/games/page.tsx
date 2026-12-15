import type { Metadata } from "next";
import Link from "@/components/link";
import { getGames, getSeason } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { EmptyState } from "@/components/ui";
import { GamesList } from "@/components/games-list";
import type { GameStatus } from "@sbgg/db";
import { nflSeasonLabel } from "@/lib/season";
import { getI18n } from "@/i18n/server";
import { getCurrentSlateWeek, getPickBoardGames } from "@/lib/prediction-data";

export async function generateMetadata(): Promise<Metadata> {
  const [week, { t, locale }] = await Promise.all([getCurrentSlateWeek(), getI18n()]);
  const label = week ? (week.seasonType === "POST" ? t("common.playoffs") : t("common.week", { week: week.week })) : null;
  return buildPageMetadata({
    title: [`${t("gl.title")}${label ? ` (${label})` : ""}`, t("gl.titleSuffix")],
    description: t("gl.description"),
    canonical: "/games",
    locale,
  });
}

export const revalidate = 60;

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ week?: string; status?: string; type?: string; all?: string }> }) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const weekParamRaw = sp.week ? Number(sp.week) : undefined;
  const allowedStatuses: GameStatus[] = ["SCHEDULED", "LIVE", "FINAL", "POSTPONED", "CANCELLED", "SUSPENDED"];
  const status = allowedStatuses.find((candidate) => candidate === sp.status);
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";

  const preGames = await getGames({ seasonType: "PRE", limit: 60 });
  const hasPre = preGames.length > 0;
  const preWeeks = [...new Set(preGames.map((game) => game.week))].sort((a, b) => a - b);

  // Without filters, open on the week people are playing instead of dumping the whole season (~900 KB of HTML).
  const defaultSlate = !sp.week && !sp.status && !sp.type && sp.all !== "1" ? await getCurrentSlateWeek() : null;
  const typeParam = sp.type === "pre" || sp.type === "reg" ? sp.type : defaultSlate?.seasonType === "REGULAR" ? "reg" : null;
  const weekParam = weekParamRaw ?? (defaultSlate?.seasonType === "REGULAR" ? defaultSlate.week : undefined);
  // Preserve legacy /games?week=N semantics: a week with regular-season games
  // is the regular season; otherwise fall back to preseason.
  let type: "pre" | "reg" | null = typeParam;
  if (!type && weekParam != null) {
    const regularInWeek = await getGames({ week: weekParam, seasonType: "REGULAR", limit: 1 });
    type = regularInWeek.length > 0 ? "reg" : hasPre ? "pre" : null;
  }

  const [games, pickBoardGames] = await Promise.all([
    getGames({ week: weekParam, seasonType: type ? (type === "pre" ? "PRE" : "REGULAR") : undefined, status, limit: 100 }),
    getPickBoardGames(new Date(), 24),
  ]);
  const pickOptions = Object.fromEntries(pickBoardGames.map((game) => [game.id, game.options]));

  const regWeeks = Array.from({ length: Math.min(18, Math.max(4, season?.currentWeek ?? 4, type === "reg" ? weekParam ?? 0 : 0)) }, (_, i) => i + 1);

  const tabClass = (active: boolean) => `tab ${active ? "tab-active" : ""}`;

  return (
    <div className="space-y-6">
      <header className="mb-4">
        <h1 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">{t("gl.h1")}</h1>
        <p className="mt-1 text-sm text-brand-muted">{t("gl.sub", { label: label.toLowerCase() })}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Link href="/games?all=1" className={tabClass(sp.all === "1")}>{t("gl.all")}</Link>
        <Link href="/games?status=LIVE" className={tabClass(status === "LIVE")}>{t("common.live")}</Link>
        <Link href="/games?status=FINAL" className={tabClass(status === "FINAL")}>{t("common.final")}</Link>
        {hasPre ? (
          <>
            <span className="mx-1 text-xs font-semibold uppercase tracking-wider text-brand-muted/60">{t("gl.preseason")}</span>
            {preWeeks.map((w) => (
              <Link key={`ps-${w}`} href={`/games?type=pre&week=${w}`} className={tabClass(type === "pre" && weekParam === w)}>{t("common.preseasonShort", { week: w })}</Link>
            ))}
          </>
        ) : null}
        <span className="mx-1 text-xs font-semibold uppercase tracking-wider text-brand-muted/60">{t("gl.regular")}</span>
        {regWeeks.map((w) => (
          <Link key={`w-${w}`} href={`/games?type=reg&week=${w}`} className={tabClass(type === "reg" && weekParam === w)}>{t("common.weekShort", { week: w })}</Link>
        ))}
      </div>

      {games.length === 0 ? (
        <EmptyState title={t("gl.emptyTitle")} body={t("gl.emptyBody")} />
      ) : (
        <GamesList games={games} pickOptions={pickOptions} />
      )}
    </div>
  );
}
