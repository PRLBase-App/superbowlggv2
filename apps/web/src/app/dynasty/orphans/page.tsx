import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { CreateOrphanForm } from "@/components/orphan-actions";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getSession } from "@/lib/session";
import { prisma } from "@sbgg/db";

export const dynamic = "force-dynamic";

const FAQ = [
  { question: "What is an orphan team?", answer: "An orphan is a team in a league whose manager has left. The league keeps the roster, contract and draft picks, and a new manager can take over." },
  { question: "Which leagues can be listed?", answer: "Dynasty leagues on Sleeper. Redraft and keeper leagues are not listed here. We check the league on Sleeper before a listing goes live." },
  { question: "How do I join an orphan team?", answer: "Open the Sleeper league link and follow the commissioner's instructions. Superbowl.gg only connects people; the league and its commissioner decide who joins." },
  { question: "Does Superbowl.gg handle money or contracts?", answer: "No. Fees, transfers and contracts between managers are agreed inside the league, not through this site." },
];

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: ["Dynasty Orphan Teams to Join on Sleeper", " · Find a Team"],
    description: "Open orphan dynasty teams on Sleeper: league details, roster size and the people interested. List your orphan team or show interest in one.",
    canonical: "/dynasty/orphans",
  });
}

export default async function OrphanExchangePage() {
  const [session, listings] = await Promise.all([
    getSession(),
    prisma.orphanListing.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, leagueName: true, season: true, totalRosters: true, teamName: true, note: true, createdAt: true, _count: { select: { interests: true } } },
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Dynasty orphan teams" }]} />
      <SeoHubShell title="Dynasty orphan teams" description="Dynasty leagues on Sleeper with a team that has no manager. Find one, show interest, or list your own." links={[{ href: "/pools", label: "Pools" }, { href: "/college-football", label: "College football" }]}>
        <section className="mb-8 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">Open orphan teams</h2>
          {listings.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {listings.map((listing) => (
                <Link key={listing.id} href={`/dynasty/orphans/${listing.id}`} className="card card-hover block !p-4">
                  <p className="text-xs uppercase tracking-wide text-brand-muted">{listing.season} · {listing.totalRosters} teams</p>
                  <p className="mt-1 font-semibold text-brand-text">{listing.leagueName}</p>
                  {listing.teamName ? <p className="text-sm text-brand-muted">Team: {listing.teamName}</p> : null}
                  <p className="mt-2 text-xs text-brand-muted">{listing._count.interests} {listing._count.interests === 1 ? "person" : "people"} interested</p>
                </Link>
              ))}
            </div>
          ) : <EmptyState title="No open orphan teams right now" body="New listings appear here as soon as a commissioner lists one." />}
        </section>

        <section className="mb-8 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">List an orphan team</h2>
          {session?.user ? <CreateOrphanForm /> : <p className="text-sm text-brand-muted"><Link href="/auth/sign-in" className="font-semibold text-brand-primary underline">Sign in</Link> to list a team from your Sleeper league.</p>}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">Frequently asked</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>
          ))}
        </section>
        <Card className="mt-8 !p-4 text-sm text-brand-muted">Listings are provided by commissioners and managers. Superbowl.gg is not affiliated with Sleeper. <Link href="/data-methodology" className="underline">How we handle data</Link>.</Card>
      </SeoHubShell>
    </>
  );
}
