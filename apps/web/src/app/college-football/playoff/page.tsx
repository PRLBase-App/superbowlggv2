import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { CfbBracket } from "@/components/cfb-bracket";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getCommitteeRanking } from "@/lib/cfb/espn";
import { FIELD_SIZE, type Seed } from "@/lib/cfb/playoff24";

export const revalidate = 1800;

const FAQ = [
  { question: "Which teams are in the 24-team bracket?", answer: "The bracket starts from the current selection committee ranking. Teams 1 to 24 are seeded in order; the field changes with every published ranking." },
  { question: "Who gets a bye?", answer: "As proposed for 2027, seeds 1 to 8 skip the first round. Seeds 9 to 24 play eight first-round games, and the higher seed hosts." },
  { question: "How are later rounds paired?", answer: "The bracket re-pairs the remaining teams by seed after each round: the best remaining seed plays the lowest. The official second-round pairing may differ, so check the final rules when they are published." },
  { question: "Does this predict the champion?", answer: "No. The bracket is a tool to test scenarios. Filling it with the seeding (chalk) shows what happens if the higher seed wins every game." },
];

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: ["24-Team College Football Playoff Bracket", " · Simulator"],
    description: "Fill in the 24-team College Football Playoff bracket: byes for seeds 1 to 8, first-round games, and every round after it, seeded from the current committee ranking.",
    canonical: "/college-football/playoff",
  });
}

export default async function PlayoffBracketPage() {
  const board = await getCommitteeRanking();
  const field: Seed[] = (board?.teams ?? []).slice(0, FIELD_SIZE).map((team) => ({
    seed: team.rank,
    teamId: team.teamId,
    name: team.name,
    abbreviation: team.abbreviation,
    logo: team.logo,
    record: team.record,
  }));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "College football", href: "/college-football" }, { label: "24-team playoff" }]} />
      <SeoHubShell title="24-team College Football Playoff bracket" description="Pick every winner and see how the bracket plays out, seeded from the current ranking." links={[{ href: "/college-football", label: "College football hub" }, { href: "/pools", label: "Playoff pools" }]}>
        <section className="mb-6 space-y-2 text-sm leading-6 text-brand-muted">
          <p>The bracket uses the 24-team format proposed for the 2027 season: seeds 1 to 8 get a first-round bye, and seeds 9 to 24 play first. Later rounds re-pair the remaining teams by seed. Official rules may change before the first game.</p>
          <p>Seeds come from the current committee ranking{board?.updated ? ` (updated ${new Date(board.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })})` : ""}. This is a simulator, not a prediction.</p>
        </section>
        {field.length === FIELD_SIZE ? <CfbBracket field={field} /> : <EmptyState title="The ranking is not available yet" body="We need 24 ranked teams to build the bracket. Check the college football hub for the latest rankings." action={{ href: "/college-football", label: "Go to the hub" }} />}
        <section className="mt-10 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">Frequently asked</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>
          ))}
          <p className="text-sm text-brand-muted">Read the <Link href="/blog" className="underline">latest College Football Playoff explainers</Link>.</p>
        </section>
      </SeoHubShell>
    </>
  );
}
