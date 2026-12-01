import { z } from "zod";
import { prisma } from "@sbgg/db";
import { AssetType } from "@polymarket/client";
import { fetchBalanceAllowance } from "@polymarket/client/actions";
import { bridgeStatus } from "./bridge";
import { TradingError } from "./errors";
import type { polyClient } from "./polymarket";

type PolyClient = Awaited<ReturnType<typeof polyClient>>;

export const walletInput = z.object({ walletId: z.string().min(10).max(100), adult: z.literal(true) }).strict();

/**
 * Access to a user's OWN funds (balance, withdrawal). Deliberately does not apply the trading
 * jurisdiction gate: a user who travels or whose region changes must still be able to withdraw.
 */
export async function requireFundsAccess(userId: string, walletId: string) {
  const [flag, wallet] = await Promise.all([
    prisma.featureFlag.findUnique({ where: { key: "wallet.connect" }, select: { enabled: true } }),
    prisma.connectedWallet.findFirst({ where: { id: walletId, userId, chain: "EVM", verifiedAt: { not: null }, revokedAt: null } }),
  ]);
  if (!flag?.enabled) throw new TradingError("Wallet features are not enabled", 503);
  if (!wallet) throw new TradingError("Verified linked wallet required", 403);
  return wallet;
}

export async function accountState(client: PolyClient) {
  const [closedOnly, approvals, balances] = await Promise.all([
    client.fetchClosedOnlyMode(), client.fetchTradingApprovalsState(), fetchBalanceAllowance(client, { assetType: AssetType.COLLATERAL }),
  ]);
  return { depositWallet: client.account.wallet, balanceMicros: String(balances.balance), approved: approvals.isFullyApproved, closedOnly: Boolean(closedOnly) };
}

const TERMINAL = new Set(["COMPLETED", "FAILED"]);

/** Recent funds operations; refreshes bridge status for withdrawals that are still moving. */
export async function recentOperations(userId: string) {
  const rows = await prisma.fundsOperation.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 });
  const moving = rows.filter((row) => row.kind === "WITHDRAW" && row.bridgeAddress && ["SUBMITTED", "CONFIRMED", "UNKNOWN"].includes(row.status) && !TERMINAL.has(row.bridgeStatus ?? "") && Date.now() - row.createdAt.getTime() < 3 * 86_400_000).slice(0, 3);
  await Promise.all(moving.map(async (row) => {
    try {
      const latest = (await bridgeStatus(row.bridgeAddress!, 3))[0];
      if (latest && latest.status !== row.bridgeStatus) {
        await prisma.fundsOperation.update({ where: { id: row.id }, data: { bridgeStatus: latest.status } });
        row.bridgeStatus = latest.status;
      }
    } catch { /* Status is informational; keep the stored value. */ }
  }));
  return rows.map((row) => ({
    id: row.id, kind: row.kind, status: row.status, bridgeStatus: row.bridgeStatus, amountMicros: row.amountMicros,
    destination: (row.destination as { label?: string; recipient?: string } | null) ?? null, transactionHash: row.transactionHash, createdAt: row.createdAt.toISOString(),
  }));
}

export function parseAmountMicros(value: string): bigint {
  if (!/^[1-9]\d{0,12}$/.test(value)) throw new TradingError("Enter a valid amount", 400);
  return BigInt(value);
}
