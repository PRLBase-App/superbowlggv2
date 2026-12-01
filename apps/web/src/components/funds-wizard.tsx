"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Circle, Loader2, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import "@/lib/wallet-appkit";
import { CopyButton } from "@/components/copy-button";
import { trackEvent } from "@/lib/pick-store";
import { WITHDRAW_DESTINATIONS, validRecipient } from "@/lib/trading/withdraw-destinations";

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };
type EvmProvider = { request(args: { method: string; params?: unknown[] }): Promise<string> };
type SignatureRequest = { kind: "signGaslessTypedData"; payload: unknown } | { kind: "signGaslessMessage"; payload: string };
type Operation = { id: string; kind: string; status: string; bridgeStatus: string | null; amountMicros: string | null; destination: { label?: string; recipient?: string } | null; transactionHash: string | null; createdAt: string };
type Account = { depositWallet: string; balanceMicros: string; approved: boolean; closedOnly: boolean; operations: Operation[] };
type BridgeTx = { fromChainId: string; fromAmountBaseUnit: string; status: string; createdTimeMs: number | null };
type Deposit = { addresses: { evm: string | null; svm: string | null; btc: string | null; tron: string | null }; assets: Array<{ family: string; chain: string; symbol: string; minimumUsd: number | null }>; recent: BridgeTx[] };
type OpResult = { done?: boolean; opId?: string; request?: SignatureRequest; status?: string; approved?: boolean | null; transactionHash?: string; message?: string; quote?: { estOutputUsd: number | null; totalImpactUsd: number | null; estCheckoutTimeMs: number | null } | null; destination?: string; recipient?: string; amountMicros?: string };

async function requestJson<T = Record<string, unknown>>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(path, { method, credentials: "same-origin", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, ...(method !== "GET" ? { body: JSON.stringify(body ?? {}) } : {}) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String((result as { error?: unknown }).error || "Request failed"));
  return result as T;
}

const usd = (micros: string | bigint | null | undefined) => (micros == null ? "—" : `$${(Number(micros) / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

function toMicros(text: string): string | null {
  const match = /^(\d{1,9})(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!match) return null;
  const micros = BigInt(match[1]!) * 1_000_000n + BigInt((match[2] ?? "").padEnd(6, "0"));
  return micros > 0n ? micros.toString() : null;
}

const STATUS_LABEL: Record<string, string> = { AWAITING_SIGNATURE: "Waiting for signature", SUBMITTED: "Submitted", CONFIRMED: "Confirmed on Polygon", FAILED: "Failed", EXPIRED: "Expired (not sent)", UNKNOWN: "Unknown – check balance", COMPLETED: "Delivered", PROCESSING: "Bridging", DEPOSIT_DETECTED: "Detected", ORIGIN_TX_CONFIRMED: "Confirmed at source", };

function Step({ done, active, title, children }: { done: boolean; active: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className={`rounded-xl border p-4 ${active ? "border-brand-primary bg-brand-primary/5" : "border-brand-border"}`}>
      <p className="flex items-center gap-2 font-semibold text-brand-text">{done ? <CheckCircle2 className="h-5 w-5 text-brand-success" /> : <Circle className="h-5 w-5 text-brand-muted" />}{title}</p>
      {active && children ? <div className="mt-3 space-y-3 text-sm">{children}</div> : null}
    </li>
  );
}

/** One page for the whole money path: wallet → Polymarket account → trading approvals → deposit → withdraw. */
export function FundsWizard({ initialWallets, initialPolymarketStatuses, returnTo = null }: { initialWallets: WalletRow[]; initialPolymarketStatuses: Record<string, string>; returnTo?: string | null }) {
  const [wallets, setWallets] = useState(initialWallets);
  const [polyStatuses, setPolyStatuses] = useState(initialPolymarketStatuses);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [destinationId, setDestinationId] = useState<string>(WITHDRAW_DESTINATIONS[0].id);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [checked, setChecked] = useState(false);
  const [review, setReview] = useState<OpResult | null>(null);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const { walletProvider } = useAppKitProvider<EvmProvider>("eip155");

  const evmWallets = useMemo(() => wallets.filter((wallet) => wallet.chain === "EVM" && wallet.verifiedAt), [wallets]);
  const wallet = evmWallets.find((row) => polyStatuses[row.id] === "CONNECTED") ?? evmWallets.find((row) => row.address.toLowerCase() === evm.address?.toLowerCase()) ?? evmWallets[0] ?? null;
  const polyConnected = wallet ? polyStatuses[wallet.id] === "CONNECTED" : false;
  const sameWallet = Boolean(wallet && evm.isConnected && evm.address?.toLowerCase() === wallet.address.toLowerCase());
  const destination = WITHDRAW_DESTINATIONS.find((row) => row.id === destinationId) ?? WITHDRAW_DESTINATIONS[0];
  const stage = !wallet ? 1 : !polyConnected ? 2 : !account ? 3 : !account.approved ? 3 : 4;

  const run = useCallback(async (label: string, task: () => Promise<void>) => {
    setBusy(label); setMessage("");
    try { await task(); } catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong"); }
    finally { setBusy(null); }
  }, []);

  const loadAccount = useCallback(async (walletId: string) => {
    const result = await requestJson<Account>("/api/trading/polymarket/account", "POST", { walletId, adult: true });
    setAccount(result);
  }, []);

  useEffect(() => {
    if (!adult || !wallet || !polyConnected || account) return;
    let active = true;
    requestJson<Account>("/api/trading/polymarket/account", "POST", { walletId: wallet.id, adult: true })
      .then((result) => { if (active) setAccount(result); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Account unavailable"); });
    return () => { active = false; };
  }, [adult, wallet, polyConnected, account]);

  async function provider(): Promise<EvmProvider> {
    if (!walletProvider) throw new Error("Wallet not ready yet. Try again in a moment.");
    if (await walletProvider.request({ method: "eth_chainId" }) !== "0x89") await walletProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
    return walletProvider;
  }

  async function sign(request: SignatureRequest, address: string) {
    const signer = await provider();
    return request.kind === "signGaslessTypedData"
      ? signer.request({ method: "eth_signTypedData_v4", params: [address, JSON.stringify(request.payload)] })
      : signer.request({ method: "personal_sign", params: [request.payload, address] });
  }

  async function continueOp(result: OpResult, address: string): Promise<OpResult> {
    let current = result;
    while (!current.done && current.opId && current.request) {
      const signature = await sign(current.request, address);
      current = await requestJson<OpResult>("/api/trading/polymarket/wallet-op", "PATCH", { opId: current.opId, signature, adult: true });
    }
    return current;
  }

  const linkWallet = () => run("link", async () => {
    if (!evm.isConnected || !evm.address) { await open({ view: "Connect", namespace: "eip155" }); return; }
    const signer = await provider();
    const challenge = await requestJson<{ challengeId: string; message: string }>("/api/wallets", "POST", { chain: "EVM", address: evm.address, chainId: 137 });
    const signature = await signer.request({ method: "personal_sign", params: [challenge.message, evm.address] });
    await requestJson("/api/wallets", "PATCH", { challengeId: challenge.challengeId, signature });
    const listed = await requestJson<{ wallets: WalletRow[] }>("/api/wallets", "GET");
    setWallets(listed.wallets);
    trackEvent("wallet_linked", { source: "funds" });
    setMessage("Wallet verified. Next: create your Polymarket account.");
  });

  const connectPolymarket = () => run("polymarket", async () => {
    if (!wallet || !sameWallet) { setMessage(`Connect wallet ${wallet ? short(wallet.address) : ""} first.`); await open({ view: "Connect", namespace: "eip155" }); return; }
    const challenge = await requestJson<{ challengeId: string; payload: unknown }>("/api/trading/polymarket/connect", "POST", { walletId: wallet.id, adult: true });
    const signature = await (await provider()).request({ method: "eth_signTypedData_v4", params: [wallet.address, JSON.stringify(challenge.payload)] });
    await requestJson("/api/trading/polymarket/connect", "PATCH", { walletId: wallet.id, adult: true, authorizeDepositWallet: true, challengeId: challenge.challengeId, signature });
    setPolyStatuses((current) => ({ ...current, [wallet.id]: "CONNECTED" }));
    trackEvent("polymarket_connected", { source: "funds" });
    await loadAccount(wallet.id);
  });

  const enableTrading = () => run("approvals", async () => {
    if (!wallet || !sameWallet) { await open({ view: "Connect", namespace: "eip155" }); return; }
    const started = await requestJson<OpResult>("/api/trading/polymarket/wallet-op", "POST", { op: "approvals", walletId: wallet.id, adult: true });
    const result = await continueOp(started, wallet.address);
    await loadAccount(wallet.id);
    trackEvent("trading_enabled", { source: "funds" });
    setMessage(result.approved === false ? "Approvals submitted; Polymarket may take a minute to confirm. Refresh shortly." : "Trading enabled. Add funds to place your first trade.");
  });

  const showDeposit = () => run("deposit", async () => {
    if (!wallet) return;
    setDeposit(await requestJson<Deposit>("/api/trading/polymarket/deposit", "POST", { walletId: wallet.id, adult: true }));
    trackEvent("deposit_addresses_shown", {});
  });

  const startWithdraw = () => run("withdraw", async () => {
    if (!wallet) return;
    const amountMicros = toMicros(amount);
    if (!amountMicros) throw new Error("Enter an amount like 25 or 25.50");
    if (!validRecipient(destination.family, recipient)) throw new Error(`Enter a valid ${destination.label} address`);
    if (!checked) throw new Error("Confirm that the destination address is correct");
    if (!sameWallet) { await open({ view: "Connect", namespace: "eip155" }); throw new Error(`Connect wallet ${short(wallet.address)} to sign the withdrawal.`); }
    setReview(await requestJson<OpResult>("/api/trading/polymarket/wallet-op", "POST", { op: "withdraw", walletId: wallet.id, adult: true, amountMicros, destinationId, recipient: recipient.trim(), confirmed: true }));
  });

  const signWithdraw = () => run("sign-withdraw", async () => {
    if (!wallet || !review) return;
    try {
      const result = await continueOp(review, wallet.address);
      setMessage(result.message ?? (result.status === "CONFIRMED" ? "Withdrawal sent. The bridge usually delivers within a few minutes." : "Withdrawal submitted. Track it below."));
      trackEvent("withdraw_signed", { status: result.status ?? "" });
      setAmount(""); setChecked(false);
    } finally {
      setReview(null);
      await loadAccount(wallet.id).catch(() => undefined);
    }
  });

  const balance = account ? BigInt(account.balanceMicros) : null;

  return (
    <div className="space-y-5">
      <label className="flex items-start gap-2 rounded-xl border border-brand-border bg-brand-surface p-4 text-sm">
        <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} className="mt-1" />
        <span>I am at least 21 and legally allowed to use prediction markets where I am. I understand positions can lose their full value and that blockchain transfers cannot be reversed.</span>
      </label>

      {account ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-surface p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Available to trade</p>
            <p className="scoreboard-num text-3xl font-bold text-brand-text">{usd(account.balanceMicros)}</p>
            <p className="text-xs text-brand-muted">Polymarket Deposit Wallet {short(account.depositWallet)} · pUSD on Polygon</p>
          </div>
          <button type="button" className="btn-secondary min-h-11" disabled={Boolean(busy)} onClick={() => wallet && void run("refresh", () => loadAccount(wallet.id))}><RefreshCw className={`mr-1 inline h-4 w-4 ${busy === "refresh" ? "animate-spin" : ""}`} />Refresh</button>
        </div>
      ) : null}

      <ol className="space-y-3">
        <Step done={Boolean(wallet)} active={stage === 1} title="1. Create or connect your wallet">
          <p className="text-brand-muted">Sign in with email, Google, Apple or X to get a free self-custodial wallet in seconds, or connect MetaMask, Coinbase Wallet or any WalletConnect wallet. superbowl.gg never sees your keys.</p>
          {evm.isConnected && evm.address ? <p>Connected: <span className="font-mono">{short(evm.address)}</span></p> : null}
          <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy)} onClick={() => void linkWallet()}>
            {busy === "link" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : <Wallet className="mr-1 inline h-4 w-4" />}
            {evm.isConnected ? "Verify this wallet (free signature)" : "Continue with email, Google or wallet"}
          </button>
        </Step>

        <Step done={polyConnected} active={stage === 2} title="2. Create your Polymarket account">
          <p className="text-brand-muted">One signature creates your gas-free Polymarket Deposit Wallet{wallet ? <> for <span className="font-mono">{short(wallet.address)}</span></> : null}. No deposit and no trade happens.</p>
          {wallet && evm.isConnected && !sameWallet ? <p className="text-brand-danger">Your connected wallet differs from the verified one. Switch to {short(wallet.address)} or verify the new wallet in step 1.</p> : null}
          <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy)} onClick={() => void connectPolymarket()}>{busy === "polymarket" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : null}{sameWallet ? "Create Polymarket account" : "Connect wallet to continue"}</button>
        </Step>

        <Step done={Boolean(account?.approved)} active={stage === 3} title="3. Enable trading">
          {!account ? <p className="text-brand-muted">{adult ? "Loading your account…" : "Confirm the age and eligibility checkbox above to continue."}</p> : <>
            <p className="text-brand-muted">One more free signature lets the Polymarket exchange use your pUSD when you place an order. Gas is paid by Polymarket&apos;s relayer.</p>
            <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy)} onClick={() => void enableTrading()}>{busy === "approvals" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-1 inline h-4 w-4" />}Enable trading</button>
          </>}
        </Step>

        <Step done={Boolean(balance && balance > 0n)} active={stage === 4} title="4. Add funds">
          <p className="text-brand-muted">Send USDC, USDT, ETH, SOL or BTC from an exchange or another wallet. The Polymarket bridge converts it to pUSD on Polygon, usually within a few minutes.</p>
          {!deposit ? (
            <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy)} onClick={() => void showDeposit()}>{busy === "deposit" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : <ArrowDownToLine className="mr-1 inline h-4 w-4" />}Show my deposit addresses</button>
          ) : (
            <div className="space-y-3">
              {([["evm", "Ethereum, Base, Arbitrum, Optimism, Polygon, BNB"], ["svm", "Solana"], ["btc", "Bitcoin"], ["tron", "Tron"]] as const).map(([family, chains]) => {
                const address = deposit.addresses[family];
                if (!address) return null;
                const assets = deposit.assets.filter((asset) => asset.family === family);
                const minimum = assets.reduce<number | null>((low, asset) => (asset.minimumUsd == null ? low : low == null ? asset.minimumUsd : Math.min(low, asset.minimumUsd)), null);
                return (
                  <div key={family} className="rounded-lg border border-brand-border p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{chains}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2"><code className="break-all text-xs text-brand-text">{address}</code><CopyButton value={address} /></div>
                    <p className="mt-1 text-xs text-brand-muted">{[...new Set(assets.map((asset) => asset.symbol))].join(", ") || "Supported assets"}{minimum != null ? ` · minimum about $${minimum}` : ""}</p>
                  </div>
                );
              })}
              <p className="text-xs text-brand-danger">Only send the listed assets on the listed networks to the matching address. Other tokens may be lost.</p>
              {deposit.recent.length ? <div className="text-xs text-brand-muted"><p className="font-semibold">Recent deposits</p>{deposit.recent.map((tx, index) => <p key={index}>{STATUS_LABEL[tx.status] ?? tx.status}{tx.createdTimeMs ? ` · ${new Date(tx.createdTimeMs).toLocaleString()}` : ""}</p>)}</div> : null}
            </div>
          )}
          {balance !== null && balance > 0n ? <p><Link href={returnTo ? `${returnTo}#markets` : "/nfl/scores"} className="btn-primary inline-flex min-h-11 items-center">{returnTo ? "Back to the game and trade →" : "Find a game to trade →"}</Link></p> : null}
        </Step>
      </ol>

      {account && account.approved !== undefined ? (
        <section className="space-y-3 rounded-xl border border-brand-border bg-brand-surface p-4 text-sm" aria-label="Withdraw">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-text"><ArrowUpFromLine className="h-5 w-5" />Withdraw</h2>
          <p className="text-brand-muted">Your pUSD is bridged and swapped to the token you choose. Polymarket charges no withdrawal fee; the bridge shows its estimate before you sign.</p>
          {!review ? <>
            <label className="block">Receive as<select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setChecked(false); }} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2">{WITHDRAW_DESTINATIONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
            <label className="block">Destination address
              <input value={recipient} onChange={(event) => { setRecipient(event.target.value); setChecked(false); }} placeholder={destination.family === "evm" ? "0x…" : destination.family === "svm" ? "Solana address" : "T…"} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 font-mono text-xs" spellCheck={false} autoComplete="off" />
            </label>
            {destination.family === "evm" && evm.address ? <button type="button" className="text-xs text-brand-primary underline" onClick={() => setRecipient(evm.address!)}>Use my connected wallet {short(evm.address)}</button> : null}
            <label className="block">Amount (USD)
              <div className="mt-1 flex gap-2"><input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="25.00" className="block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2" /><button type="button" className="btn-secondary min-h-11" onClick={() => setAmount((Number(account.balanceMicros) / 1_000_000).toFixed(2))}>Max</button></div>
            </label>
            <label className="flex items-start gap-2"><input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} className="mt-1" /><span>I checked that this is my {destination.label} address. Transfers to a wrong address cannot be recovered.</span></label>
            <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy) || !checked} onClick={() => void startWithdraw()}>{busy === "withdraw" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : null}Review withdrawal</button>
          </> : (
            <div className="space-y-2 rounded-lg border border-brand-primary p-3">
              <p><strong>{usd(review.amountMicros)}</strong> → {review.destination}</p>
              <p className="break-all font-mono text-xs">{review.recipient}</p>
              {review.quote?.estOutputUsd != null ? <p>Estimated to receive: <strong>${review.quote.estOutputUsd.toFixed(2)}</strong>{review.quote.totalImpactUsd != null ? ` (bridge and swap costs about $${review.quote.totalImpactUsd.toFixed(2)})` : ""}{review.quote.estCheckoutTimeMs ? ` · about ${Math.max(1, Math.round(review.quote.estCheckoutTimeMs / 60_000))} min` : ""}</p> : <p className="text-brand-muted">Fee estimate unavailable right now; the bridge applies its standard fee.</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary min-h-11" disabled={Boolean(busy)} onClick={() => void signWithdraw()}>{busy === "sign-withdraw" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" /> : null}Sign and withdraw</button>
                <button type="button" className="btn-secondary min-h-11" disabled={Boolean(busy)} onClick={() => setReview(null)}>Cancel</button>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {account?.operations.length ? (
        <section className="space-y-2 rounded-xl border border-brand-border p-4 text-sm" aria-label="History">
          <h2 className="font-display text-lg font-semibold text-brand-text">History</h2>
          {account.operations.map((operation) => (
            <div key={operation.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-border pt-2 first:border-0 first:pt-0">
              <span>{operation.kind === "WITHDRAW" ? `Withdraw ${usd(operation.amountMicros)} → ${operation.destination?.label ?? ""}` : "Enable trading"}</span>
              <span className="text-xs text-brand-muted">{STATUS_LABEL[operation.bridgeStatus ?? ""] ?? STATUS_LABEL[operation.status] ?? operation.status}{operation.transactionHash ? <> · <a className="underline" href={`https://polygonscan.com/tx/${operation.transactionHash}`} target="_blank" rel="noopener noreferrer">tx</a></> : null} · {new Date(operation.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </section>
      ) : null}

      {message ? <p role="status" className="rounded-lg bg-brand-surface2 p-3 text-sm text-brand-text">{message}</p> : null}
      <p className="text-xs text-brand-muted">Funds are held in your own Polymarket Deposit Wallet, controlled by your wallet&apos;s signature, not by superbowl.gg. Every trade quote shows the maximum provider and superbowl.gg builder fee before you sign. <Link href="/responsible-gaming" className="underline">Responsible gaming</Link></p>
    </div>
  );
}
