import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "@/components/link";
import { AlertSettings } from "@/components/alert-settings";
import { SectionTitle } from "@/components/ui";
import { alertLocale, effectiveAlertSettings, type AlertKind } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getTeams } from "@/lib/data";
import { telegramBot } from "@/lib/alerts";
import { loadPlusStatus } from "@/lib/plus/membership";
import { plusSalesOpen } from "@/lib/plus/availability";
import { requireSession } from "@/lib/session";
import { LOCALE_COOKIE } from "@/i18n/config";

export const metadata: Metadata = { title: "Telegram alerts", description: "NFL alerts for your teams on Telegram.", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AlertSettingsPage({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const { team: teamSlug } = await searchParams;
  const next = `/settings/alerts${teamSlug ? `?team=${encodeURIComponent(teamSlug)}` : ""}`;
  const session = await requireSession(`/auth/sign-in?next=${encodeURIComponent(next)}`);
  const [teams, profile, plus, jar] = await Promise.all([
    getTeams(),
    prisma.alertProfile.findUnique({ where: { userId: session.user.id }, include: { teams: { orderBy: { createdAt: "asc" }, select: { teamId: true } } } }),
    loadPlusStatus(session.user.id),
    cookies(),
  ]);
  const bot = telegramBot();
  const suggested = teamSlug ? teams.find((team) => team.slug === teamSlug) ?? null : null;
  const effective = effectiveAlertSettings({
    plus: plus.active,
    types: (profile?.types as AlertKind[] | undefined) ?? ["KICKOFF", "FINAL"],
    teamIds: profile?.teams.map((row) => row.teamId) ?? [],
    spoilerFree: profile?.spoilerFree ?? false,
  });
  // Nothing chosen yet and arriving from a team page: start with that team.
  const teamIds = effective.teamIds.length ? effective.teamIds : suggested ? [suggested.id] : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SectionTitle sub="Kickoff, scores, injuries and playoff news for your teams, straight to Telegram">
        <span className="text-brand-text">Telegram alerts</span>
      </SectionTitle>
      <p className="text-sm text-brand-muted">
        <Link href="/settings" className="underline">← Settings</Link>
      </p>
      {bot ? (
        <AlertSettings
          botUsername={bot.username}
          linked={Boolean(profile?.chatId)}
          telegramUsername={profile?.telegramUsername ?? null}
          paused={Boolean(profile?.pausedAt)}
          plus={plus.active}
          salesOpen={plusSalesOpen()}
          initial={{ teamIds, types: effective.types, spoilerFree: effective.spoilerFree, locale: alertLocale(profile?.locale ?? jar.get(LOCALE_COOKIE)?.value ?? "en") }}
          suggestedTeamId={suggested?.id ?? null}
          saveSuggested={Boolean(suggested && !effective.teamIds.length && profile?.chatId)}
          teams={teams.map((team) => ({ id: team.id, name: team.name, shortName: team.shortName, abbreviation: team.abbreviation, group: [team.conference, team.division?.replace(/^(AFC|NFC)\s*/, "")].filter(Boolean).join(" ") }))}
        />
      ) : (
        <p className="card text-sm text-brand-muted">Telegram alerts are not available right now. Please check back soon.</p>
      )}
    </div>
  );
}
