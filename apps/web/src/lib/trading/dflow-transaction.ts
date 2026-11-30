import { createHash } from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { ComputeBudgetInstruction, ComputeBudgetProgram, Connection, PublicKey, SystemProgram, TransactionMessage, VersionedTransaction, type AccountInfo, type AddressLookupTableAccount } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync, getMint, unpackAccount, getExtensionTypes, ExtensionType } from "@solana/spl-token";
import { DFLOW_USDC_MINT, validatedDflowQuote } from "@/lib/dflow-quote";
import { TradingError } from "./errors";

export const MAX_NETWORK_LAMPORTS = 5_000_000;
export const MAX_PRIORITY_LAMPORTS = 100_000;
export type DflowPrepared = { transaction: string; messageHash: string; contextSlot: number; lastValidBlockHeight: number; minOutAmount: string; outputMint: string; amountMicros: string; owner: string };

export function solanaRpc() {
  const url = process.env.SOLANA_RPC_URL;
  if (!url || new URL(url).protocol !== "https:") throw new TradingError("Production Solana RPC is not configured", 503);
  return new Connection(url, { commitment: "confirmed", disableRetryOnRateLimit: true });
}

function decodeTransaction(encoded: string): VersionedTransaction {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length > 1800) throw new TradingError("Invalid transaction encoding");
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length > 1232 || bytes.toString("base64") !== encoded) throw new TradingError("Invalid transaction size or encoding");
  const transaction = VersionedTransaction.deserialize(bytes);
  if (transaction.version !== 0) throw new TradingError("Only explicitly requested v0 transactions are supported", 409);
  return transaction;
}

export function transactionMessageHash(transaction: VersionedTransaction) {
  return createHash("sha256").update(transaction.message.serialize()).digest("hex");
}

export function validateSignedDflow(encoded: string, prepared: DflowPrepared): { bytes: Uint8Array; signature: string } {
  const transaction = decodeTransaction(encoded);
  if (transaction.message.header.numRequiredSignatures !== 1 || transaction.signatures.length !== 1 || transaction.message.staticAccountKeys[0]?.toBase58() !== prepared.owner || transactionMessageHash(transaction) !== prepared.messageHash) throw new TradingError("Signed transaction differs from the validated quote");
  const signature = transaction.signatures[0]!;
  if (!nacl.sign.detached.verify(transaction.message.serialize(), signature, new PublicKey(prepared.owner).toBytes())) throw new TradingError("Invalid Solana wallet signature");
  return { bytes: transaction.serialize(), signature: bs58.encode(signature) };
}

function simulationAccount(value: unknown): AccountInfo<Buffer> | null {
  if (value == null) return null;
  const account = value as { data: unknown; owner: string; executable: boolean; lamports: number; rentEpoch?: number };
  if (!Array.isArray(account.data) || account.data[1] !== "base64" || typeof account.data[0] !== "string" || !Number.isSafeInteger(account.lamports)) throw new TradingError("RPC simulation returned invalid account data", 503);
  return { data: Buffer.from(account.data[0], "base64"), owner: new PublicKey(account.owner), executable: account.executable, lamports: account.lamports, rentEpoch: account.rentEpoch };
}

function tokenProgram(owner: PublicKey) { return owner.equals(TOKEN_PROGRAM_ID) || owner.equals(TOKEN_2022_PROGRAM_ID); }
function tokenAccount(value: AccountInfo<Buffer> | null) {
  return value && tokenProgram(value.owner) && (value.data.length === 165 || value.owner.equals(TOKEN_2022_PROGRAM_ID) && value.data.length > 165 && value.data[165] === 2);
}

export async function validateDflowTransaction(raw: unknown, owner: string, outputMint: string, amountMicros: string, slippageBps: number, originalMinimum: string): Promise<DflowPrepared> {
  const value = raw as Record<string, unknown>;
  if (!value || typeof value.transaction !== "string" || value.transactionVersion !== "v0" || value.executionMode !== "sync" || !Number.isSafeInteger(value.contextSlot) || Number(value.contextSlot) <= 0 || !Number.isSafeInteger(value.lastValidBlockHeight) || Number(value.lastValidBlockHeight) <= 0) throw new TradingError("Unsupported or incomplete dFlow transaction", 409);
  const priorityFee = Number(value.prioritizationFeeLamports ?? 0);
  const indicative = validatedDflowQuote({ ...value, transaction: undefined }, outputMint, amountMicros, slippageBps);
  if (!indicative || BigInt(indicative.minOutAmount) < BigInt(originalMinimum) || value.initPredictionMarketCost != null && Number(value.initPredictionMarketCost) !== 0 || !Number.isSafeInteger(priorityFee) || priorityFee < 0 || priorityFee > MAX_PRIORITY_LAMPORTS) throw new TradingError("Executable route exceeds the approved quote", 409);
  const transaction = decodeTransaction(value.transaction);
  if (transaction.message.header.numRequiredSignatures !== 1 || transaction.message.staticAccountKeys[0]?.toBase58() !== owner || transaction.signatures.some((signature) => signature.some((byte) => byte !== 0))) throw new TradingError("Unexpected transaction signer or pre-existing signature", 409);
  const configured = process.env.DFLOW_ROUTER_PROGRAM_IDS?.split(",").map((id) => id.trim()).filter(Boolean);
  if (!configured?.length) throw new TradingError("Reviewed dFlow router program allowlist is not configured", 503);
  const routerPrograms = new Set(configured.map((id) => new PublicKey(id).toBase58()));
  const rpc = solanaRpc();
  if (await rpc.getGenesisHash() !== "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d") throw new TradingError("Solana RPC is not mainnet", 503);
  const lookups: AddressLookupTableAccount[] = [];
  for (const lookup of transaction.message.addressTableLookups) {
    const { value: table } = await rpc.getAddressLookupTable(lookup.accountKey);
    if (!table || !table.isActive()) throw new TradingError("Address lookup table is unavailable", 503);
    lookups.push(table);
  }
  const mintAddress = new PublicKey(outputMint), ownerAddress = new PublicKey(owner);
  const mintAccount = await rpc.getAccountInfo(mintAddress);
  if (!mintAccount || !tokenProgram(mintAccount.owner)) throw new TradingError("Unexpected outcome-token program", 409);
  const mint = await getMint(rpc, mintAddress, "confirmed", mintAccount.owner);
  if (mint.decimals !== 6 || getExtensionTypes(mint.tlvData).some((type) => ![ExtensionType.MetadataPointer, ExtensionType.TokenMetadata].includes(type))) throw new TradingError("Unsupported outcome-token decimals or extensions", 409);
  const source = getAssociatedTokenAddressSync(new PublicKey(DFLOW_USDC_MINT), ownerAddress);
  const destination = getAssociatedTokenAddressSync(mintAddress, ownerAddress, false, mintAccount.owner);
  const decompiled = TransactionMessage.decompile(transaction.message, { addressLookupTableAccounts: lookups });
  let computeLimit = 200_000, computePrice = 0n, routeCount = 0;
  for (const instruction of decompiled.instructions) {
    if (instruction.programId.equals(ComputeBudgetProgram.programId)) {
      const type = ComputeBudgetInstruction.decodeInstructionType(instruction);
      if (type === "SetComputeUnitLimit") computeLimit = ComputeBudgetInstruction.decodeSetComputeUnitLimit(instruction).units;
      else if (type === "SetComputeUnitPrice") computePrice = BigInt(ComputeBudgetInstruction.decodeSetComputeUnitPrice(instruction).microLamports);
      else throw new TradingError("Unsupported compute-budget instruction", 409);
      if (computeLimit < 1 || computeLimit > 1_400_000 || computePrice < 0n) throw new TradingError("Invalid compute budget", 409);
    } else if (instruction.programId.equals(ASSOCIATED_TOKEN_PROGRAM_ID)) {
      const [payer, account, accountOwner, mintKey, system, program] = instruction.keys;
      const validSource = account?.pubkey.equals(source) && mintKey?.pubkey.toBase58() === DFLOW_USDC_MINT && program?.pubkey.equals(TOKEN_PROGRAM_ID);
      const validDestination = account?.pubkey.equals(destination) && mintKey?.pubkey.equals(mintAddress) && program?.pubkey.equals(mintAccount.owner);
      if (!payer?.pubkey.equals(ownerAddress) || !accountOwner?.pubkey.equals(ownerAddress) || !system?.pubkey.equals(SystemProgram.programId) || !validSource && !validDestination || instruction.data.length > 1 || instruction.data.length === 1 && ![0, 1].includes(instruction.data[0]!)) throw new TradingError("Transaction creates an unexpected token account", 409);
    } else if (routerPrograms.has(instruction.programId.toBase58())) {
      routeCount++;
      if (!instruction.keys.some((key) => key.pubkey.equals(source)) || !instruction.keys.some((key) => key.pubkey.equals(destination))) throw new TradingError("Router does not reference the approved source and destination", 409);
      const program = await rpc.getAccountInfo(instruction.programId);
      if (!program?.executable) throw new TradingError("Reviewed router program is not executable", 409);
    } else {
      throw new TradingError("Transaction contains an unapproved instruction", 409);
    }
  }
  if (routeCount !== 1 || computePrice * BigInt(computeLimit) / 1_000_000n > BigInt(MAX_PRIORITY_LAMPORTS)) throw new TradingError("Transaction route or network fee exceeds the approved limit", 409);
  const keys = transaction.message.getAccountKeys({ addressLookupTableAccounts: lookups });
  const addresses = Array.from({ length: keys.length }, (_, index) => keys.get(index)!);
  if (addresses.length > 64 || !addresses.some((key) => key.equals(source)) || !addresses.some((key) => key.equals(destination))) throw new TradingError("Unsupported account layout", 409);
  const before = await rpc.getMultipleAccountsInfoAndContext(addresses, { commitment: "confirmed", minContextSlot: Number(value.contextSlot) });
  const fee = await rpc.getFeeForMessage(transaction.message);
  if (fee.value == null || fee.value > MAX_PRIORITY_LAMPORTS + 10_000) throw new TradingError("Network fee is unavailable or too high", 409);
  const simulation = await rpc.simulateTransaction(transaction, { sigVerify: false, replaceRecentBlockhash: false, commitment: "confirmed", minContextSlot: before.context.slot, accounts: { encoding: "base64", addresses: addresses.map((key) => key.toBase58()) } });
  if (simulation.value.err || !simulation.value.accounts || simulation.value.accounts.length !== addresses.length) throw new TradingError("Transaction simulation failed", 409);
  let spent = 0n, received = 0n;
  for (let index = 0; index < addresses.length; index++) {
    const address = addresses[index]!, pre = before.value[index] ?? null, post = simulationAccount(simulation.value.accounts[index]);
    if (address.equals(ownerAddress) && (!pre || !post || pre.lamports - post.lamports > MAX_NETWORK_LAMPORTS || !post.owner.equals(SystemProgram.programId))) throw new TradingError("SOL loss exceeds the disclosed network/rent cap", 409);
    const preToken = pre && tokenAccount(pre) ? unpackAccount(address, pre, pre.owner) : null;
    const postToken = post && tokenAccount(post) ? unpackAccount(address, post, post.owner) : null;
    if (preToken?.owner.equals(ownerAddress)) {
      if (!postToken || !postToken.owner.equals(ownerAddress) || !postToken.mint.equals(preToken.mint) || postToken.delegate?.toBase58() !== preToken.delegate?.toBase58() || postToken.closeAuthority?.toBase58() !== preToken.closeAuthority?.toBase58() || postToken.delegatedAmount !== preToken.delegatedAmount || postToken.isFrozen !== preToken.isFrozen || !postToken.isInitialized) throw new TradingError("Transaction changes an owned account's authority", 409);
      const delta = postToken.amount - preToken.amount;
      if (address.equals(source)) spent = -delta;
      else if (!address.equals(destination) && delta < 0n) throw new TradingError("Transaction spends another owned token balance", 409);
    }
    if (address.equals(destination)) {
      if (!postToken || !postToken.owner.equals(ownerAddress) || !postToken.mint.equals(mintAddress) || !preToken && (postToken.delegate || postToken.closeAuthority)) throw new TradingError("Unexpected outcome-token recipient", 409);
      received = postToken.amount - (preToken?.amount ?? 0n);
    }
  }
  if (spent <= 0n || spent > BigInt(amountMicros) || received < BigInt(indicative.minOutAmount)) throw new TradingError("Simulated token deltas do not match the approved quote", 409);
  if (await rpc.getBlockHeight() > Number(value.lastValidBlockHeight) - 5) throw new TradingError("Transaction is too close to blockhash expiry", 409);
  return { transaction: value.transaction, messageHash: transactionMessageHash(transaction), contextSlot: simulation.context.slot, lastValidBlockHeight: Number(value.lastValidBlockHeight), minOutAmount: indicative.minOutAmount, outputMint, amountMicros, owner };
}
