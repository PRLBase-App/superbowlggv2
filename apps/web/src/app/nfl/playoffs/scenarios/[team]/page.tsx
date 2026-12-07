import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { CLINCHER_LABEL, getPlayoffOddsBoard, oddsPercent, playoffStatus, type TeamPlayoffOdds } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";

export const revalidate = 600;

async function load(slug: string) {
  const board = await getPlayoffOddsBoard();
  const row = board?.teams.find((t) => t.team.slug === slug);
  return board && row ? { board, row } : null;
}

const nick = (row: TeamPlayoffOdds) => row.team.shortName || row.team.name.split(" ").at(-1)!;
const points = (value: number) => `${value >= 0 ? "+" : "−"}${Math.abs(Math.round(value * 100))}`;

/** The team's next game among the analyzed games (the board can include a Monday-night straggler). */
function ownGame(row: TeamPlayoffOdds) {
  const own = row.rooting.filter((r) => r.winner.id === row.team.id || r.loser.id === row.team.id);
  return own.sort((a, b) => (a.kickoff?.getTime() ?? Infinity) - (b.kickoff?.getTime() ?? Infinity))[0] ?? null;
}

function rootFor(row: TeamPlayoffOdds) {
  return row.rooting.filter((r) => r.winner.id !== row.team.id && r.loser.id !== row.team.id && r.ifWinner - r.ifLoser >= 0.005).slice(0, 5);
}

function answer(row: TeamPlayoffOdds): string {
  const name = row.team.name;
  const status = playoffStatus(row);
  if (status === "eliminated") return `No. The ${name} (${row.record}) have been eliminated from playoff contention.`;
  if (status === "clinched") return `The ${name} (${row.record}) have ${CLINCHER_LABEL[row.clincher!]!.toLowerCase()}. They win the ${row.team.division} in ${oddsPercent(row.division)} and earn the No. 1 seed in ${oddsPercent(row.seed1)} of simulations.`;
  const game = ownGame(row);
  const own = game ? ` A win in their next game lifts it to ${oddsPercent(game.winner.id === row.team.id ? game.ifWinner : game.ifLoser)}; a loss drops it to ${oddsPercent(game.winner.id === row.team.id ? game.ifLoser : game.ifWinner)}.` : "";
  return `Yes, the ${name} (${row.record}) are still alive: they make the playoffs in ${oddsPercent(row.playoff)} of our simulations of the remaining schedule.${own}`;
}

export async function generateMetadata({ params }: { params: Promise<{ team: string }> }): Promise<Metadata> {
  const { team } = await params;
  const data = await load(team);
  if (!data) return { title: "Playoff scenarios not found", robots: { index: false } };
  const { board, row } = data;
  const status = playoffStatus(row);
  const short = nick(row);
  const title = status === "eliminated"
    ? [`Are the ${short} Eliminated? Playoff Status (Week ${board.week})`]
    : status === "clinched"
      ? [`${short} Clinch: Seeding Chances (Week ${board.week})`, ` · No. 1 Seed ${oddsPercent(row.seed1)}`]
      : [`${short} Playoff Chances (Week ${board.week}): ${oddsPercent(row.playoff)}`, ` · What the ${short} Need`];
  const game = ownGame(row);
  const top = rootFor(row)[0];
  const description = `${row.team.name} (${row.record}): ${status === "eliminated" ? "eliminated" : `${oddsPercent(row.playoff)} playoff chance`}${row.change != null && status !== "eliminated" ? ` (${points(row.change)} since last week)` : ""}.${game && status !== "eliminated" ? ` Win: ${oddsPercent(game.winner.id === row.team.id ? game.ifWinner : game.ifLoser)}, loss: ${oddsPercent(game.winner.id === row.team.id ? game.ifLoser : game.ifWinner)}.` : ""}${top ? ` Root for ${top.winner.shortName} over ${top.loser.shortName}.` : ""} Updated ${easternDay(board.computedAt)}.`;
  return buildPageMetadata({ title, description, canonical: `/nfl/playoffs/scenarios/${row.team.slug}` });
}

export default async function PlayoffScenariosPage({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  const data = await load(team);
  if (!data) notFound();
  const { board, row } = data;
  const short = nick(row);
  const status = playoffStatus(row);
  const game = ownGame(row);
  const roots = rootFor(row);
  const rivals = board.teams.filter((t) => t.team.division === row.team.division);
  const ifWin = game ? (game.winner.id === row.team.id ? game.ifWinner : game.ifLoser) : null;
  const ifLoss = game ? (game.winner.id === row.team.id ? game.ifLoser : game.ifWinner) : null;
  const opponent = game ? (game.winner.id === row.team.id ? game.loser : game.winner) : null;
  const faq = [
    { question: `Can the ${row.team.name} still make the playoffs?`, answer: answer(row) },
    ...(game && status !== "eliminated" && opponent ? [{ question: `What do the ${row.team.name} need to make the playoffs?`, answer: `Win against the ${opponent.name} first: that moves their playoff chance to ${oddsPercent(ifWin!)}, a loss to ${oddsPercent(ifLoss!)}.${roots.length ? ` They also benefit if ${roots.slice(0, 2).map((r) => `the ${r.winner.name} beat the ${r.loser.name}`).join(" and ")}.` : ""}` }] : []),
    { question: `What are the ${row.team.name}' chances to win the ${row.team.division}?`, answer: `${oddsPercent(row.division)} in our simulations; their chance at the conference's No. 1 seed is ${oddsPercent(row.seed1)}.` },
  ];
  const seedBars = [1, 2, 3, 4, 5, 6, 7].map((seed) => ({ label: `Seed ${seed}`, value: row.seeds[seed] ?? 0 }));
  seedBars.push({ label: "Out", value: Math.max(0, 1 - row.playoff) });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Playoffs", href: "/nfl/playoffs" }, { label: `${short} scenarios` }]} />
      <SeoHubShell
        title={`${row.team.name} playoff chances`}
        description={`Week ${board.week} · ${row.record} · ${row.team.division} · updated ${easternDay(board.computedAt)}`}
        links={[
          { href: `/nfl/teams/${row.team.slug}`, label: `${short} team page` },
          { href: "/nfl/playoff-predictor", label: "Playoff predictor" },
          { href: "/nfl/playoffs", label: "Playoff picture" },
          { href: "/nfl/playoffs/eliminated", label: "Clinched & eliminated" },
        ]}
      >
        <section className="card space-y-4 !p-5" aria-label={`${short} playoff odds`}>
          <div className="flex flex-wrap items-center gap-3">
            <TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="lg" />
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-brand-muted">{row.clincher ? CLINCHER_LABEL[row.clincher] : status === "lock" ? "Virtual lock" : status === "likely" ? "Likely in" : status === "bubble" ? "On the bubble" : status === "longshot" ? "Long shot" : "Needs a miracle"}</p>
              <p className="text-sm text-brand-muted">{row.espnSeed ? `Current seed: ${row.espnSeed <= 7 ? `No. ${row.espnSeed}` : `${row.espnSeed}th in the ${row.team.conference}`}` : null}</p>
            </div>
          </div>
          <p className="text-[15px] leading-7 text-brand-text" data-answer>{answer(row)}</p>
          <div className="grid grid-cols-3 gap-3">
            {[["Playoffs", row.playoff, row.change], ["Division", row.division, null], ["No. 1 seed", row.seed1, null]].map(([label, value, change]) => (
              <div key={label as string} className="rounded-xl bg-brand-surface2 p-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label as string}</p>
                <p className="scoreboard-num text-2xl text-brand-text sm:text-3xl">{oddsPercent(value as number)}</p>
                {typeof change === "number" ? <p className={`text-xs font-semibold ${change >= 0 ? "text-brand-success" : "text-brand-danger"}`}>{points(change)} pts vs last week</p> : null}
              </div>
            ))}
          </div>
        </section>

        {game && opponent && status !== "eliminated" ? (
          <section className="card space-y-3 !p-5" aria-labelledby="this-week">
            <h2 id="this-week" className="font-display text-xl font-semibold text-brand-text">What the {short} need in their next game</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-brand-success/40 bg-brand-success/5 p-3"><p className="text-xs font-semibold uppercase text-brand-muted">Win vs {opponent.shortName}</p><p className="scoreboard-num text-2xl text-brand-text">{oddsPercent(ifWin!)}</p></div>
              <div className="rounded-xl border border-brand-danger/40 bg-brand-danger/5 p-3"><p className="text-xs font-semibold uppercase text-brand-muted">Loss vs {opponent.shortName}</p><p className="scoreboard-num text-2xl text-brand-text">{oddsPercent(ifLoss!)}</p></div>
            </div>
            {game.kickoff ? <p className="text-sm text-brand-muted">{game.kickoff.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET{game.broadcast ? ` · ${game.broadcast}` : ""} · <Link href={`/games/${game.gameId}`} className="font-semibold text-brand-primary hover:underline">Game center & free pick</Link></p> : null}
          </section>
        ) : null}

        {roots.length && status !== "eliminated" ? (
          <section className="card space-y-3 !p-5" aria-labelledby="root-for">
            <h2 id="root-for" className="font-display text-xl font-semibold text-brand-text">Root for these results this week</h2>
            <ul className="divide-y divide-brand-border">
              {roots.map((r) => (
                <li key={r.gameId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <Link href={`/games/${r.gameId}`} className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary">
                    <TeamBadge abbr={r.winner.abbreviation} color={r.winner.primaryColor} logoUrl={r.winner.logoUrl} size="sm" />{r.winner.shortName} over {r.loser.shortName}
                  </Link>
                  <span className="scoreboard-num text-brand-muted">{oddsPercent(r.ifWinner)} vs {oddsPercent(r.ifLoser)} <span className="font-semibold text-brand-success">({points(r.ifWinner - r.ifLoser)})</span></span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="card space-y-3 !p-5" aria-labelledby="seed-chances">
          <h2 id="seed-chances" className="font-display text-xl font-semibold text-brand-text">{short} seeding chances</h2>
          <div className="space-y-1.5">
            {seedBars.map((bar) => (
              <div key={bar.label} className="grid grid-cols-[64px_minmax(0,1fr)_48px] items-center gap-2 text-sm">
                <span className="text-brand-muted">{bar.label}</span>
                <span className="h-3 overflow-hidden rounded-full bg-brand-surface2"><span className={`block h-full rounded-full ${bar.label === "Out" ? "bg-brand-danger/60" : "bg-brand-primary"}`} style={{ width: `${Math.round(bar.value * 100)}%` }} /></span>
                <span className="scoreboard-num text-right">{oddsPercent(bar.value)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card space-y-2 !p-5" aria-labelledby="division-race">
          <h2 id="division-race" className="font-display text-xl font-semibold text-brand-text">{row.team.division} race</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-1.5">Team</th><th className="py-1.5 text-right">Record</th><th className="py-1.5 text-right">Division</th><th className="py-1.5 text-right">Playoffs</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {rivals.map((t) => (
                <tr key={t.team.id} className={t.team.id === row.team.id ? "font-semibold" : ""}>
                  <td className="py-2"><Link href={`/nfl/playoffs/scenarios/${t.team.slug}`} className="hover:text-brand-primary">{t.team.shortName}</Link>{t.clincher ? <span className="ml-1 text-xs text-brand-muted">({t.clincher})</span> : null}</td>
                  <td className="scoreboard-num py-2 text-right">{t.record}</td>
                  <td className="scoreboard-num py-2 text-right">{oddsPercent(t.division)}</td>
                  <td className="scoreboard-num py-2 text-right">{oddsPercent(t.playoff)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{short} playoff FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>

        <p className="text-xs leading-5 text-brand-muted">Chances come from {board.runs.toLocaleString("en-US")} simulations of the remaining regular season using each team&apos;s point differential and the NFL tiebreakers (head-to-head, division, common games, conference, strength of victory and schedule). Clinch and elimination markers follow the official standings. Updated {board.computedAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET.</p>
      </SeoHubShell>
    </>
  );
}
