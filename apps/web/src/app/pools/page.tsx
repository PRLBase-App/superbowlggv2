import type { Metadata } from "next";
import Link from "@/components/link";
import { PoolCreateForm } from "@/components/pool-actions";
import { TeamBadge } from "@/components/ui";
import { prisma } from "@sbgg/db";
import { faqJsonLd } from "@/lib/answers";
import { plusSalesOpen } from "@/lib/plus/availability";
import { getPlusStatus } from "@/lib/plus/membership";
import { bracketWindow, currentPoolSeason, getPlayoffField, listMyPools, poolLimits } from "@/lib/pools";
import { getSession } from "@/lib/session";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/messages";

export const dynamic = "force-dynamic";

const FAQ = ["scoring", "lock", "money", "app"] as const;
const COMPARE: Array<{ key: string; free: MessageKey | null; plus: MessageKey }> = [
  { key: "pools", free: "pools.compare.poolsFree", plus: "pools.compare.poolsPlus" },
  { key: "extras", free: null, plus: "pools.compare.included" },
  { key: "joining", free: "pools.compare.free", plus: "pools.compare.free" },
];

export async function generateMetadata(): Promise<Metadata> {
  const [{ t, locale }, season] = await Promise.all([getI18n(), currentPoolSeason()]);
  return buildPageMetadata({ title: t("pools.metaTitle", { year: season + 1 }), description: t("pools.metaDescription"), canonical: "/pools", locale });
}

export default async function PoolsPage() {
  const [{ t, kickoff, href }, session, season] = await Promise.all([getI18n(), getSession(), currentPoolSeason()]);
  const [field, plus, mine] = await Promise.all([
    getPlayoffField(season),
    getPlusStatus(session?.user.id),
    session ? listMyPools(session.user.id, season) : Promise.resolve([]),
  ]);
  const owned = session ? await prisma.pool.count({ where: { ownerId: session.user.id, season } }) : 0;
  const window = bracketWindow(field);
  const salesOpen = plusSalesOpen();
  const faq = FAQ.map((id) => ({ question: t(`pools.faq.${id}Q` as MessageKey), answer: t(`pools.faq.${id}A` as MessageKey) }));
  const status = window === "locked" ? t("pools.statusLocked") : window === "open" ? (field?.lockAt ? t("pools.statusOpen", { date: kickoff(field.lockAt) }) : t("pools.statusOpenNoDate")) : t("pools.statusWaiting");
  const next = encodeURIComponent(href("/pools"));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />

      <section className="card yardlines relative overflow-hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{t("pools.eyebrow")}</p>
        <h1 className="mt-2 font-display text-4xl font-bold text-brand-text sm:text-5xl">{t("pools.title")}</h1>
        <p className="mt-3 max-w-2xl text-base text-brand-muted sm:text-lg">{t("pools.lead")}</p>
        <p className="mt-4 inline-flex rounded-xl bg-brand-surface2 px-4 py-2 text-sm text-brand-text ring-1 ring-brand-border">{status}</p>
      </section>

      {mine.length ? (
        <section aria-labelledby="my-pools" className="space-y-3">
          <h2 id="my-pools" className="font-display text-2xl font-bold text-brand-text">{t("pools.myPools")}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.map(({ pool, submittedAt }) => (
              <li key={pool.code}>
                <Link href={`/pools/${pool.code}`} className="card flex flex-col gap-1 transition hover:border-brand-gold/60">
                  <span className="font-semibold text-brand-text">{pool.name}</span>
                  <span className="text-sm text-brand-muted">
                    {pool._count.members === 1 ? t("pools.membersOne") : t("pools.membersCount", { count: pool._count.members })} · {submittedAt ? t("pools.bracketDone") : t("pools.bracketOpen")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="create-pool" className="card space-y-4">
        <h2 id="create-pool" className="font-display text-2xl font-bold text-brand-text">{t("pools.createTitle")}</h2>
        {session ? (
          <PoolCreateForm canCreate={owned < poolLimits(plus.active).pools} salesOpen={salesOpen} />
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-brand-muted">{t("pools.createSignedOut")}</p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/auth/sign-up?next=${next}`} className="btn-primary">{t("pools.signUp")}</Link>
              <Link href={`/auth/sign-in?next=${next}`} className="btn-secondary">{t("pools.signIn")}</Link>
            </div>
          </div>
        )}
        <p className="text-xs text-brand-muted">{t("pools.disclaimer")}</p>
      </section>

      <section aria-labelledby="pool-steps" className="space-y-3">
        <h2 id="pool-steps" className="font-display text-2xl font-bold text-brand-text">{t("pools.stepsTitle")}</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {(["step1", "step2", "step3"] as const).map((step, index) => (
            <li key={step} className="card flex gap-3 text-sm text-brand-muted">
              <span className="font-display text-2xl font-bold text-brand-gold">{index + 1}</span>
              <span>{t(`pools.${step}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pool-field" className="space-y-3">
        <h2 id="pool-field" className="font-display text-2xl font-bold text-brand-text">{field?.final ? t("pools.field") : t("pools.fieldProjected")}</h2>
        {field ? (
          <>
            {field.final ? null : <p className="text-sm text-brand-muted">{t("pools.fieldProjectedNote")}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {(["AFC", "NFC"] as const).map((conference) => (
                <div key={conference} className="card space-y-2">
                  <h3 className="font-display text-lg font-bold text-brand-text">{conference}</h3>
                  <ol className="space-y-1.5">
                    {field.seeds.filter((row) => row.conference === conference).sort((a, b) => a.seed - b.seed).map((row) => {
                      const team = field.teams[row.teamId];
                      return team ? (
                        <li key={row.teamId} className="flex items-center gap-2 text-sm">
                          <span className="w-4 text-right tabular-nums text-brand-muted">{row.seed}</span>
                          <TeamBadge abbr={team.abbreviation} name={team.name} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" link={`/nfl/teams/${team.slug}`} />
                        </li>
                      ) : null;
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="card text-sm text-brand-muted">{t("pools.noField")}</p>
        )}
      </section>

      <section aria-labelledby="pool-compare" className="space-y-3">
        <h2 id="pool-compare" className="font-display text-2xl font-bold text-brand-text">{t("pools.compareTitle")}</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th scope="col" className="px-4 py-3"><span className="sr-only">{t("plus.compare.feature")}</span></th>
                <th scope="col" className="px-4 py-3">{t("pools.compare.free")}</th>
                <th scope="col" className="px-4 py-3 text-brand-gold">SBGG+</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row) => (
                <tr key={row.key} className="border-b border-brand-border/60 last:border-0">
                  <th scope="row" className="px-4 py-3 font-medium text-brand-text">{t(`pools.compare.${row.key}` as MessageKey)}</th>
                  <td className="px-4 py-3 text-brand-muted">{row.free ? t(row.free) : "–"}</td>
                  <td className="px-4 py-3 text-brand-text">{t(row.plus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {salesOpen && !plus.active ? <Link href="/plus" className="btn-ghost inline-flex">SBGG+ →</Link> : null}
      </section>

      <section aria-labelledby="pool-faq" className="space-y-3">
        <h2 id="pool-faq" className="font-display text-2xl font-bold text-brand-text">{t("pools.faqTitle")}</h2>
        <div className="space-y-2">
          {faq.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer list-none font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
