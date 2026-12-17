import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { CloseListingButton, InterestButton } from "@/components/orphan-actions";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getSession } from "@/lib/session";
import { prisma } from "@sbgg/db";

export const dynamic = "force-dynamic";

async function load(id: string) {
  return prisma.orphanListing.findUnique({
    where: { id },
    select: { id: true, sleeperLeagueId: true, leagueName: true, season: true, totalRosters: true, rosterId: true, teamName: true, note: true, status: true, ownerId: true, createdAt: true, _count: { select: { interests: true } } },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const listing = await load(id);
  if (!listing) return { title: "Orphan team not found" };
  return buildPageMetadata({
    title: [`${listing.leagueName} orphan team`, ` (${listing.season}) · Sleeper`],
    description: `Orphan dynasty team in ${listing.leagueName} on Sleeper: ${listing.totalRosters} teams, ${listing._count.interests} people interested. Show interest and contact the league through Sleeper.`,
    canonical: `/dynasty/orphans/${listing.id}`,
    robots: listing.status === "OPEN" ? undefined : { index: false, follow: true },
  });
}

export default async function OrphanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [listing, session] = await Promise.all([load(id), getSession()]);
  if (!listing) notFound();
  const mine = session?.user.id === listing.ownerId;
  const interested = session?.user ? Boolean(await prisma.orphanInterest.findUnique({ where: { listingId_userId: { listingId: listing.id, userId: session.user.id } }, select: { id: true } })) : false;
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Dynasty orphan teams", href: "/dynasty/orphans" }, { label: listing.leagueName }]} />
      <SeoHubShell title={listing.leagueName} description={`${listing.season} dynasty league on Sleeper · ${listing.totalRosters} teams`} links={[{ href: "/dynasty/orphans", label: "All orphan teams" }]}>
        <section className="card mb-6 space-y-3">
          <p className="text-xs uppercase tracking-wide text-brand-muted">Orphan team {listing.teamName ? `· ${listing.teamName}` : ""}</p>
          {listing.status !== "OPEN" ? <p className="rounded-lg bg-brand-surface2 p-3 text-sm text-brand-text">This team has been claimed or closed.</p> : null}
          {listing.note ? <p className="text-sm leading-6 text-brand-text">{listing.note}</p> : null}
          <p className="text-sm text-brand-muted">Season {listing.season} · {listing.totalRosters} teams · listed {listing.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" })}</p>
          <a href={`https://sleeper.com/leagues/${listing.sleeperLeagueId}`} target="_blank" rel="noopener noreferrer nofollow" className="btn-secondary inline-flex min-h-11">Open the league on Sleeper</a>
        </section>
        <section className="card space-y-3">
          <h2 className="font-display text-xl font-semibold text-brand-text">Interest</h2>
          {mine ? <p className="text-sm text-brand-muted">You listed this team. You see the number of people interested, not who they are.</p> : (
            <InterestButton listingId={listing.id} initialInterested={interested} initialCount={listing._count.interests} signedIn={Boolean(session?.user)} />
          )}
          {mine && listing.status === "OPEN" ? <CloseListingButton listingId={listing.id} /> : null}
        </section>
        <p className="mt-6 text-sm text-brand-muted">Superbowl.gg does not handle fees, transfers or contracts. Talk to the commissioner on Sleeper. <Link href="/dynasty/orphans" className="underline">Back to all orphan teams</Link>.</p>
      </SeoHubShell>
    </>
  );
}
