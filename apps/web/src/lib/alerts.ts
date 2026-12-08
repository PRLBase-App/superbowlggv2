import { createHash, randomBytes } from "node:crypto";
import {
  alertLocale,
  botTexts,
  describeAlertTypes,
  effectiveAlertSettings,
  env,
  escapeTelegramHtml,
  telegramCall,
  telegramMessage,
  type AlertKind,
  type AlertLocale,
} from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { loadPlusStatus } from "@/lib/plus/membership";

/** One-time /start links stay valid this long. */
const LINK_TTL_MS = 30 * 60_000;

export function telegramBot(): { token: string; username: string } | null {
  const e = env();
  return e.TELEGRAM_BOT_TOKEN && e.TELEGRAM_BOT_USERNAME ? { token: e.TELEGRAM_BOT_TOKEN, username: e.TELEGRAM_BOT_USERNAME } : null;
}

export function hashLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function settingsUrl(): string {
  return `${new URL(env().APP_URL).origin}/settings/alerts`;
}

/** Creates a fresh one-time deep link (t.me/<bot>?start=<token>) for this account. */
export async function createTelegramLink(input: { userId: string; locale: AlertLocale; suggestedTeamId?: string | null; now?: Date }): Promise<string | null> {
  const bot = telegramBot();
  if (!bot) return null;
  const now = input.now ?? new Date();
  const token = randomBytes(24).toString("base64url");
  const data = { linkTokenHash: hashLinkToken(token), linkTokenExpiresAt: new Date(now.getTime() + LINK_TTL_MS) };
  const profile = await prisma.alertProfile.upsert({
    where: { userId: input.userId },
    create: { userId: input.userId, locale: input.locale, ...data },
    update: data,
    select: { teams: { select: { teamId: true }, take: 1 } },
  });
  // Coming from a team page: start with that team when nothing is chosen yet.
  if (input.suggestedTeamId && !profile.teams.length) {
    const team = await prisma.team.findFirst({ where: { id: input.suggestedTeamId, league: { slug: "NFL" } }, select: { id: true } });
    if (team) await prisma.alertTeam.create({ data: { userId: input.userId, teamId: team.id } });
  }
  return `https://t.me/${bot.username}?start=${token}`;
}

// ─── Bot webhook ───

export interface TelegramUpdate {
  update_id?: number;
  message?: { chat?: { id?: number | string; type?: string }; from?: { username?: string; language_code?: string }; text?: string };
  my_chat_member?: { chat?: { id?: number | string; type?: string }; new_chat_member?: { status?: string } };
}

/** Handles one bot update: account linking via /start <token>, /stop, /status, /help and blocks. */
export async function handleTelegramUpdate(update: TelegramUpdate, now = new Date()): Promise<void> {
  const bot = telegramBot();
  if (!bot) return;

  const member = update.my_chat_member;
  if (member?.chat?.type === "private" && member.chat.id !== undefined && member.new_chat_member?.status === "kicked") {
    await prisma.alertProfile.updateMany({ where: { chatId: String(member.chat.id) }, data: { pausedAt: now } });
    return;
  }

  const message = update.message;
  if (!message?.chat || message.chat.type !== "private" || message.chat.id === undefined || typeof message.text !== "string") return;
  const chatId = String(message.chat.id);
  const [command, ...rest] = message.text.trim().split(/\s+/);
  const name = (command ?? "").toLowerCase().replace(/@.*$/, "");
  const argument = rest[0] ?? "";
  const profile = await prisma.alertProfile.findUnique({ where: { chatId }, select: { userId: true, locale: true, types: true, spoilerFree: true, pausedAt: true, teams: { select: { teamId: true, team: { select: { shortName: true } } }, orderBy: { createdAt: "asc" } } } });
  let locale = profile ? alertLocale(profile.locale) : alertLocale(message.from?.language_code);
  let texts = botTexts(locale);
  const settingsButton = () => ({ url: settingsUrl(), label: texts.settings });
  const reply = (text: string, link?: { url: string; label: string }) => telegramCall(bot.token, "sendMessage", telegramMessage(chatId, text, link));

  if (name === "/start" && /^[A-Za-z0-9_-]{16,64}$/.test(argument)) {
    const pending = await prisma.alertProfile.findUnique({ where: { linkTokenHash: hashLinkToken(argument) }, select: { userId: true, locale: true, linkTokenExpiresAt: true } });
    if (!pending || !pending.linkTokenExpiresAt || pending.linkTokenExpiresAt <= now) {
      await reply(texts.expired, settingsButton());
      return;
    }
    // A chat belongs to one account; linking it again moves it.
    const [, linked] = await prisma.$transaction([
      prisma.alertProfile.updateMany({ where: { chatId, userId: { not: pending.userId } }, data: { chatId: null, telegramUsername: null, linkedAt: null } }),
      prisma.alertProfile.update({
        where: { userId: pending.userId },
        data: { chatId, telegramUsername: message.from?.username ?? null, linkedAt: now, pausedAt: null, linkTokenHash: null, linkTokenExpiresAt: null },
        select: { locale: true, teams: { select: { team: { select: { shortName: true } } }, orderBy: { createdAt: "asc" } } },
      }),
    ]);
    locale = alertLocale(linked.locale);
    texts = botTexts(locale);
    const teams = linked.teams.map((row) => escapeTelegramHtml(row.team.shortName)).join(", ");
    await reply(teams ? texts.linked.replace("{teams}", teams) : texts.linkedNoTeams, settingsButton());
    return;
  }

  if (!profile) {
    await reply(name === "/start" ? texts.welcome : texts.notLinked, settingsButton());
    return;
  }
  if (name === "/start") {
    await prisma.alertProfile.update({ where: { userId: profile.userId }, data: { pausedAt: null } });
    await reply(texts.resumed);
    return;
  }
  if (name === "/stop") {
    await prisma.alertProfile.update({ where: { userId: profile.userId }, data: { pausedAt: now } });
    await reply(texts.stopped);
    return;
  }
  if (name === "/status") {
    if (profile.pausedAt) {
      await reply(texts.statusPaused, settingsButton());
      return;
    }
    const plus = (await loadPlusStatus(profile.userId)).active;
    const effective = effectiveAlertSettings({ plus, types: profile.types as AlertKind[], teamIds: profile.teams.map((row) => row.teamId), spoilerFree: profile.spoilerFree });
    const teams = profile.teams.filter((row) => effective.teamIds.includes(row.teamId)).map((row) => escapeTelegramHtml(row.team.shortName)).join(", ") || "—";
    await reply(texts.status.replace("{teams}", teams).replace("{types}", describeAlertTypes(effective.types, locale) || "—"), settingsButton());
    return;
  }
  await reply(texts.help, settingsButton());
}
