import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { tradeJson } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return tradeJson({ error: "Sign in required" }, 401);
  const owned = { intent: { userId: session.user.id } };
  const pending = { ...owned, status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED", "INCIDENT"] } };
  const select = {
    id: true, status: true, submittedAt: true, reconciledAt: true,
    intent: { select: { id: true, provider: true, maxLoss: true, gameId: true, mapping: { select: { label: true } } } },
  };
  const [unresolved, recent, unresolvedCount] = await Promise.all([
    prisma.externalOrder.findMany({ where: pending, orderBy: { submittedAt: "asc" }, take: 100, select }),
    prisma.externalOrder.findMany({ where: owned, orderBy: { submittedAt: "desc" }, take: 30, select }),
    prisma.externalOrder.count({ where: pending }),
  ]);
  // Keep older unresolved orders visible even when they fall outside the latest 30 submissions.
  const orders = [...new Map([...unresolved, ...recent].map((order) => [order.id, order])).values()];
  return tradeJson({ orders, unresolvedCount });
}
