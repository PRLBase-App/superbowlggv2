import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { BracketPicker } from "@/components/bracket-picker";
import { scoreBracket, type BracketPicks } from "@sbgg/core";
import { bracketWindow, clientResults, displayName, getPlayoffField, getPool, loadBracketResults, poolScoring } from "@/lib/pools";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ member?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ code }, { t }] = await Promise.all([params, getI18n()]);
  const pool = await getPool(code);
  return { title: pool ? `${t("pools.yourBracket")} · ${pool.name}` : t("pools.title"), robots: { index: false, follow: false } };
}

export default async function PoolBracketPage({ params, searchParams }: Props) {
  const [{ code }, { member }] = await Promise.all([params, searchParams]);
  const pool = await getPool(code);
  if (!pool) notFound();
  const [{ t, href }, session] = await Promise.all([getI18n(), getSession()]);
  const poolPath = `/pools/${pool.code}`;
  if (pool.type !== "BRACKET") redirect(href(poolPath));
  if (!session) redirect(`/auth/sign-in?next=${encodeURIComponent(href(`${poolPath}/bracket`))}`);
  const me = pool.members.find((row) => row.userId === session.user.id);
  if (!me) redirect(href(poolPath));

  const field = await getPlayoffField(pool.season);
  const window = bracketWindow(field);
  // Other members' brackets stay hidden until picks lock.
  const target = member && member !== me.userId ? (window === "locked" ? pool.members.find((row) => row.userId === member) : undefined) : me;
  if (!target) redirect(href(poolPath));
  const own = target.userId === me.userId;
  const results = field && window === "locked" ? await loadBracketResults(field) : null;
  const picks = (target.picks as BracketPicks | null) ?? {};
  const score = results ? scoreBracket(picks, results, poolScoring(pool)) : null;
  const mode = !own || window === "locked" ? "view" : window === "open" ? "edit" : "preview";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link href={poolPath} className="text-sm text-brand-muted underline hover:text-brand-text">{t("pools.backToPool", { pool: pool.name })}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-brand-text">{own ? t("pools.yourBracket") : t("pools.bracketOf", { name: displayName(target.user) })}</h1>
        {score ? <p className="text-lg font-semibold text-brand-gold">{t("pools.pointsSummary", { points: score.points, max: score.maxPoints })}</p> : null}
      </div>
      {field ? (
        <BracketPicker
          code={pool.code}
          seeds={field.seeds}
          teams={Object.fromEntries(Object.values(field.teams).map((team) => [team.id, { id: team.id, abbreviation: team.abbreviation, shortName: team.shortName, logoUrl: team.logoUrl, primaryColor: team.primaryColor }]))}
          initialPicks={mode === "preview" ? {} : picks}
          initialTiebreaker={mode === "preview" ? null : target.tiebreaker}
          mode={mode}
          results={results ? clientResults(results) : null}
        />
      ) : (
        <p className="card text-sm text-brand-muted">{t("pools.noField")}</p>
      )}
      <p className="text-xs text-brand-muted">{t("pools.disclaimer")}</p>
    </div>
  );
}
