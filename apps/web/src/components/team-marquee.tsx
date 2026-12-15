import Image from "next/image";
import Link from "@/components/link";
import { getI18n } from "@/i18n/server";

type MarqueeTeam = { id: string; slug: string; name: string; abbreviation: string; logoUrl: string | null };

function TeamStrip({ teams, duplicate = false, t }: { teams: MarqueeTeam[]; duplicate?: boolean; t: Awaited<ReturnType<typeof getI18n>>["t"] }) {
  return (
    <div className="flex items-center gap-3 pr-3" aria-hidden={duplicate || undefined}>
      {teams.map((team) => duplicate ? (
        <div key={`duplicate-${team.id}`} className="logo-tile flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl border border-brand-border p-3 shadow-sm">
          {team.logoUrl ? <Image src={team.logoUrl} alt="" width={52} height={52} className="h-11 w-11 object-contain" /> : <span className="font-display text-sm text-brand-muted">{team.abbreviation}</span>}
        </div>
      ) : (
        <Link key={team.id} href={`/nfl/teams/${team.slug}`} className="logo-tile flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl border border-brand-border p-3 shadow-sm transition hover:-translate-y-1 hover:border-brand-primary/40" aria-label={t("tm.open", { name: team.name })}>
          {team.logoUrl ? <Image src={team.logoUrl} alt={t("nw.logoAlt", { team: team.name })} width={52} height={52} className="h-11 w-11 object-contain" /> : <span className="font-display text-sm text-brand-muted">{team.abbreviation}</span>}
        </Link>
      ))}
    </div>
  );
}

export async function TeamMarquee({ teams }: { teams: MarqueeTeam[] }) {
  if (!teams.length) return null;
  const { t } = await getI18n();
  return (
    <section aria-label={t("tm.all")} className="overflow-hidden py-1">
      <div className="logo-marquee flex"><TeamStrip teams={teams} t={t} /><TeamStrip teams={teams} duplicate t={t} /></div>
    </section>
  );
}
