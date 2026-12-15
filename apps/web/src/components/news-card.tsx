import Image from "next/image";
import { ArrowUpRight, Clock3 } from "lucide-react";
import { getI18n } from "@/i18n/server";

type NewsCardItem = {
  title: string;
  excerpt: string | null;
  author: string | null;
  url: string;
  source: string;
  sourceImageUrl: string | null;
  publishedAt: Date;
  team: { name: string; abbreviation: string; logoUrl: string | null; primaryColor: string | null } | null;
};

/** Only real franchise logos (the AFC/NFC Pro Bowl placeholders use a low-res provider image). Source artwork such as ESPN's 55px GIF is never upscaled. */
function teamLogo(team: NewsCardItem["team"]): string | null {
  if (!team?.logoUrl || team.abbreviation.length < 2 || team.logoUrl.includes("api-sports.io/american-football/teams")) return null;
  return team.logoUrl;
}

export async function NewsCard({ item, featured = false }: { item: NewsCardItem; featured?: boolean }) {
  const { t, date } = await getI18n();
  const logo = teamLogo(item.team);
  const team = logo ? item.team : null;
  return (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className={`card card-hover group grid overflow-hidden !p-0 ${featured ? "md:grid-cols-[1.05fr_1fr]" : "grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr]"}`}>
      <div className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#eef4fb] to-[#e4edf8] ${featured ? "min-h-56" : "min-h-32"}`} style={team?.primaryColor ? { backgroundImage: `linear-gradient(145deg, ${team.primaryColor}22, #ffffff)` } : undefined}>
        {logo && team ? <Image src={logo} alt={t("nw.logoAlt", { team: team.name })} width={featured ? 320 : 160} height={featured ? 320 : 160} sizes={featured ? "(max-width: 768px) 60vw, 320px" : "112px"} className={`${featured ? "max-h-48 p-6" : "max-h-28 p-4"} h-full w-full object-contain transition duration-300 group-hover:scale-105`} />
          : <span className="flex flex-col items-center gap-1 text-center"><span className={`font-display font-bold tracking-tight text-brand-primary ${featured ? "text-5xl" : "text-2xl"}`}>{item.source}</span><span className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-muted">{t("nw.cardLabel")}</span></span>}
      </div>
      <div className={featured ? "p-6" : "p-4"}>
        <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-primary">
          <span>{item.source}{team ? ` · ${team.abbreviation}` : ""}</span>
          <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
        <h3 className={`mt-2 font-display font-semibold normal-case leading-tight text-brand-text ${featured ? "text-2xl" : "line-clamp-3 text-base sm:line-clamp-2"}`}>{item.title}</h3>
        {item.excerpt ? <p className={`mt-2 text-sm leading-6 text-brand-muted ${featured ? "line-clamp-4" : "line-clamp-2"}`}>{item.excerpt}</p> : null}
        <p className="mt-3 flex items-center gap-1.5 text-xs text-brand-muted"><Clock3 className="h-3.5 w-3.5" /> {date(item.publishedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} {t("common.et")}</p>
      </div>
    </a>
  );
}
