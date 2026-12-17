import Image from "next/image";
import Link from "@/components/link";
import { ExternalLink, Mail } from "lucide-react";
import { brand } from "@sbgg/core";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { MessageKey } from "@/i18n/messages";
import { getI18n } from "@/i18n/server";
import { plusSalesOpen } from "@/lib/plus/availability";

type FooterLink = { href: string; label: MessageKey };

const NFL_LINKS: FooterLink[] = [
  { href: "/nfl", label: "footer.link.hub" },
  { href: "/nfl/news", label: "footer.link.news" },
  { href: "/blog", label: "footer.link.blog" },
  { href: "/nfl/schedule", label: "footer.link.schedule" },
  { href: "/nfl/tv-schedule", label: "footer.link.tv" },
  { href: "/nfl/scores", label: "footer.link.scores" },
  { href: "/nfl/standings", label: "footer.link.standings" },
  { href: "/nfl/playoffs", label: "footer.link.playoffs" },
  { href: "/nfl/playoff-predictor", label: "footer.link.predictor" },
  { href: "/nfl/matchups", label: "footer.link.matchups" },
  { href: "/nfl/odds-calculator", label: "footer.link.oddsCalculator" },
  { href: "/nfl/stats", label: "footer.link.stats" },
  { href: "/nfl/teams", label: "footer.link.teams" },
];

const COMMUNITY_LINKS: FooterLink[] = [
  { href: "/plus", label: "footer.link.plus" },
  { href: "/pools", label: "footer.link.pools" },
  { href: "/college-football", label: "footer.link.cfb" },
  { href: "/dynasty/orphans", label: "footer.link.orphans" },
  { href: "/predict", label: "footer.link.predict" },
  { href: "/games", label: "footer.link.games" },
  { href: "/predictions", label: "footer.link.predictions" },
  { href: "/leaderboard", label: "footer.link.leaderboard" },
  { href: "/how-it-works", label: "footer.link.howItWorks" },
  { href: "/super-bowl", label: "footer.link.superBowl" },
  { href: "/super-bowl/squares", label: "footer.link.squares" },
  { href: "/super-bowl/prop-bets", label: "footer.link.props" },
  { href: "/widgets", label: "footer.link.widgets" },
  { href: "/blog/feed.xml", label: "footer.link.rss" },
];

const LEGAL: FooterLink[] = [
  { href: "/data-methodology", label: "footer.link.methodology" },
  { href: "/affiliate-disclosure", label: "footer.link.affiliate" },
  { href: "/responsible-gaming", label: "footer.link.responsible" },
  { href: "/privacy", label: "footer.link.privacy" },
  { href: "/terms", label: "footer.link.terms" },
];

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817-5.967 6.817H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

function TelegramLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0Zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635Z" />
    </svg>
  );
}

export async function SiteFooter() {
  const { t } = await getI18n();
  return (
    <footer className="mt-16 border-t border-white/10 bg-brand-nav text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_0.8fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2" aria-label={t("ui.header.home")}>
              <span className="logo-tile flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl p-0.5">
                <Image src="/logo.svg" alt="" width={44} height={44} className="h-full w-full object-contain" />
              </span>
              <span className="text-[21px] font-black leading-none tracking-[-0.055em] text-white">
                superbowl<span className="text-[#4f7dff]">.gg</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
              {t("footer.tagline")}
            </p>
            <div className="mt-5 flex flex-col items-start gap-2">
              <a href={brand.socialLinks.x} target="_blank" rel="me noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/14" aria-label={t("footer.followXLabel")}>
                <XLogo /> {t("footer.followX")} <ExternalLink className="h-3.5 w-3.5 text-white/50" />
              </a>
              <a href={brand.socialLinks.telegram} target="_blank" rel="me noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/14" aria-label={t("footer.telegramLabel")}>
                <TelegramLogo /> {t("footer.telegram")} <ExternalLink className="h-3.5 w-3.5 text-white/50" />
              </a>
              <a href={`mailto:${brand.supportEmail}`} className="mt-1 inline-flex items-center gap-2 text-sm text-white/65 underline decoration-white/20 underline-offset-2 transition hover:text-white" aria-label={t("footer.emailLabel")}>
                <Mail className="h-4 w-4" /> {brand.supportEmail}
              </a>
            </div>
          </div>
          <nav aria-label={t("footer.nflResources")}>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-white/45">{t("footer.nflResources")}</p>
            {NFL_LINKS.map((link) => <Link key={link.href} href={link.href} className="block py-1.5 text-sm text-white/65 transition hover:text-white">{t(link.label)}</Link>)}
          </nav>
          <nav aria-label={t("footer.community")}>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-white/45">{t("footer.community")}</p>
            {COMMUNITY_LINKS.filter((link) => link.href !== "/plus" || plusSalesOpen()).map((link) => <Link key={link.href} href={link.href} className="block py-1.5 text-sm text-white/65 transition hover:text-white">{t(link.label)}</Link>)}
          </nav>
          <nav aria-label={t("footer.policies")}>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-white/45">{t("footer.policies")}</p>
            {LEGAL.map((link) => <Link key={link.href} href={link.href} className="block py-1.5 text-sm text-white/65 transition hover:text-white">{t(link.label)}</Link>)}
          </nav>
          <div className="sm:col-span-2 lg:col-span-1 lg:col-start-4">
            <LanguageSwitcher />
          </div>
        </div>

        <div className="mt-10 grid gap-4 border-t border-white/10 pt-6 text-xs leading-5 text-white/45 lg:grid-cols-2">
          <p>{t("footer.data").split("nflverse").flatMap((part, index) => index === 0 ? [part] : [<a key={index} href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noopener noreferrer" className="underline decoration-white/20 underline-offset-2 hover:text-white">nflverse</a>, part])}</p>
          <p className="lg:text-right">{t("footer.notAffiliated")}</p>
        </div>
        <p className="mt-6 text-center text-xs text-white/40">
          {t("footer.copyright", { year: new Date().getFullYear() })}{" "}
          <a href={`mailto:${brand.supportEmail}`} className="underline decoration-white/20 underline-offset-2 transition hover:text-white">{brand.supportEmail}</a>
        </p>
      </div>
    </footer>
  );
}
