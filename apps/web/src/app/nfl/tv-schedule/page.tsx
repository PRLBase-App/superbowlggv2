import type { Metadata } from "next";
import Link from "@/components/link";
import { Tv } from "lucide-react";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getCurrentSlateWeek, getSlateGames } from "@/lib/prediction-data";
import { marketsFor } from "@/lib/ticker";
import { americanOdds } from "@/lib/quick-pick";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";

function weekName(slate: { seasonType: string; week: number } | null, { t }: Pick<I18n, "t">): string {
  if (!slate) return t("tv.thisWeek");
  return slate.seasonType === "POST" ? t("common.playoffs") : t("common.week", { week: slate.week });
}

const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase() + value.slice(1);

export async function generateMetadata(): Promise<Metadata> {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const slate = await getCurrentSlateWeek();
  const name = weekName(slate, i18n);
  const count = slate
    ? await prisma.game.count({ where: { season: { year: currentNflSeasonYear() }, seasonType: slate.seasonType as "PRE" | "REGULAR" | "POST", week: slate.week } })
    : 0;
  return buildPageMetadata({
    title: [t("tv.metaTitle", { week: name, day: easternDay(new Date(), locale) }), t("tv.metaTitleSuffix")],
    description: t("tv.metaDescription", { count: count ? `${count} ` : "", week: name }),
    canonical: "/nfl/tv-schedule",
    locale,
  });
}

export const revalidate = 300;

export default async function TvSchedulePage() {
  const i18n = await getI18n();
  const { t } = i18n;
  const slate = await getCurrentSlateWeek();
  const name = weekName(slate, i18n);
  const games = slate ? await getSlateGames({ seasonType: slate.seasonType, week: slate.week }) : [];
  const [broadcasts, markets] = await Promise.all([
    prisma.game.findMany({ where: { id: { in: games.map(({ id }) => id) } }, select: { id: true, broadcast: true } }),
    marketsFor(games.map(({ id }) => id), new Date()),
  ]);
  const channel = new Map(broadcasts.map((row) => [row.id, row.broadcast]));
  const byDay = new Map<string, typeof games>();
  for (const game of games) {
    const day = capitalize(i18n.date(new Date(game.scheduledAt), { weekday: "long", month: "long", day: "numeric" }));
    byDay.set(day, [...(byDay.get(day) ?? []), game]);
  }
  const et = t("common.et");
  const time = (iso: string) => i18n.date(new Date(iso), { hour: "numeric", minute: "2-digit" });
  const faq = games.filter((game) => channel.get(game.id)).map((game) => ({
    question: t("tv.faqQ", { away: game.away.shortName, home: game.home.shortName }),
    answer: t("tv.faqA", { away: game.away.name, home: game.home.name, channel: channel.get(game.id) ?? "", day: i18n.date(new Date(game.scheduledAt), { weekday: "long", month: "long", day: "numeric" }), time: time(game.scheduledAt) }),
  }));
  const answer = games.length
    ? t("tv.answer", {
      week: name,
      count: games.length,
      days: [...byDay.entries()].map(([day, rows]) => `${day}: ${rows.map((game) => `${game.away.abbreviation} ${t("common.at")} ${game.home.abbreviation}${channel.get(game.id) ? ` (${channel.get(game.id)}, ${time(game.scheduledAt)} ${et})` : ""}`).join(", ")}`).join(". "),
    })
    : null;
  const tvSchema = games.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: t("tv.listName", { week: name }),
    itemListElement: games.map((game, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "SportsEvent",
        name: `${game.away.name} at ${game.home.name}`,
        url: `https://superbowl.gg/games/${game.id}`,
        startDate: game.scheduledAt,
      },
    })),
  } : null;

  return (
    <>
      {tvSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(tvSchema).replace(/</g, "\\u003c") }} /> : null}
      {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.tvSchedule") }]} />
      <SeoHubShell title={t("tv.title", { week: name })} description={t("tv.description")} links={[{ href: "/nfl/schedule", label: t("tv.linkSchedule") }, { href: "/nfl/scores", label: t("tv.linkScores") }, { href: "/predict", label: t("tv.linkPickem") }]}>
        {answer ? <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer}</p> : null}
        {!games.length ? <EmptyState title={t("tv.emptyTitle")} body={t("tv.emptyBody")} /> : null}
        <div className="space-y-6">
          {[...byDay.entries()].map(([day, rows]) => (
            <section key={day}>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-text">{day}</h2>
              <div className="overflow-hidden rounded-xl border border-brand-border">
                {rows.map((game) => {
                  const market = markets.get(game.id);
                  return (
                    <Link key={game.id} href={`/games/${game.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-brand-border bg-brand-surface px-4 py-3 last:border-b-0 hover:bg-brand-surface2 sm:grid-cols-[110px_1fr_160px_150px]">
                      <span className="text-sm font-semibold text-brand-muted">{time(game.scheduledAt)} {et}</span>
                      <span className="min-w-0 truncate text-sm font-semibold text-brand-text">{game.away.name} <span className="font-normal text-brand-muted">{t("common.at")}</span> {game.home.name}</span>
                      <span className="flex items-center gap-1.5 text-sm font-bold text-brand-text"><Tv className="h-4 w-4 text-brand-primary" />{channel.get(game.id) ?? t("tv.tba")}</span>
                      <span className="hidden text-right text-xs text-brand-muted sm:block">{game.quick.away && game.quick.home ? `${game.away.abbreviation} ${americanOdds(game.quick.away.price)} · ${game.home.abbreviation} ${americanOdds(game.quick.home.price)}` : market ? `${market.team} ${market.cents}¢` : t("tv.oddsPending")}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        {faq.length ? (
          <section className="mt-8 space-y-2">
            <h2 className="font-display text-xl font-semibold text-brand-text">{t("tv.faqHeading")}</h2>
            {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
          </section>
        ) : null}
        <p className="mt-6 text-xs text-brand-muted">{t("tv.note")}</p>
        <RelatedNflHubs context="tv-schedule" excludeHref="/nfl/tv-schedule" />
      </SeoHubShell>
    </>
  );
}
