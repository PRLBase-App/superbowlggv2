import { z } from "zod";
import { reconcileOrder } from "@/lib/trading/reconcile";
import { tradingRequest, tradeJson, tradeError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await tradingRequest(request, "orders.reconcile", z.object({}).strict());
    return tradeJson(await reconcileOrder((await context.params).id, userId));
  } catch (error) { return tradeError(error); }
}
