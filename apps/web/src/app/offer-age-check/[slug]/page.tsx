import type { Metadata } from "next";
import Link from "@/components/link";

export const metadata: Metadata = {
  title: "Age confirmation",
  description: "Age confirmation for age-restricted affiliate offers.",
  robots: { index: false, follow: false },
};

export default async function OfferAgeCheckPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const { slug } = await params;
  const { p } = await searchParams;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  return <main className="mx-auto max-w-xl py-16">
    <section className="card space-y-5">
      <h1 className="font-display text-2xl font-bold text-brand-text">Confirm that you are 21 or older</h1>
      <p className="text-sm leading-6 text-brand-muted">This link leads to an independent partner and may concern real-money sports betting. Superbowl.gg does not accept wagers. Availability depends on your verified location and the partner&apos;s terms.</p>
      <form action="/api/affiliate/age-attestation" method="post" className="space-y-4">
        <input type="hidden" name="offer" value={slug} />
        {p ? <input type="hidden" name="placement" value={p} /> : null}
        <label className="flex items-start gap-3 text-sm text-brand-text"><input className="mt-1" type="checkbox" name="confirm" value="yes" required />I confirm that I am at least 21 years old.</label>
        <button className="btn-primary" type="submit">Continue to partner</button>
      </form>
      <p className="text-xs leading-5 text-brand-muted">If gambling is not fun or affordable, stop. See our <Link href="/responsible-gaming" className="underline">responsible gaming resources</Link>. Your confirmation is stored for 30 days; it does not override state law or partner verification.</p>
      <Link href="/marketplace" className="text-sm underline">Return to the Rewards Store</Link>
    </section>
  </main>;
}
