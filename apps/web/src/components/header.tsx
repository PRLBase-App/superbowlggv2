"use client";

import Image from "next/image";
import Link from "@/components/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import { Bell, CalendarDays, Coins, Home, ListOrdered, Menu, Search, UserRound, WandSparkles, X } from "lucide-react";
import type { SessionUserView } from "@/lib/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { SpoilerToggle } from "@/components/spoiler-guard";
import { LiveTicker } from "@/components/live-ticker";
import { useI18n } from "@/i18n/client";
import { splitLocalePath } from "@/i18n/config";
import type { MessageKey } from "@/i18n/messages";

const NAV: { href: string; label: MessageKey; highlight?: boolean }[] = [
  { href: "/nfl/scores", label: "ui.nav.scores" },
  { href: "/nfl/schedule", label: "ui.nav.schedule" },
  { href: "/nfl/tv-schedule", label: "ui.nav.tvSchedule" },
  { href: "/nfl/standings", label: "ui.nav.standings" },
  { href: "/nfl/playoffs", label: "ui.nav.playoffs" },
  { href: "/nfl/teams", label: "ui.nav.teams" },
  { href: "/predict", label: "ui.nav.pickem", highlight: true },
  { href: "/nfl/odds", label: "ui.nav.odds" },
  { href: "/super-bowl", label: "ui.nav.superBowl" },
];

const MOBILE_NAV: { href: string; label: MessageKey; icon: ComponentType<{ className?: string }>; highlight?: boolean }[] = [
  { href: "/", label: "ui.nav.home", icon: Home },
  { href: "/nfl/scores", label: "ui.nav.scores", icon: CalendarDays },
  { href: "/predict", label: "ui.nav.pickem", icon: WandSparkles, highlight: true },
  { href: "/nfl/standings", label: "ui.nav.standings", icon: ListOrdered },
  { href: "/wallet", label: "ui.nav.profile", icon: UserRound },
];

export function SiteHeader({ user, plus = false, plusOpen = false }: { user: SessionUserView | null; plus?: boolean; plusOpen?: boolean }) {
  const pathname = splitLocalePath(usePathname() ?? "/").path;
  const router = useRouter();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setActionError(null);
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST" });
      if (!response.ok) throw new Error("Sign out failed");
      router.push("/");
      router.refresh();
    } catch {
      setActionError(t("ui.header.signOutError"));
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 shadow-[0_4px_20px_rgba(19,21,32,0.14)]">
      <LiveTicker />
      <div className="border-b border-white/10 bg-brand-nav text-white">
        <div className="relative mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-2 px-3 sm:px-5">
          <Link href="/" className="group flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label={t("ui.header.home")}>
            <span className="logo-tile flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl p-0.5 shadow-[0_0_20px_rgba(62,125,213,0.34)] transition-transform duration-200 group-hover:scale-[1.04] sm:h-11 sm:w-11">
              <Image src="/logo.svg" alt="" width={44} height={44} priority className="h-full w-full object-contain" />
            </span>
            <span className="text-[17px] font-black leading-none tracking-[-0.055em] text-white sm:text-[21px]">
              superbowl<span className="text-[#4f7dff]">.gg</span>
            </span>
          </Link>

          <nav className="hidden min-w-0 items-center gap-0 whitespace-nowrap min-[1280px]:flex" aria-label={t("ui.header.primaryNav")}>
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className={`rounded-lg px-2 py-2 text-xs font-medium transition min-[1450px]:px-3 min-[1450px]:text-sm ${item.highlight ? (isActive(item.href) ? "bg-brand-primary text-brand-on-primary" : "bg-brand-primary/90 text-brand-on-primary hover:bg-brand-primary") : isActive(item.href) ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/7 hover:text-white"}`}>
                {t(item.label)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button type="button" className="hidden h-11 w-11 items-center justify-center rounded-lg text-white/75 transition hover:bg-white/10 md:flex min-[1280px]:hidden" onClick={() => setCompactOpen((open) => !open)} aria-expanded={compactOpen} aria-controls="compact-primary-navigation" aria-label={t("ui.header.toggleNav")}>{compactOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
            {plus || !plusOpen ? null : <Link href="/plus" className="hidden min-h-9 items-center rounded-lg border border-[#ffd36a]/50 px-2.5 text-xs font-black tracking-wide text-[#ffd36a] transition hover:bg-[#ffd36a]/10 sm:inline-flex">{t("ui.header.plus")}</Link>}
            <ThemeToggle authenticated={Boolean(user)} />
            {user && plus ? <SpoilerToggle initial={user.spoilerFree} /> : null}
            <Link href="/search" className="flex h-11 w-11 items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white" aria-label={t("ui.header.search")}><Search className="h-5 w-5" /></Link>
            {user ? (
              <>
                <Link href="/wallet" className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-sm font-semibold text-[#ffd36a] transition hover:bg-white/12 sm:flex">
                  <Coins className="h-4 w-4" />{user.coins.toLocaleString()}
                </Link>
                <Link href="/notifications" className="hidden h-11 w-11 items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white sm:flex" aria-label={t("ui.header.notifications")}><Bell className="h-5 w-5" /></Link>
                <div className="relative">
                  <button onClick={() => setMenuOpen((open) => !open)} className="flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-white/8 px-2.5 text-sm font-medium text-white transition hover:bg-white/12" aria-expanded={menuOpen} aria-label={t("ui.header.accountMenu")}>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-primary text-xs font-bold text-brand-on-primary">{(user.name ?? user.email)[0]?.toUpperCase()}</span>
                    <span className="hidden max-w-20 truncate lg:block min-[1450px]:max-w-28">{user.name ?? user.username ?? user.email}</span>
                    {plus ? <span className="rounded bg-[#ffd36a] px-1 py-0.5 text-[10px] font-black leading-none text-[#131520]" title={t("ui.header.plusMember")}>PLUS</span> : null}
                  </button>
                  {menuOpen ? (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-brand-border bg-brand-surface p-1.5 text-brand-text shadow-2xl">
                      <Link href="/predict" className="block min-h-11 rounded-xl px-3 py-3 text-sm font-bold text-brand-primary hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.makePick")}</Link>
                      <Link href={`/users/${user.username ?? "me"}`} className="block rounded-xl px-3 py-2 text-sm hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.profile")}</Link>
                      <Link href="/funds" className="block rounded-xl px-3 py-2 text-sm font-semibold hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.funds")}</Link>
                      <Link href="/wallet" className="block rounded-xl px-3 py-2 text-sm hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.coins")}</Link>
                      <Link href="/achievements" className="block rounded-xl px-3 py-2 text-sm hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.achievements")}</Link>
                      {plus || plusOpen ? <Link href={plus ? "/settings#membership" : "/plus"} className="block rounded-xl px-3 py-2 text-sm font-semibold hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{plus ? t("ui.header.membership") : t("ui.header.plus")}</Link> : null}
                      <Link href="/settings" className="block rounded-xl px-3 py-2 text-sm hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.settings")}</Link>
                      {user.isAdmin ? <Link href="/admin" className="block rounded-xl px-3 py-2 text-sm text-brand-secondary hover:bg-brand-surface2" onClick={() => setMenuOpen(false)}>{t("ui.header.admin")}</Link> : null}
                      <button onClick={() => void signOut()} disabled={signingOut} className="mt-1 block min-h-11 w-full rounded-xl px-3 py-2 text-left text-sm text-brand-danger hover:bg-brand-danger/10 disabled:opacity-60">{signingOut ? t("ui.header.signingOut") : t("ui.header.signOut")}</button>
                      {actionError ? <p className="px-3 py-2 text-xs text-brand-danger" role="alert">{actionError}</p> : null}
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <Link href="/auth/sign-in" className="hidden min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white sm:inline-flex">{t("ui.header.signIn")}</Link>
                <Link href="/auth/sign-up" className="inline-flex min-h-11 items-center rounded-xl bg-brand-primary px-3 py-2 text-sm font-bold text-brand-on-primary shadow-lg transition hover:brightness-95 sm:px-4">{t("ui.header.joinFree")}</Link>
              </>
            )}
          </div>
          {compactOpen ? (
            <nav id="compact-primary-navigation" className="absolute inset-x-3 top-[calc(100%+1px)] hidden grid-cols-2 gap-1 rounded-b-2xl border border-brand-border bg-brand-surface p-3 text-brand-text shadow-2xl md:grid min-[1280px]:hidden" aria-label={t("ui.header.compactNav")}>
              {NAV.map((item) => <Link key={item.href} href={item.href} onClick={() => setCompactOpen(false)} className={`min-h-11 rounded-xl px-3 py-3 text-sm font-medium ${isActive(item.href) ? "bg-brand-primary/10 text-brand-primary" : "hover:bg-brand-surface2"}`}>{t(item.label)}</Link>)}
            </nav>
          ) : null}
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-brand-border bg-brand-surface/95 shadow-[0_-8px_25px_rgba(19,21,32,0.10)] backdrop-blur md:hidden" aria-label={t("ui.header.mobileNav")}>
        <div className="mx-auto grid max-w-md grid-cols-5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={`flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold ${isActive(item.href) ? "text-brand-primary" : "text-brand-muted"} ${item.highlight ? "-mt-4" : ""}`}>
                {item.highlight ? <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary text-brand-on-primary shadow-[0_8px_20px_rgba(62,125,213,0.35)]"><Icon className="h-5 w-5" /></span> : <Icon className="h-5 w-5" />}
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
