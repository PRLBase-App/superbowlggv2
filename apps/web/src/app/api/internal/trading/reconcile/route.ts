import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@sbgg/db";
import { reconcileOrder } from "@/lib/trading/reconcile";
import { tradeJson } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.TRADING_RECONCILIATION_SECRET;
  const timestamp = request.headers.get("x-trading-timestamp") || "";
  const signature = request.headers.get("x-trading-signature") || "";
  if (!secret || secret.length < 32 || !/^\d{13}$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 30_000 || !/^[a-f0-9]{64}$/.test(signature) || Number(request.headers.get("content-length") || 0) > 100) return tradeJson({ error: "Unauthorized" }, 401);
  const body = '{"limit":5}';
  const expected = createHmac("sha256", secret).update(`POST\n/api/internal/trading/reconcile\n${timestamp}\n${createHash("sha256").update(body).digest("hex")}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return tradeJson({ error: "Unauthorized" }, 401);
  if (await request.text() !== body) return tradeJson({ error: "Invalid reconciliation request" }, 400);
  const pending = await prisma.externalOrder.findMany({ where: { status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED"] } }, orderBy: [{ lastCheckedAt: { sort: "asc", nulls: "first" } }, { submittedAt: "asc" }], take: 5, select: { id: true } });
  let observed = 0, unavailable = 0;
  for (const order of pending) {
    try { await reconcileOrder(order.id); observed++; }
    catch { unavailable++; await prisma.externalOrder.updateMany({ where: { id: order.id, status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED"] } }, data: { lastCheckedAt: new Date() } }); }
  }
  const attention = await prisma.externalOrder.count({ where: { OR: [{ status: "INCIDENT" }, { status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED"] }, submittedAt: { lt: new Date(Date.now() - 15 * 60_000) } }] } });
  return tradeJson({ observed, unavailable, attention });
}
