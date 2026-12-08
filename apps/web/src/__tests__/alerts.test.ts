import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  upsert: vi.fn(),
  transaction: vi.fn(),
  membershipFindMany: vi.fn(),
  telegramCall: vi.fn(),
  env: { APP_URL: "https://superbowl.gg", TELEGRAM_BOT_TOKEN: "123:unit", TELEGRAM_BOT_USERNAME: "sbggbot" } as Record<string, string | undefined>,
}));

vi.mock("@sbgg/db", () => ({
  prisma: {
    alertProfile: { findUnique: mocks.findUnique, update: mocks.update, updateMany: mocks.updateMany, upsert: mocks.upsert },
    alertTeam: { create: vi.fn() },
    team: { findFirst: vi.fn() },
    membership: { findMany: mocks.membershipFindMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => mocks.env, telegramCall: mocks.telegramCall }));
vi.mock("@/lib/session", () => ({ getSession: vi.fn() }));

import { telegramWebhookSecret } from "@sbgg/core";
import { createTelegramLink, handleTelegramUpdate, hashLinkToken } from "@/lib/alerts";
import { POST as webhook } from "@/app/api/telegram/webhook/route";

const NOW = new Date("2026-12-08T12:00:00Z");
const message = (text: string, chatId = 555) => ({ update_id: 1, message: { chat: { id: chatId, type: "private" }, from: { username: "fan", language_code: "de" }, text } });
const sentText = () => (mocks.telegramCall.mock.calls.at(-1)?.[2] as { text: string }).text;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.telegramCall.mockResolvedValue({ ok: true });
  mocks.membershipFindMany.mockResolvedValue([]);
});

describe("Telegram account linking", () => {
  it("creates a one-time deep link and stores only its hash", async () => {
    mocks.upsert.mockResolvedValue({ teams: [{ teamId: "dal" }] });
    const url = await createTelegramLink({ userId: "u1", locale: "es", now: NOW });
    const token = url!.split("start=")[1]!;
    expect(url).toMatch(/^https:\/\/t\.me\/sbggbot\?start=[A-Za-z0-9_-]{32}$/);
    const args = mocks.upsert.mock.calls[0]![0];
    expect(args.create).toMatchObject({ userId: "u1", locale: "es", linkTokenHash: hashLinkToken(token) });
    expect(JSON.stringify(args)).not.toContain(token);
    expect(args.update.linkTokenExpiresAt.getTime()).toBe(NOW.getTime() + 30 * 60_000);
  });

  it("links the chat on /start <token> and moves it away from another account", async () => {
    mocks.findUnique
      .mockResolvedValueOnce(null) // no profile for this chat yet
      .mockResolvedValueOnce({ userId: "u1", locale: "en", linkTokenExpiresAt: new Date(NOW.getTime() + 60_000) });
    mocks.transaction.mockImplementation(async (operations: unknown[]) => Promise.all(operations));
    mocks.updateMany.mockResolvedValue({ count: 0 });
    mocks.update.mockResolvedValue({ locale: "en", teams: [{ team: { shortName: "Cowboys" } }] });
    await handleTelegramUpdate(message("/start abcdefghijklmnopqrstuvwx"), NOW);
    expect(mocks.findUnique.mock.calls[1]![0]).toEqual({ where: { linkTokenHash: hashLinkToken("abcdefghijklmnopqrstuvwx") }, select: expect.any(Object) });
    expect(mocks.updateMany).toHaveBeenCalledWith({ where: { chatId: "555", userId: { not: "u1" } }, data: { chatId: null, telegramUsername: null, linkedAt: null } });
    expect(mocks.update.mock.calls[0]![0].data).toMatchObject({ chatId: "555", telegramUsername: "fan", pausedAt: null, linkTokenHash: null });
    expect(sentText()).toBe("✅ Connected to your superbowl.gg account. Alerts for: Cowboys.");
  });

  it("rejects expired links in the chat's language", async () => {
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: "u1", locale: "en", linkTokenExpiresAt: new Date(NOW.getTime() - 1) });
    await handleTelegramUpdate(message("/start abcdefghijklmnopqrstuvwx"), NOW);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(sentText()).toContain("abgelaufen");
  });

  it("pauses on /stop and when the bot is blocked", async () => {
    mocks.findUnique.mockResolvedValueOnce({ userId: "u1", locale: "en", types: ["KICKOFF"], spoilerFree: false, pausedAt: null, teams: [] });
    await handleTelegramUpdate(message("/stop"), NOW);
    expect(mocks.update).toHaveBeenCalledWith({ where: { userId: "u1" }, data: { pausedAt: NOW } });
    await handleTelegramUpdate({ my_chat_member: { chat: { id: 555, type: "private" }, new_chat_member: { status: "kicked" } } }, NOW);
    expect(mocks.updateMany).toHaveBeenCalledWith({ where: { chatId: "555" }, data: { pausedAt: NOW } });
  });

  it("shows a free account only what it receives on /status", async () => {
    mocks.findUnique.mockResolvedValueOnce({ userId: "u1", locale: "en", types: ["KICKOFF", "SCORE", "FINAL"], spoilerFree: false, pausedAt: null, teams: [{ teamId: "dal", team: { shortName: "Cowboys" } }, { teamId: "sea", team: { shortName: "Seahawks" } }] });
    await handleTelegramUpdate(message("/status"), NOW);
    expect(sentText()).toBe("🔔 Alerts on for: Cowboys\nTypes: kickoff, final score");
  });

  it("ignores group chats", async () => {
    await handleTelegramUpdate({ message: { chat: { id: -100, type: "group" }, text: "/start" } }, NOW);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.telegramCall).not.toHaveBeenCalled();
  });
});

describe("Telegram webhook route", () => {
  const post = (secret: string | null, body: unknown = message("/help")) =>
    webhook(new Request("https://superbowl.gg/api/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", ...(secret ? { "x-telegram-bot-api-secret-token": secret } : {}) }, body: JSON.stringify(body) }));

  it("only accepts Telegram's secret header", async () => {
    expect((await post(null)).status).toBe(403);
    expect((await post("0".repeat(64))).status).toBe(403);
    mocks.findUnique.mockResolvedValue(null);
    const response = await post(await telegramWebhookSecret("123:unit"));
    expect(response.status).toBe(200);
    expect(mocks.telegramCall).toHaveBeenCalledTimes(1);
  });

  it("acknowledges updates that fail so Telegram does not resend them", async () => {
    mocks.findUnique.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post(await telegramWebhookSecret("123:unit"))).status).toBe(200);
  });
});
