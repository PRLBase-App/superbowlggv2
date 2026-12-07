import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { CLINCHER_LABEL, getPlayoffOddsBoard, oddsPercent, playoffStatus, type TeamPlayoffOdds } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";

export const revalidate = 600;

const listNames = (rows: TeamPlayoffOdds[]) => rows.map((r) => r.team.shortName).join(", ");

export async function generateMetadata(): Promise<Metadata> {
  const board = await getPlayoffOddsBoard();
  const eliminated = board?.teams.filter((t) => t.clincher === "e") ?? [];
  const clinched = board?.teams.filter((t) => t.clincher && t.clincher !== "e") ?? [];
  const week = board ? ` (Week ${board.week})` : "";
  return buildPageMetadata({
    title: [`Which NFL Teams Are Eliminated?${week}`, " Clinch & Elimination Tracker"],
    description: board
      ? `${eliminated.length} NFL teams are eliminated from playoff contention${eliminated.length ? ` (${listNames(eliminated.slice(0, 6))}${eliminated.length > 6 ? " …" : ""})` : ""} and ${clinched.length} have clinched. Every team's playoff chance, updated ${easternDay(board.computedAt)}.`
      : "Which NFL teams have clinched a playoff spot and which are eliminated, with every team's playoff chance.",
    canonical: "/nfl/playoffs/eliminated",
  });
}

function TeamRow({ row }: { row: TeamPlayoffOdds }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <Link href={`/nfl/playoffs/scenarios/${row.team.slug}`} className="flex min-w-0 items-center gap-2 font-semibold text-brand-text hover:text-brand-primary">
        <TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="sm" />
        <span className="truncate">{row.team.name}</span>
        <span className="scoreboard-num shrink-0 text-sm font-normal text-brand-muted">{row.record}</span>
      </Link>
      <span className="shrink-0 text-right text-sm">
        {row.clincher ? <span className="font-semibold text-brand-text">{CLINCHER_LABEL[row.clincher]}</span> : <span className="scoreboard-num font-semibold text-brand-text">{oddsPercent(row.playoff)}</span>}
        {row.change != null && row.clincher !== "e" ? <span className={`ml-2 scoreboard-num text-xs ${row.change >= 0 ? "text-brand-success" : "text-brand-danger"}`}>{row.change >= 0 ? "▲" : "▼"}{Math.abs(Math.round(row.change * 100))}</span> : null}
      </span>
    </li>
  );
}

export default async function EliminatedTrackerPage() {
  const board = await getPlayoffOddsBoard();
  const rows = board?.teams ?? [];
  const groups = [
    { id: "clinched", title: "Clinched", rows: rows.filter((r) => playoffStatus(r) === "clinched").sort((a, b) => "*zyx".indexOf(a.clincher!) - "*zyx".indexOf(b.clincher!)) },
    { id: "alive", title: "Still alive", rows: rows.filter((r) => ["lock", "likely", "bubble", "longshot"].includes(playoffStatus(r))) },
    { id: "brink", title: "On the brink (under 5%)", rows: rows.filter((r) => playoffStatus(r) === "unlikely") },
    { id: "eliminated", title: "Eliminated", rows: rows.filter((r) => playoffStatus(r) === "eliminated").sort((a, b) => a.wins - b.wins) },
  ];
  const eliminated = groups[3]!.rows;
  const clinched = groups[0]!.rows;
  const faq = [
    { question: "Which NFL teams are eliminated from the playoffs?", answer: eliminated.length ? `As of Week ${board!.week}, ${eliminated.length} teams are eliminated: ${listNames(eliminated)}.` : "No NFL team has been mathematically eliminated yet." },
    { question: "Which NFL teams have clinched a playoff spot?", answer: clinched.length ? `${clinched.map((r) => `${r.team.shortName} (${CLINCHER_LABEL[r.clincher!]!.replace("Clinched ", "")})`).join(", ")}.` : "No team has clinched a playoff berth yet." },
    { question: "How are playoff chances calculated?", answer: `We simulate the rest of the regular season ${board?.runs.toLocaleString("en-US") ?? "5,000"} times using each team's point differential and apply the NFL tiebreakers to every simulated finish. Clinch and elimination markers follow the official standings.` },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Playoffs", href: "/nfl/playoffs" }, { label: "Clinched & eliminated" }]} />
      <SeoHubShell
        title="NFL clinch & elimination tracker"
        description={board ? `Week ${board.week} · updated ${easternDay(board.computedAt)} · tap a team for what it needs` : "Playoff chances publish once the season simulation has run."}
        links={[
          { href: "/nfl/playoff-predictor", label: "Playoff predictor" },
          { href: "/nfl/playoffs", label: "Playoff picture" },
          { href: "/nfl/draft-order", label: "Draft order" },
          { href: "/nfl/standings", label: "Standings" },
        ]}
      >
        {board ? <p className="text-[15px] leading-7 text-brand-text" data-answer>{faq[0]!.answer} {clinched.length ? `${clinched.length} ${clinched.length === 1 ? "team has" : "teams have"} clinched.` : ""}</p> : null}
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.filter((g) => g.rows.length).map((group) => (
            <section key={group.id} className="card !p-4" aria-labelledby={`group-${group.id}`}>
              <h2 id={`group-${group.id}`} className="font-display text-lg font-semibold text-brand-text">{group.title} <span className="text-sm font-normal text-brand-muted">({group.rows.length})</span></h2>
              <ul className="divide-y divide-brand-border">{group.rows.map((row) => <TeamRow key={row.team.id} row={row} />)}</ul>
            </section>
          ))}
        </div>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Clinch & elimination FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoffs/eliminated" />
      </SeoHubShell>
    </>
  );
}
