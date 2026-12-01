import { randomUUID } from "node:crypto";
import { getBytes, verifyMessage } from "ethers";
import type { TypedDataPayload } from "@polymarket/client";
import { verifiesTypedSignature } from "./polymarket-order";
import { TradingError } from "./errors";

/**
 * Drives Polymarket SDK wallet workflows (trading approvals, pUSD transfers) for a Deposit Wallet.
 * The SDK yields signing requests; the server answers address requests itself and hands every
 * signature request to the user's browser wallet. The server never holds or derives a key.
 */
type WorkflowRequest = { kind: string; payload?: unknown };
export type Workflow = AsyncGenerator<WorkflowRequest, unknown, never>;

export type SignatureRequest =
  | { kind: "signGaslessTypedData"; payload: TypedDataPayload }
  | { kind: "signGaslessMessage"; payload: string };

export type DriveResult = { status: "signature"; request: SignatureRequest } | { status: "done"; result: unknown };

export class OnChainTransactionRequired extends TradingError {
  constructor() { super("This wallet needs an on-chain transaction; superbowl.gg only supports gas-free Deposit Wallet operations", 409); }
}

export async function driveWorkflow(workflow: Workflow, owner: string, input?: string): Promise<DriveResult> {
  // AsyncGenerator.next accepts the value the SDK expects (address, signature) for its pending request.
  const next = (value?: string) => (value === undefined ? workflow.next() : (workflow.next as (value: string) => ReturnType<Workflow["next"]>)(value));
  let step = await next(input);
  for (let guard = 0; !step.done; guard += 1) {
    if (guard > 20) throw new TradingError("Wallet workflow did not converge", 502);
    const request = step.value;
    if (request.kind === "requestAddress") { step = await next(owner); continue; }
    if (request.kind === "signGaslessTypedData" && request.payload && typeof request.payload === "object") return { status: "signature", request: { kind: "signGaslessTypedData", payload: request.payload as TypedDataPayload } };
    if (request.kind === "signGaslessMessage" && typeof request.payload === "string" && /^0x[0-9a-fA-F]*$/.test(request.payload)) return { status: "signature", request: { kind: "signGaslessMessage", payload: request.payload } };
    await workflow.return(undefined as never).catch(() => undefined);
    throw new OnChainTransactionRequired();
  }
  return { status: "done", result: step.value };
}

export function signatureMatches(request: SignatureRequest, signature: string, owner: string): boolean {
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return false;
  if (request.kind === "signGaslessTypedData") return verifiesTypedSignature(request.payload, signature, owner);
  try { return verifyMessage(getBytes(request.payload), signature).toLowerCase() === owner.toLowerCase(); }
  catch { return false; }
}

/** JSON-safe copy for the browser wallet (EIP-712 integers become decimal strings, which wallets accept). */
export function serializeSignatureRequest(request: SignatureRequest): SignatureRequest {
  return JSON.parse(JSON.stringify(request, (_, value) => (typeof value === "bigint" ? value.toString() : value))) as SignatureRequest;
}

export type WalletOpKind = "APPROVALS" | "WITHDRAW";
export interface WalletOpSession { id: string; userId: string; walletId: string; owner: string; kind: WalletOpKind; operationId: string; workflow: Workflow; pending: SignatureRequest; expiresAt: number }

const TTL_MS = 5 * 60_000;
// One process serves the site; globalThis keeps a single store across route bundles and dev reloads.
const store: Map<string, WalletOpSession> = ((globalThis as { __sbggWalletOps?: Map<string, WalletOpSession> }).__sbggWalletOps ??= new Map());

function sweep(now = Date.now()): WalletOpSession[] {
  const expired: WalletOpSession[] = [];
  for (const [id, session] of store) if (session.expiresAt <= now) { store.delete(id); expired.push(session); }
  for (const session of expired) void session.workflow.return(undefined as never).catch(() => undefined);
  return expired;
}

/** Stores a pending signature step. A user has at most one open wallet operation; older ones are discarded. */
export function openWalletOp(input: Omit<WalletOpSession, "id" | "expiresAt">, now = Date.now()): { session: WalletOpSession; replaced: WalletOpSession[] } {
  const replaced = sweep(now);
  for (const [id, existing] of store) if (existing.userId === input.userId) { store.delete(id); replaced.push(existing); void existing.workflow.return(undefined as never).catch(() => undefined); }
  const session = { ...input, id: randomUUID(), expiresAt: now + TTL_MS };
  store.set(session.id, session);
  return { session, replaced };
}

/** Removes and returns the session so a signature can be applied exactly once. */
export function takeWalletOp(id: string, userId: string, now = Date.now()): WalletOpSession | null {
  sweep(now);
  const session = store.get(id);
  if (!session || session.userId !== userId) return null;
  store.delete(id);
  return session;
}

/** Puts a session back after a rejected (non-matching) signature so the user can retry the same step. */
export function restoreWalletOp(session: WalletOpSession, pending = session.pending, now = Date.now()) {
  store.set(session.id, { ...session, pending, expiresAt: Math.max(session.expiresAt, now + 60_000) });
}

export function openWalletOpCount() { return store.size; }
