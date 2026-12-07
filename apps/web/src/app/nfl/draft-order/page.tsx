import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getPlayoffOddsBoard, getSeasonSchedule, oddsPercent } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";

export const revalidate = 600;

const winPct = (t: { wins: number; losses: number; ties: number }) => (t.wins + t.ties / 2) / Math.max(1, t.wins + t.losses + t.ties);

/**
 * Projected first round: teams outside the current playoff field pick 1–18 (worst record first, lower strength of
 * schedule breaks ties), the 14 teams in playoff position pick 19–32 by record. Traded picks are not reflected.
 */
async function draftOrder() {
  const [schedule, board] = await Promise.all([getSeasonSchedule(), getPlayoffOddsBoard()]);
  if (!schedule) return null;
  const odds = new Map(board?.teams.map((t) => [t.team.id, t]) ?? []);
  const inField = new Set<string>();
  for (const conf of ["AFC", "NFC"]) {
    const teams = schedule.teams.filter((t) => t.conference === conf);
    const seeded = teams.filter((t) => (odds.get(t.id)?.espnSeed ?? 99) <= 7);
    const field = seeded.length === 7 ? seeded : [...teams].sort((a, b) => (odds.get(b.id)?.playoff ?? 0) - (odds.get(a.id)?.playoff ?? 0)).slice(0, 7);
    for (const t of field) inField.add(t.id);
  }
  const order = (a: (typeof schedule.teams)[number], b: (typeof schedule.teams)[number]) => winPct(a) - winPct(b) || a.sos - b.sos || a.name.localeCompare(b.name);
  const outside = schedule.teams.filter((t) => !inField.has(t.id)).sort(order);
  const playoff = schedule.teams.filter((t) => inField.has(t.id)).sort(order);
  const picks = [...outside, ...playoff].map((team, index, all) => {
    const tiedOnSos = all.some((other) => other.id !== team.id && inField.has(other.id) === inField.has(team.id) && winPct(other) === winPct(team) && other.sos === team.sos);
    return { pick: index + 1, team, playoffTeam: inField.has(team.id), odds: odds.get(team.id) ?? null, tiedOnSos };
  });
  return { season: schedule.season, week: board?.week ?? null, computedAt: board?.computedAt ?? new Date(), picks };
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await draftOrder();
  const year = (data?.season ?? new Date().getFullYear()) + 1;
  const top = data?.picks.slice(0, 3) ?? [];
  return buildPageMetadata({
    title: [`${year} NFL Draft Order${data?.week ? ` (Week ${data.week})` : ""}: Who Picks First?`, ` · Top ${top.length || 3} Picks`],
    description: top.length
      ? `Projected ${year} NFL draft order: ${top.map((p) => `${p.pick}. ${p.team.shortName} (${p.team.wins}-${p.team.losses}${p.team.ties ? `-${p.team.ties}` : ""})`).join(", ")}. All 32 first-round picks with strength of schedule tiebreaks and playoff odds, updated ${easternDay(data!.computedAt)}.`
      : `Projected ${year} NFL draft order with strength of schedule tiebreaks.`,
    canonical: "/nfl/draft-order",
  });
}

export default async function DraftOrderPage() {
  const data = await draftOrder();
  const year = (data?.season ?? new Date().getFullYear()) + 1;
  const first = data?.picks[0];
  const faq = [
    { question: `Who has the No. 1 pick in the ${year} NFL Draft?`, answer: first ? `If the season ended today, the ${first.team.name} (${first.team.wins}-${first.team.losses}${first.team.ties ? `-${first.team.ties}` : ""}) would pick first.` : "The order is set once regular-season games have been played." },
    { question: "How is the NFL draft order decided?", answer: "The 18 non-playoff teams pick 1–18 from worst to best record. Ties are broken by strength of schedule: the team whose opponents won fewer games picks first, then division or conference tiebreakers and a coin toss. The 14 playoff teams pick 19–32 based on when they are eliminated; the Super Bowl champion picks last." },
    { question: "Does this include traded picks?", answer: "No. This list shows each team's own original pick. Traded first-round picks move to the team that owns them, so check the trade before counting on a pick." },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: `${year} draft order` }]} />
      <SeoHubShell
        title={`${year} NFL draft order`}
        description={`Projected first round if the season ended today${data?.week ? ` · Week ${data.week}` : ""} · original picks, trades not included`}
        links={[
          { href: "/nfl/playoffs/eliminated", label: "Clinched & eliminated" },
          { href: "/nfl/playoff-predictor", label: "Playoff predictor" },
          { href: "/nfl/standings", label: "Standings" },
          { href: "/nfl/power-rankings", label: "Power rankings" },
        ]}
      >
        {first ? <p className="text-[15px] leading-7 text-brand-text" data-answer>{faq[0]!.answer} Strength of schedule breaks ties between teams with the same record.</p> : null}
        {data ? (
          <section className="card overflow-x-auto !p-0" aria-label="Projected first round">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="px-2 py-2 sm:px-3">Pick</th><th className="px-2 py-2 sm:px-3">Team</th><th className="px-2 py-2 text-right sm:px-3">W-L</th><th className="px-2 py-2 text-right sm:px-3">SOS</th><th className="px-2 py-2 text-right sm:px-3">Playoffs</th></tr></thead>
              <tbody className="divide-y divide-brand-border">
                {data.picks.map((p) => (
                  <tr key={p.team.id} className={p.pick === 19 ? "border-t-2 border-brand-primary/40" : ""}>
                    <td className="scoreboard-num px-2 py-2 text-lg text-brand-muted sm:px-3">{p.pick}</td>
                    <td className="px-2 py-2 sm:px-3"><Link href={`/nfl/teams/${p.team.slug}`} className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary"><span className="hidden min-[420px]:inline-flex"><TeamBadge abbr={p.team.abbreviation} color={p.team.primaryColor} logoUrl={p.team.logoUrl} size="sm" /></span><span className="sm:hidden">{p.team.shortName}</span><span className="hidden sm:inline">{p.team.name}</span></Link></td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.team.wins}-{p.team.losses}{p.team.ties ? `-${p.team.ties}` : ""}</td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.team.sos.toFixed(3).replace(/^0/, "")}{p.tiedOnSos ? "*" : ""}</td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.odds ? <Link href={`/nfl/playoffs/scenarios/${p.team.slug}`} className="hover:text-brand-primary">{p.odds.clincher === "e" ? "out" : oddsPercent(p.odds.playoff)}</Link> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-brand-muted">Picks 19–32 are the teams currently in playoff position. SOS = opponents&apos; combined winning percentage on the full schedule.{data.picks.some((p) => p.tiedOnSos) ? " * Same record and SOS: decided by division/conference tiebreakers or a coin toss." : ""}</p>
          </section>
        ) : <p className="card text-sm text-brand-muted">The draft order appears once the season data has loaded.</p>}
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Draft order FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/draft-order" />
      </SeoHubShell>
    </>
  );
}
