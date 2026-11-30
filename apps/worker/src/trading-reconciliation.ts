import { createHash, createHmac } from "node:crypto";
import { prisma } from "@sbgg/db";

/** Worker requests read-only reconciliation; it never has user signing authority. */
export async function reconcileTradingOrders() {
  const secret = process.env.TRADING_RECONCILIATION_SECRET;
  const appUrl = process.env.APP_URL;
  if (!secret || secret.length < 32 || !appUrl || new URL(appUrl).protocol !== "https:") return;
  const body = '{"limit":5}', timestamp = String(Date.now());
  const path = "/api/internal/trading/reconcile";
  const signature = createHmac("sha256", secret).update(`POST\n${path}\n${timestamp}\n${createHash("sha256").update(body).digest("hex")}`).digest("hex");
  const response = await fetch(new URL(path, appUrl), { method: "POST", headers: { "Content-Type": "application/json", "x-trading-timestamp": timestamp, "x-trading-signature": signature }, body, redirect: "error", signal: AbortSignal.timeout(55_000) });
  if (!response.ok) throw new Error(`Trading reconciliation unavailable (${response.status})`);
  const status = await response.json() as { observed?: unknown; unavailable?: unknown; attention?: unknown };
  if (![status.observed, status.unavailable, status.attention].every((value) => Number.isSafeInteger(value) && Number(value) >= 0)) throw new Error("Invalid reconciliation response");
  console.info("[trading] reconciliation", status);
  if (Number(status.attention) === 0) return;
  console.warn("[trading] orders need operator review", { count: status.attention });
  const bot = process.env.TRADING_ALERT_BOT_TOKEN, chat = process.env.TRADING_ALERT_CHAT_ID;
  if (!bot || !chat) return;
  const last = await prisma.appSetting.findUnique({ where: { key: "trading.last_alert_at" } });
  if (last && Date.now() - Date.parse(last.value) < 60 * 60_000) return;
  const alert = await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: `Superbowl.gg: ${status.attention} trading order(s) require reconciliation review. New orders on affected wallets remain blocked.` }), signal: AbortSignal.timeout(7_000) });
  if (!alert.ok) throw new Error("Trading operator alert failed");
  const now = new Date().toISOString();
  await prisma.appSetting.upsert({ where: { key: "trading.last_alert_at" }, create: { key: "trading.last_alert_at", value: now, group: "trading" }, update: { value: now } });
}
