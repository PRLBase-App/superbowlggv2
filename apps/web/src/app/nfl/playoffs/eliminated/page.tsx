import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { CLINCHER_LABEL, getPlayoffOddsBoard, oddsPercent, playoffStatus, type TeamPlayoffOdds } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/messages";

const clinchKey = (clincher: string) => `status.clinch.${clincher}` as MessageKey;

export const revalidate = 600;

const listNames = (rows: TeamPlayoffOdds[]) => rows.map((r) => r.team.shortName).join(", ");

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const board = await getPlayoffOddsBoard();
  const eliminated = board?.teams.filter((row) => row.clincher === "e") ?? [];
  const clinched = board?.teams.filter((row) => row.clincher && row.clincher !== "e") ?? [];
  const week = board ? t("eliminated.metaWeek", { week: board.week }) : "";
  return buildPageMetadata({
    title: [t("eliminated.metaTitle", { week }), t("eliminated.metaTitleSuffix")],
    description: board
      ? t("eliminated.metaDescription", {
        eliminated: eliminated.length,
        list: eliminated.length ? ` (${listNames(eliminated.slice(0, 6))}${eliminated.length > 6 ? " …" : ""})` : "",
        clinched: clinched.length,
        day: easternDay(board.computedAt, locale),
      })
      : t("eliminated.metaFallback"),
    canonical: "/nfl/playoffs/eliminated",
    locale,
  });
}

function TeamRow({ row, clinchLabel }: { row: TeamPlayoffOdds; clinchLabel: (clincher: string) => string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <Link href={`/nfl/playoffs/scenarios/${row.team.slug}`} className="flex min-w-0 items-center gap-2 font-semibold text-brand-text hover:text-brand-primary">
        <TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="sm" />
        <span className="truncate">{row.team.name}</span>
        <span className="scoreboard-num shrink-0 text-sm font-normal text-brand-muted">{row.record}</span>
      </Link>
      <span className="shrink-0 text-right text-sm">
        {row.clincher ? <span className="font-semibold text-brand-text">{clinchLabel(row.clincher)}</span> : <span className="scoreboard-num font-semibold text-brand-text">{oddsPercent(row.playoff)}</span>}
        {row.change != null && row.clincher !== "e" ? <span className={`ml-2 scoreboard-num text-xs ${row.change >= 0 ? "text-brand-success" : "text-brand-danger"}`}>{row.change >= 0 ? "▲" : "▼"}{Math.abs(Math.round(row.change * 100))}</span> : null}
      </span>
    </li>
  );
}

export default async function EliminatedTrackerPage() {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const clinchLabel = (clincher: string) => t(clinchKey(clincher));
  const board = await getPlayoffOddsBoard();
  const rows = board?.teams ?? [];
  const groups = [
    { id: "clinched", title: t("eliminated.group.clinched"), rows: rows.filter((r) => playoffStatus(r) === "clinched").sort((a, b) => "*zyx".indexOf(a.clincher!) - "*zyx".indexOf(b.clincher!)) },
    { id: "alive", title: t("eliminated.group.alive"), rows: rows.filter((r) => ["lock", "likely", "bubble", "longshot"].includes(playoffStatus(r))) },
    { id: "brink", title: t("eliminated.group.brink"), rows: rows.filter((r) => playoffStatus(r) === "unlikely") },
    { id: "eliminated", title: t("eliminated.group.eliminated"), rows: rows.filter((r) => playoffStatus(r) === "eliminated").sort((a, b) => a.wins - b.wins) },
  ];
  const eliminated = groups[3]!.rows;
  const clinched = groups[0]!.rows;
  const faq = [
    { question: t("eliminated.faqWhoQ"), answer: eliminated.length ? t("eliminated.faqWhoA", { week: board!.week, count: eliminated.length, list: listNames(eliminated) }) : t("eliminated.faqWhoNone") },
    { question: t("eliminated.faqClinchedQ"), answer: clinched.length ? `${clinched.map((r) => `${r.team.shortName} (${locale === "en" ? CLINCHER_LABEL[r.clincher!]!.replace("Clinched ", "") : clinchLabel(r.clincher!)})`).join(", ")}.` : t("eliminated.faqClinchedNone") },
    { question: t("eliminated.faqHowQ"), answer: t("eliminated.faqHowA", { runs: i18n.number(board?.runs ?? 5000) }) },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.playoffs"), href: "/nfl/playoffs" }, { label: t("eliminated.breadcrumb") }]} />
      <SeoHubShell
        title={t("eliminated.title")}
        description={board ? t("eliminated.description", { week: board.week, day: easternDay(board.computedAt, locale) }) : t("eliminated.descriptionPending")}
        links={[
          { href: "/nfl/playoff-predictor", label: t("eliminated.linkPredictor") },
          { href: "/nfl/playoffs", label: t("eliminated.linkPicture") },
          { href: "/nfl/draft-order", label: t("eliminated.linkDraft") },
          { href: "/nfl/standings", label: t("eliminated.linkStandings") },
        ]}
      >
        {board ? <p className="text-[15px] leading-7 text-brand-text" data-answer>{faq[0]!.answer} {clinched.length ? (clinched.length === 1 ? t("eliminated.clinchedOne") : t("eliminated.clinchedCount", { count: clinched.length })) : ""}</p> : null}
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.filter((g) => g.rows.length).map((group) => (
            <section key={group.id} className="card !p-4" aria-labelledby={`group-${group.id}`}>
              <h2 id={`group-${group.id}`} className="font-display text-lg font-semibold text-brand-text">{group.title} <span className="text-sm font-normal text-brand-muted">({group.rows.length})</span></h2>
              <ul className="divide-y divide-brand-border">{group.rows.map((row) => <TeamRow key={row.team.id} row={row} clinchLabel={clinchLabel} />)}</ul>
            </section>
          ))}
        </div>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("eliminated.faqTitle")}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoffs/eliminated" />
      </SeoHubShell>
    </>
  );
}
