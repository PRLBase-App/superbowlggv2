import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountLayout, MintLayout, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Connection, Keypair, PublicKey, SystemProgram, TransactionInstruction, TransactionMessage, VersionedTransaction, type AccountInfo } from "@solana/web3.js";
import { DFLOW_USDC_MINT } from "@/lib/dflow-quote";
import { validateDflowTransaction } from "@/lib/trading/dflow-transaction";

vi.mock("@solana/web3.js", async (original) => {
  const actual = await original<typeof import("@solana/web3.js")>();
  return { ...actual, Connection: class extends actual.Connection {
    constructor(...args: ConstructorParameters<typeof actual.Connection>) {
      super(...args);
      // web3.js defines this method on each instance, rather than its prototype.
      this.getBlockHeight = async () => 100;
    }
  } };
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

// Synthetic account buffers and RPC responses exercise the validator, not a real dFlow route.
function fixture(options: { spent?: bigint; received?: bigint; recipient?: PublicKey; delegate?: PublicKey; networkLoss?: number; unapprovedInstruction?: boolean } = {}) {
  const owner = Keypair.generate().publicKey, output = Keypair.generate().publicKey;
  const router = Keypair.generate().publicKey; // Test-only program, NEVER a configured production program ID.
  const zero = new PublicKey(new Uint8Array(32));
  const source = getAssociatedTokenAddressSync(new PublicKey(DFLOW_USDC_MINT), owner);
  const destination = getAssociatedTokenAddressSync(output, owner);
  const token = (mint: PublicKey, amount: bigint, accountOwner = owner, delegate?: PublicKey): AccountInfo<Buffer> => {
    const data = Buffer.alloc(AccountLayout.span);
    AccountLayout.encode({ mint, owner: accountOwner, amount, delegateOption: delegate ? 1 : 0, delegate: delegate || zero, state: 1, isNativeOption: 0, isNative: 0n, delegatedAmount: 0n, closeAuthorityOption: 0, closeAuthority: zero }, data);
    return { owner: TOKEN_PROGRAM_ID, executable: false, lamports: 2_039_280, data };
  };
  const mintData = Buffer.alloc(MintLayout.span);
  MintLayout.encode({ mintAuthorityOption: 0, mintAuthority: zero, supply: 100_000_000n, decimals: 6, isInitialized: true, freezeAuthorityOption: 0, freezeAuthority: zero }, mintData);
  const mint: AccountInfo<Buffer> = { owner: TOKEN_PROGRAM_ID, executable: false, lamports: 1_461_600, data: mintData };
  const walletAccount: AccountInfo<Buffer> = { owner: SystemProgram.programId, executable: false, lamports: 1_000_000_000, data: Buffer.alloc(0) };
  const program: AccountInfo<Buffer> = { owner: SystemProgram.programId, executable: true, lamports: 1, data: Buffer.alloc(0) };
  const before = new Map([[owner.toBase58(), walletAccount], [source.toBase58(), token(new PublicKey(DFLOW_USDC_MINT), 10_000_000n)], [destination.toBase58(), token(output, 0n)], [router.toBase58(), program]]);
  const instructions = [new TransactionInstruction({ programId: router, keys: [{ pubkey: owner, isSigner: true, isWritable: true }, { pubkey: source, isSigner: false, isWritable: true }, { pubkey: destination, isSigner: false, isWritable: true }], data: Buffer.from([1]) })];
  if (options.unapprovedInstruction) instructions.push(SystemProgram.transfer({ fromPubkey: owner, toPubkey: source, lamports: 1 }));
  const transaction = new VersionedTransaction(new TransactionMessage({ payerKey: owner, recentBlockhash: Keypair.generate().publicKey.toBase58(), instructions }).compileToV0Message());
  const after = new Map(before);
  after.set(owner.toBase58(), { ...walletAccount, lamports: walletAccount.lamports - (options.networkLoss ?? 5_000) });
  after.set(source.toBase58(), token(new PublicKey(DFLOW_USDC_MINT), 10_000_000n - (options.spent ?? 1_000_000n), owner, options.delegate));
  after.set(destination.toBase58(), token(output, options.received ?? 2_000_000n, options.recipient || owner));
  vi.stubEnv("SOLANA_RPC_URL", "https://synthetic-rpc.example.invalid");
  vi.stubEnv("DFLOW_ROUTER_PROGRAM_IDS", router.toBase58());
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("Test forbids network access"); }));
  vi.spyOn(Connection.prototype, "getGenesisHash").mockResolvedValue("5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d");
  vi.spyOn(Connection.prototype, "getAccountInfo").mockImplementation(async (key) => key.equals(output) ? mint : before.get(key.toBase58()) || null);
  vi.spyOn(Connection.prototype, "getMultipleAccountsInfoAndContext").mockImplementation(async (keys) => ({ context: { slot: 100 }, value: keys.map((key) => before.get(key.toBase58()) || null) }));
  vi.spyOn(Connection.prototype, "getFeeForMessage").mockResolvedValue({ context: { slot: 100 }, value: 5_000 });
  vi.spyOn(Connection.prototype, "simulateTransaction").mockImplementation(async () => ({ context: { slot: 101 }, value: { err: null, logs: [], accounts: transaction.message.staticAccountKeys.map((key) => {
    const account = after.get(key.toBase58())!;
    return { ...account, owner: account.owner.toBase58(), data: [account.data.toString("base64"), "base64"] };
  }) } }) as Awaited<ReturnType<Connection["simulateTransaction"]>>);
  const raw = { inputMint: DFLOW_USDC_MINT, outputMint: output.toBase58(), inAmount: "1000000", outAmount: "2000000", minOutAmount: "1990000", slippageBps: 50, priceImpactPct: "0.01", transactionVersion: "v0", executionMode: "sync", contextSlot: 100, lastValidBlockHeight: 150, transaction: Buffer.from(transaction.serialize()).toString("base64"), routePlan: [{ inputMint: DFLOW_USDC_MINT, outputMint: output.toBase58(), inAmount: "1000000", outAmount: "2000000", inputMintDecimals: 6, outputMintDecimals: 6, venue: "Synthetic test only" }] };
  return { owner, output, raw, validate: () => validateDflowTransaction(raw, owner.toBase58(), output.toBase58(), "1000000", 50, "1990000") };
}

describe("dFlow full synchronous transaction validation", () => {
  it("checks unsigned exact-wallet route and simulated bounded token deltas", async () => {
    const test = fixture();
    expect(await test.validate()).toMatchObject({ owner: test.owner.toBase58(), outputMint: test.output.toBase58(), contextSlot: 101, amountMicros: "1000000", minOutAmount: "1990000" });
  });
  it.each([
    { spent: 1_000_001n }, { received: 1_989_999n }, { recipient: Keypair.generate().publicKey },
    { delegate: Keypair.generate().publicKey }, { networkLoss: 5_000_001 }, { unapprovedInstruction: true },
  ])("rejects a manipulated cost, recipient, authority or instruction (case %#)", async (options) => {
    await expect(fixture(options).validate()).rejects.toThrow();
  });
  it("rejects an unreviewed router and non-mainnet RPC before simulation", async () => {
    const test = fixture();
    vi.stubEnv("DFLOW_ROUTER_PROGRAM_IDS", "");
    await expect(test.validate()).rejects.toThrow("allowlist");
    vi.stubEnv("DFLOW_ROUTER_PROGRAM_IDS", Keypair.generate().publicKey.toBase58());
    vi.spyOn(Connection.prototype, "getGenesisHash").mockResolvedValue("not-mainnet");
    await expect(test.validate()).rejects.toThrow("mainnet");
  });
});
