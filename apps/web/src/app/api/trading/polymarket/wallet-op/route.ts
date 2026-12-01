import { z } from "zod";
import { prisma, type Prisma } from "@sbgg/db";
import { prepareErc20Transfer, prepareTradingApprovals } from "@polymarket/client/actions";
import type { TransactionHandle } from "@polymarket/client";
import { polyClient, polyEnvironment } from "@/lib/trading/polymarket";
import { accountState, parseAmountMicros, requireFundsAccess } from "@/lib/trading/funds";
import { createWithdrawalAddresses, PUSD_POLYGON, resolveDestination, supportedAssets, validRecipient, withdrawalQuote } from "@/lib/trading/bridge";
import { driveWorkflow, openWalletOp, restoreWalletOp, serializeSignatureRequest, signatureMatches, takeWalletOp, type WalletOpKind, type WalletOpSession, type Workflow } from "@/lib/trading/wallet-ops";
import { requireTradeEligibility, tradeJson, tradeError, tradingRequest, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

const base = { walletId: z.string().min(10).max(100), adult: z.literal(true) };
const startInput = z.discriminatedUnion("op", [
  z.object({ op: z.literal("approvals"), ...base }).strict(),
  z.object({
    op: z.literal("withdraw"), ...base,
    amountMicros: z.string().regex(/^[1-9]\d{0,12}$/), destinationId: z.string().min(3).max(40),
    recipient: z.string().trim().min(26).max(64), confirmed: z.literal(true),
  }).strict(),
]);
const continueInput = z.object({ opId: z.string().uuid(), signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/), adult: z.literal(true) }).strict();

function isHandle(value: unknown): value is TransactionHandle {
  return Boolean(value) && typeof value === "object" && typeof (value as TransactionHandle).wait === "function";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
}

async function expireReplaced(replaced: WalletOpSession[]) {
  if (!replaced.length) return;
  await prisma.fundsOperation.updateMany({ where: { id: { in: replaced.map((session) => session.operationId) }, status: "AWAITING_SIGNATURE" }, data: { status: "EXPIRED" } });
}

async function finish(kind: WalletOpKind, operationId: string, result: unknown, userId: string, walletId: string) {
  if (kind === "APPROVALS") {
    await prisma.fundsOperation.update({ where: { id: operationId }, data: { status: "CONFIRMED" } });
    const state = await accountState(await polyClient(userId, walletId)).catch(() => null);
    return { done: true, kind, status: "CONFIRMED", approved: state?.approved ?? null };
  }
  if (!isHandle(result)) {
    await prisma.fundsOperation.update({ where: { id: operationId }, data: { status: "UNKNOWN" } });
    return { done: true, kind, status: "UNKNOWN", message: "Withdrawal submitted without a transaction reference. Check your balance before trying again." };
  }
  await prisma.fundsOperation.update({ where: { id: operationId }, data: { status: "SUBMITTED", transactionHash: result.transactionHash, transactionId: result.transactionId } });
  try {
    const settled = await withTimeout(result.wait(), 25_000);
    await prisma.fundsOperation.update({ where: { id: operationId }, data: { status: "CONFIRMED", transactionHash: settled.transactionHash } });
    return { done: true, kind, status: "CONFIRMED", transactionHash: settled.transactionHash };
  } catch (error) {
    if (error instanceof Error && error.name === "TransactionFailedError") {
      await prisma.fundsOperation.update({ where: { id: operationId }, data: { status: "FAILED" } });
      return { done: true, kind, status: "FAILED", message: "The transfer failed on Polygon. Your pUSD was not sent." };
    }
    return { done: true, kind, status: "SUBMITTED", transactionHash: result.transactionHash };
  }
}

/** Start a gas-free Deposit Wallet operation: trading approvals or a bridge withdrawal. Returns the first signature request. */
export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.wallet-op", startInput);
    let owner: { id: string; address: string };
    let workflow: Workflow;
    let kind: WalletOpKind;
    let data: Omit<Prisma.FundsOperationUncheckedCreateInput, "userId" | "walletId" | "kind"> = {};
    let details: Record<string, unknown> = {};

    if (input.op === "approvals") {
      ({ wallet: owner } = await requireTradeEligibility(request, "POLYMARKET", input.walletId, userId, input.adult));
      const client = await polyClient(userId, input.walletId);
      if ((await accountState(client)).approved) return tradeJson({ done: true, kind: "APPROVALS", status: "CONFIRMED", approved: true });
      workflow = await prepareTradingApprovals(client) as unknown as Workflow;
      kind = "APPROVALS";
    } else {
      // Withdrawing one's own funds is not region-gated (see requireFundsAccess).
      owner = await requireFundsAccess(userId, input.walletId);
      const client = await polyClient(userId, input.walletId);
      // The SDK types keep the environment opaque; its runtime config carries the contract set.
      const collateral = (polyEnvironment() as unknown as { contracts?: { collateralToken?: string } }).contracts?.collateralToken ?? "";
      if (collateral.toLowerCase() !== PUSD_POLYGON.toLowerCase()) throw new TradingError("Unexpected collateral token; withdrawals are paused", 503);
      const amount = parseAmountMicros(input.amountMicros);
      const { destination, minimumMicros } = resolveDestination(input.destinationId, await supportedAssets());
      const recipient = input.recipient.trim();
      if (!validRecipient(destination.family, recipient)) throw new TradingError(`Enter a valid ${destination.label} address`, 400);
      if (amount < minimumMicros) throw new TradingError(`The minimum for ${destination.label} is $${(Number(minimumMicros) / 1e6).toFixed(2)}`, 400);
      if (amount > BigInt((await accountState(client)).balanceMicros)) throw new TradingError("Amount exceeds your available pUSD balance", 409);
      // Polymarket: generate withdrawal addresses only at the moment of withdrawal; each is bound to one destination.
      const [quote, addresses] = await Promise.all([
        withdrawalQuote({ amountMicros: amount, destination, recipient }),
        createWithdrawalAddresses({ depositWallet: client.account.wallet, toChainId: destination.chainId, toTokenAddress: destination.token, recipient }),
      ]);
      if (!addresses.evm) throw new TradingError("The bridge did not return a withdrawal address; nothing was sent", 503);
      workflow = await prepareErc20Transfer(client, { amount, recipientAddress: addresses.evm, tokenAddress: collateral }) as unknown as Workflow;
      kind = "WITHDRAW";
      data = { amountMicros: amount.toString(), bridgeAddress: addresses.evm, destination: { id: destination.id, label: destination.label, chainId: destination.chainId, token: destination.token, recipient } };
      details = { quote, destination: destination.label, recipient, amountMicros: amount.toString() };
    }

    const operation = await prisma.fundsOperation.create({ data: { userId, walletId: owner.id, kind, ...data } });
    let outcome;
    try { outcome = await driveWorkflow(workflow, owner.address); }
    catch (error) { await prisma.fundsOperation.update({ where: { id: operation.id }, data: { status: "FAILED" } }); throw error; }
    if (outcome.status === "done") return tradeJson(await finish(kind, operation.id, outcome.result, userId, owner.id));
    const { session, replaced } = openWalletOp({ userId, walletId: owner.id, owner: owner.address, kind, operationId: operation.id, workflow, pending: outcome.request });
    await expireReplaced(replaced);
    return tradeJson({ opId: session.id, kind, request: serializeSignatureRequest(outcome.request), expiresAt: new Date(session.expiresAt).toISOString(), ...details });
  } catch (error) { return tradeError(error); }
}

/** Continue with the user's wallet signature for the pending step. */
export async function PATCH(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.wallet-op", continueInput);
    const session = takeWalletOp(input.opId, userId);
    if (!session) throw new TradingError("This signing step expired. Start again; nothing was sent.", 409);
    if (!signatureMatches(session.pending, input.signature, session.owner)) {
      restoreWalletOp(session);
      throw new TradingError("The signature does not match your linked wallet", 400);
    }
    let outcome;
    try { outcome = await driveWorkflow(session.workflow, session.owner, input.signature); }
    catch (error) {
      // A valid signature may have reached the relayer even if its response was lost: never report "not sent" for a withdrawal.
      await prisma.fundsOperation.update({ where: { id: session.operationId }, data: { status: session.kind === "WITHDRAW" ? "UNKNOWN" : "FAILED" } });
      if (session.kind === "WITHDRAW") return tradeJson({ done: true, kind: session.kind, status: "UNKNOWN", message: "The withdrawal outcome is unknown. Check your balance and history before trying again." }, 202);
      throw error;
    }
    if (outcome.status === "signature") {
      const { session: next } = openWalletOp({ userId, walletId: session.walletId, owner: session.owner, kind: session.kind, operationId: session.operationId, workflow: session.workflow, pending: outcome.request });
      return tradeJson({ opId: next.id, kind: session.kind, request: serializeSignatureRequest(outcome.request), expiresAt: new Date(next.expiresAt).toISOString() });
    }
    return tradeJson(await finish(session.kind, session.operationId, outcome.result, userId, session.walletId));
  } catch (error) { return tradeError(error); }
}
