"use client";

import Link from "@/components/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, CheckCircle2, Circle, Loader2, RefreshCw, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import "@/lib/wallet-appkit";
import { CopyButton } from "@/components/copy-button";
import { trackEvent } from "@/lib/pick-store";
import { WITHDRAW_DESTINATIONS, validRecipient } from "@/lib/trading/withdraw-destinations";
import { readAdultConfirmed, signInWithEvmWallet, writeAdultConfirmed, type EvmWalletProvider } from "@/lib/wallet-auth-client";

const authClient = createAuthClient();

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };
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

const STATUS_LABEL: Record<string, string> = {
  AWAITING_SIGNATURE: "Waiting for signature",
  SUBMITTED: "Submitted",
  CONFIRMED: "Confirmed on Polygon",
  FAILED: "Failed",
  EXPIRED: "Expired (not sent)",
  UNKNOWN: "Unknown – check balance",
  COMPLETED: "Delivered",
  PROCESSING: "Bridging",
  DEPOSIT_DETECTED: "Detected",
  ORIGIN_TX_CONFIRMED: "Confirmed at source",
};

function Step({ done, active, title, badge, children }: { done: boolean; active: boolean; title: string; badge?: string; children?: React.ReactNode }) {
  return (
    <li className={`rounded-xl border p-4 transition ${active ? "border-brand-primary bg-brand-primary/5 shadow-sm" : "border-brand-border bg-brand-surface"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold text-brand-text">
          {done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-success" aria-hidden="true" /> : <Circle className="h-5 w-5 shrink-0 text-brand-muted" aria-hidden="true" />}
          <span>{title}</span>
        </p>
        {badge ? <span className="rounded-full bg-brand-surface2 px-2.5 py-0.5 text-xs font-semibold text-brand-muted">{badge}</span> : null}
      </div>
      {active && children ? <div className="mt-3 space-y-3 text-sm">{children}</div> : null}
    </li>
  );
}

/** One page for the whole money path: 1-step wallet sign-in → Polymarket activation → trading approvals → deposit → withdraw. */
export function FundsWizard({
  isAuthenticated,
  googleEnabled = false,
  initialWallets,
  initialPolymarketStatuses,
  returnTo = null,
}: {
  isAuthenticated: boolean;
  googleEnabled?: boolean;
  initialWallets: WalletRow[];
  initialPolymarketStatuses: Record<string, string>;
  returnTo?: string | null;
}) {
  const [signedIn, setSignedIn] = useState(isAuthenticated);
  const [wallets, setWallets] = useState(initialWallets);
  const [polyStatuses, setPolyStatuses] = useState(initialPolymarketStatuses);
  const [adult, setAdult] = useState(false);
  const [adultHighlight, setAdultHighlight] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [setupProgress, setSetupProgress] = useState<string>("");
  const [message, setMessage] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [depositLoading, setDepositLoading] = useState(false);
  const [destinationId, setDestinationId] = useState<string>(WITHDRAW_DESTINATIONS[0].id);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [checked, setChecked] = useState(false);
  const [review, setReview] = useState<OpResult | null>(null);
  const adultRef = useRef<HTMLInputElement>(null);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const { walletProvider } = useAppKitProvider<EvmWalletProvider>("eip155");

  const evmWallets = useMemo(() => wallets.filter((wallet) => wallet.chain === "EVM" && wallet.verifiedAt), [wallets]);
  const wallet = evmWallets.find((row) => polyStatuses[row.id] === "CONNECTED") ?? evmWallets.find((row) => row.address.toLowerCase() === evm.address?.toLowerCase()) ?? evmWallets[0] ?? null;
  const polyConnected = wallet ? polyStatuses[wallet.id] === "CONNECTED" : false;
  const sameWallet = Boolean(wallet && evm.isConnected && evm.address?.toLowerCase() === wallet.address.toLowerCase());
  const destination = WITHDRAW_DESTINATIONS.find((row) => row.id === destinationId) ?? WITHDRAW_DESTINATIONS[0];
  const stage = !signedIn || !wallet ? 1 : !polyConnected ? 2 : !account ? 3 : !account.approved ? 3 : 4;
  const fundsSelfUrl = returnTo ? `/funds?from=${encodeURIComponent(returnTo)}` : "/funds";

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled && readAdultConfirmed()) setAdult(true);
    });
    return () => { cancelled = true; };
  }, []);

  const toggleAdult = useCallback((nextValue: boolean) => {
    setAdult(nextValue);
    writeAdultConfirmed(nextValue);
    if (nextValue) setAdultHighlight(false);
  }, []);

  const ensureAdultConfirmed = useCallback((): boolean => {
    if (adult) return true;
    setAdultHighlight(true);
    setMessage("Please confirm the 21+ eligibility checkbox at the top first.");
    adultRef.current?.focus();
    return false;
  }, [adult]);

  const run = useCallback(async (label: string, task: () => Promise<void>) => {
    setBusy(label);
    setMessage("");
    try {
      await task();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setBusy(null);
      setSetupProgress("");
    }
  }, []);

  const loadAccount = useCallback(async (walletId: string): Promise<Account> => {
    const result = await requestJson<Account>("/api/trading/polymarket/account", "POST", { walletId, adult: true });
    setAccount(result);
    return result;
  }, []);

  useEffect(() => {
    if (!signedIn || !adult || !wallet || !polyConnected || account) return;
    let active = true;
    requestJson<Account>("/api/trading/polymarket/account", "POST", { walletId: wallet.id, adult: true })
      .then((result) => { if (active) setAccount(result); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Account unavailable"); });
    return () => { active = false; };
  }, [signedIn, adult, wallet, polyConnected, account]);

  // Automatically reveal deposit addresses as soon as trading is approved (no extra button click needed).
  useEffect(() => {
    if (!signedIn || !adult || !wallet || !polyConnected || !account?.approved || deposit || depositLoading) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setDepositLoading(true);
      try {
        const result = await requestJson<Deposit>("/api/trading/polymarket/deposit", "POST", { walletId: wallet.id, adult: true });
        if (active) {
          setDeposit(result);
          trackEvent("deposit_addresses_shown", { auto: true });
        }
      } catch {
        // Keep manual "Show my deposit addresses" fallback button available if auto-load fails.
      } finally {
        if (active) setDepositLoading(false);
      }
    });
    return () => { active = false; };
  }, [signedIn, adult, wallet, polyConnected, account?.approved, deposit, depositLoading]);

  async function polygonProvider(): Promise<EvmWalletProvider> {
    if (!walletProvider) throw new Error("Wallet not ready yet. Try again in a moment.");
    if (await walletProvider.request({ method: "eth_chainId" }) !== "0x89") {
      await walletProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
    }
    return walletProvider;
  }

  async function sign(request: SignatureRequest, address: string) {
    const signer = await polygonProvider();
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

  /**
   * Guided 1-click setup that chains:
   * 1) Sign in + verify EVM wallet (1 free signature)
   * 2) Create Polymarket Deposit Wallet (1 free typed-data signature)
   * 3) Enable gasless trading approvals (1 free gasless signature)
   * 4) Load deposit addresses automatically
   */
  const completePolymarketSetup = () => run("setup", async () => {
    if (!ensureAdultConfirmed()) return;
    if (!evm.isConnected || !evm.address) {
      await open({ view: "Connect", namespace: "eip155" });
      return;
    }
    if (!walletProvider) throw new Error("Wallet is still initializing. Please try again in a moment.");

    let activeWallet: WalletRow | null = wallet;
    let isPolyConnected = polyConnected;
    let currentAccount: Account | null = account;

    // Step 1: Sign in & verify wallet (or link wallet if already signed in)
    if (!signedIn) {
      setSetupProgress("Step 1 of 3 · Approve the free sign-in signature in your wallet…");
      const result = await signInWithEvmWallet(walletProvider, evm.address);
      setSignedIn(true);
      trackEvent(result.isNewUser ? "sign_up" : "sign_in", { method: "wallet", source: "funds" });

      const listed = await requestJson<{ wallets: WalletRow[] }>("/api/wallets", "GET");
      setWallets(listed.wallets);
      activeWallet = listed.wallets.find((row) => row.id === result.walletId)
        ?? listed.wallets.find((row) => row.chain === "EVM" && row.address.toLowerCase() === result.address.toLowerCase())
        ?? null;

      // Returning wallet user check: see if Polymarket is already linked before prompting a new signature.
      if (activeWallet) {
        try {
          currentAccount = await loadAccount(activeWallet.id);
          isPolyConnected = true;
          setPolyStatuses((current) => ({ ...current, [activeWallet!.id]: "CONNECTED" }));
        } catch {
          isPolyConnected = false;
        }
      }
    } else if (!activeWallet) {
      setSetupProgress("Step 1 of 3 · Verify your wallet with one free signature…");
      const signer = await polygonProvider();
      const challenge = await requestJson<{ challengeId: string; message: string }>("/api/wallets", "POST", { chain: "EVM", address: evm.address, chainId: 137 });
      const signature = await signer.request({ method: "personal_sign", params: [challenge.message, evm.address] });
      await requestJson("/api/wallets", "PATCH", { challengeId: challenge.challengeId, signature });
      const listed = await requestJson<{ wallets: WalletRow[] }>("/api/wallets", "GET");
      setWallets(listed.wallets);
      activeWallet = listed.wallets.find((row) => row.chain === "EVM" && row.verifiedAt && row.address.toLowerCase() === evm.address!.toLowerCase())
        ?? listed.wallets.find((row) => row.chain === "EVM" && row.verifiedAt)
        ?? null;
      trackEvent("wallet_linked", { source: "funds" });
    }

    if (!activeWallet) throw new Error("Verified wallet could not be loaded. Please try again.");
    if (evm.address.toLowerCase() !== activeWallet.address.toLowerCase()) {
      throw new Error(`Connected wallet differs from your verified wallet (${short(activeWallet.address)}). Switch wallets to continue.`);
    }

    // Step 2: Create Polymarket Deposit Wallet (if not already connected)
    if (!isPolyConnected) {
      setSetupProgress("Step 2 of 3 · Sign once to create your gas-free Polymarket account…");
      const challenge = await requestJson<{ challengeId: string; payload: unknown }>("/api/trading/polymarket/connect", "POST", { walletId: activeWallet.id, adult: true });
      const signature = await (await polygonProvider()).request({ method: "eth_signTypedData_v4", params: [activeWallet.address, JSON.stringify(challenge.payload)] });
      await requestJson("/api/trading/polymarket/connect", "PATCH", { walletId: activeWallet.id, adult: true, authorizeDepositWallet: true, challengeId: challenge.challengeId, signature });
      setPolyStatuses((current) => ({ ...current, [activeWallet!.id]: "CONNECTED" }));
      trackEvent("polymarket_connected", { source: "funds" });
      currentAccount = await loadAccount(activeWallet.id);
    } else if (!currentAccount) {
      setSetupProgress("Checking your Polymarket account status…");
      currentAccount = await loadAccount(activeWallet.id);
    }

    // Step 3: Enable gasless trading approvals (if not already approved)
    if (!currentAccount.approved) {
      setSetupProgress("Step 3 of 3 · Sign once to enable gas-free Polymarket trading…");
      const started = await requestJson<OpResult>("/api/trading/polymarket/wallet-op", "POST", { op: "approvals", walletId: activeWallet.id, adult: true });
      const approvalResult = await continueOp(started, activeWallet.address);
      currentAccount = await loadAccount(activeWallet.id);
      trackEvent("trading_enabled", { source: "funds" });
      if (approvalResult.approved === false && !currentAccount.approved) {
        setMessage("Approvals submitted; Polymarket may take a moment to confirm. Click Refresh shortly.");
        return;
      }
    }

    // Step 4: Reveal deposit addresses automatically
    setSetupProgress("Loading your deposit addresses…");
    try {
      const addresses = await requestJson<Deposit>("/api/trading/polymarket/deposit", "POST", { walletId: activeWallet.id, adult: true });
      setDeposit(addresses);
      trackEvent("deposit_addresses_shown", { auto: true });
    } catch {
      // User can still reveal via the fallback button below.
    }

    const currentBalance = BigInt(currentAccount.balanceMicros);
    setMessage(
      currentBalance > 0n
        ? "All set! Your Polymarket account is active and funded — ready to trade."
        : "Polymarket trading is active! Send funds to any address below to place your first trade.",
    );
  });

  const continueWithGoogle = () => run("google", async () => {
    const callbackURL = `/auth/social-complete?next=${encodeURIComponent(fundsSelfUrl)}`;
    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL,
      newUserCallbackURL: callbackURL,
      errorCallbackURL: `/auth/sign-in?error=oauth&next=${encodeURIComponent(fundsSelfUrl)}`,
    });
    if (result.error) throw new Error(result.error.message ?? "Google sign-in could not be started.");
  });

  const showDeposit = () => run("deposit", async () => {
    if (!ensureAdultConfirmed() || !wallet) return;
    setDeposit(await requestJson<Deposit>("/api/trading/polymarket/deposit", "POST", { walletId: wallet.id, adult: true }));
    trackEvent("deposit_addresses_shown", {});
  });

  const startWithdraw = () => run("withdraw", async () => {
    if (!ensureAdultConfirmed() || !wallet) return;
    const amountMicros = toMicros(amount);
    if (!amountMicros) throw new Error("Enter an amount like 25 or 25.50");
    if (!validRecipient(destination.family, recipient)) throw new Error(`Enter a valid ${destination.label} address`);
    if (!checked) throw new Error("Confirm that the destination address is correct");
    if (!sameWallet) {
      await open({ view: "Connect", namespace: "eip155" });
      throw new Error(`Connect wallet ${short(wallet.address)} to sign the withdrawal.`);
    }
    setReview(await requestJson<OpResult>("/api/trading/polymarket/wallet-op", "POST", { op: "withdraw", walletId: wallet.id, adult: true, amountMicros, destinationId, recipient: recipient.trim(), confirmed: true }));
  });

  const signWithdraw = () => run("sign-withdraw", async () => {
    if (!wallet || !review) return;
    try {
      const result = await continueOp(review, wallet.address);
      setMessage(result.message ?? (result.status === "CONFIRMED" ? "Withdrawal sent. The bridge usually delivers within a few minutes." : "Withdrawal submitted. Track it below."));
      trackEvent("withdraw_signed", { status: result.status ?? "" });
      setAmount("");
      setChecked(false);
    } finally {
      setReview(null);
      await loadAccount(wallet.id).catch(() => undefined);
    }
  });

  const balance = account ? BigInt(account.balanceMicros) : null;

  return (
    <div className="space-y-5">
      <label
        className={`flex items-start gap-2.5 rounded-xl border bg-brand-surface p-4 text-sm transition ${
          adultHighlight ? "border-brand-danger ring-2 ring-brand-danger/25" : "border-brand-border"
        }`}
      >
        <input
          ref={adultRef}
          type="checkbox"
          checked={adult}
          onChange={(event) => toggleAdult(event.target.checked)}
          className="mt-1 h-4 w-4 shrink-0"
        />
        <span>
          I am at least 21 and legally allowed to use prediction markets where I am. I understand positions can lose their full value and that blockchain transfers cannot be reversed.
        </span>
      </label>

      {account ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-surface p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Available to trade</p>
            <p className="scoreboard-num text-3xl font-bold text-brand-text">{usd(account.balanceMicros)}</p>
            <p className="text-xs text-brand-muted">Polymarket Deposit Wallet {short(account.depositWallet)} · pUSD on Polygon</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {balance !== null && balance > 0n ? (
              <Link href={returnTo ? `${returnTo}#markets` : "/nfl/scores"} className="btn-primary inline-flex min-h-11 items-center gap-1.5 text-sm">
                <span>{returnTo ? "Back to game & trade" : "Trade NFL games"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
            <button type="button" className="btn-secondary min-h-11" disabled={Boolean(busy)} onClick={() => wallet && void run("refresh", async () => { await loadAccount(wallet.id); })}>
              <RefreshCw className={`mr-1 inline h-4 w-4 ${busy === "refresh" ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      ) : null}

      {setupProgress ? (
        <div role="status" aria-live="polite" className="flex items-center gap-2.5 rounded-xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-3 text-sm font-medium text-brand-text">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-primary" aria-hidden="true" />
          <span>{setupProgress}</span>
        </div>
      ) : null}

      <ol className="space-y-3">
        <Step
          done={Boolean(signedIn && wallet)}
          active={stage === 1}
          title={signedIn ? "1. Connect & verify your wallet" : "1. Sign in with Email, Google or Wallet"}
          badge={!signedIn ? "1-step sign-in" : undefined}
        >
          <p className="text-brand-muted">
            {signedIn
              ? "Connect with email, Google, Apple, X, MetaMask or WalletConnect to link your self-custodial wallet and activate Polymarket in one guided flow."
              : "No password or email confirmation delay: sign in with email, Google, Apple, X or your crypto wallet to create your account and set up Polymarket in one guided flow."}
          </p>
          {evm.isConnected && evm.address ? (
            <p className="rounded-lg bg-brand-surface2 px-3 py-2 text-xs text-brand-text">
              Connected wallet: <span className="font-mono font-semibold">{short(evm.address)}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary min-h-11 gap-1.5"
              disabled={Boolean(busy)}
              onClick={() => void completePolymarketSetup()}
            >
              {busy === "setup" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : evm.isConnected ? <Sparkles className="h-4 w-4" aria-hidden="true" /> : <Wallet className="h-4 w-4" aria-hidden="true" />}
              <span>
                {evm.isConnected
                  ? (signedIn ? "Verify wallet & activate Polymarket" : "Sign in & activate Polymarket")
                  : "Continue with email, Google or wallet"}
              </span>
            </button>
            {evm.isConnected ? (
              <button
                type="button"
                className="btn-secondary min-h-11 text-sm"
                disabled={Boolean(busy)}
                onClick={() => void open({ view: "Account", namespace: "eip155" })}
              >
                Switch wallet
              </button>
            ) : null}
          </div>
          {!adult ? <p className="text-xs text-brand-muted">Check the 21+ eligibility box above, then tap the button to start.</p> : null}

          {!signedIn ? (
            <div className="border-t border-brand-border pt-3 text-xs text-brand-muted">
              <p className="mb-2 font-medium">Already have a Superbowl.gg email or Google account?</p>
              <div className="flex flex-wrap items-center gap-2">
                {googleEnabled ? (
                  <button
                    type="button"
                    className="btn-secondary min-h-10 px-3 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => void continueWithGoogle()}
                  >
                    {busy === "google" ? "Opening Google…" : "Sign in with Google"}
                  </button>
                ) : null}
                <Link
                  href={`/auth/sign-in?next=${encodeURIComponent(fundsSelfUrl)}`}
                  className="btn-secondary inline-flex min-h-10 items-center px-3 text-xs"
                >
                  Sign in with email
                </Link>
              </div>
            </div>
          ) : null}
        </Step>

        <Step
          done={polyConnected}
          active={stage === 2}
          title="2. Activate your Polymarket account"
          badge="Gas-free"
        >
          <p className="text-brand-muted">
            One guided step creates your Polymarket Deposit Wallet{wallet ? <> for <span className="font-mono">{short(wallet.address)}</span></> : null} and enables gas-free trading. No deposit and no trade happens yet.
          </p>
          {wallet && evm.isConnected && !sameWallet ? (
            <p className="text-brand-danger">Your connected wallet differs from the verified one. Switch to {short(wallet.address)} to continue.</p>
          ) : null}
          <button
            type="button"
            className="btn-primary min-h-11 gap-1.5"
            disabled={Boolean(busy)}
            onClick={() => void completePolymarketSetup()}
          >
            {busy === "setup" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            <span>{sameWallet ? "Activate Polymarket & enable trading" : "Connect wallet to activate Polymarket"}</span>
          </button>
        </Step>

        <Step
          done={Boolean(account?.approved)}
          active={stage === 3}
          title="3. Enable gas-free trading"
          badge="No gas fee"
        >
          {!account ? (
            <p className="text-brand-muted">{adult ? "Loading your Polymarket account…" : "Confirm the 21+ eligibility checkbox above to continue."}</p>
          ) : (
            <>
              <p className="text-brand-muted">One free signature lets the Polymarket exchange use your pUSD when you place an order. Gas is paid by Polymarket&apos;s relayer.</p>
              <button
                type="button"
                className="btn-primary min-h-11 gap-1.5"
                disabled={Boolean(busy)}
                onClick={() => void completePolymarketSetup()}
              >
                {busy === "setup" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                <span>Enable trading</span>
              </button>
            </>
          )}
        </Step>

        <Step done={Boolean(balance && balance > 0n)} active={stage === 4} title="4. Add funds & start trading">
          <p className="text-brand-muted">Send USDC, USDT, ETH, SOL or BTC from an exchange or another wallet. The Polymarket bridge converts it to pUSD on Polygon, usually within a few minutes.</p>
          {!deposit ? (
            <button type="button" className="btn-primary min-h-11 gap-1.5" disabled={Boolean(busy) || depositLoading} onClick={() => void showDeposit()}>
              {busy === "deposit" || depositLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />}
              <span>{depositLoading ? "Loading deposit addresses…" : "Show my deposit addresses"}</span>
            </button>
          ) : (
            <div className="space-y-3">
              {([["evm", "Ethereum, Base, Arbitrum, Optimism, Polygon, BNB"], ["svm", "Solana"], ["btc", "Bitcoin"], ["tron", "Tron"]] as const).map(([family, chains]) => {
                const address = deposit.addresses[family];
                if (!address) return null;
                const assets = deposit.assets.filter((asset) => asset.family === family);
                const minimum = assets.reduce<number | null>((low, asset) => (asset.minimumUsd == null ? low : low == null ? asset.minimumUsd : Math.min(low, asset.minimumUsd)), null);
                return (
                  <div key={family} className="rounded-lg border border-brand-border bg-brand-surface2/50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{chains}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2"><code className="break-all text-xs text-brand-text">{address}</code><CopyButton value={address} /></div>
                    <p className="mt-1 text-xs text-brand-muted">{[...new Set(assets.map((asset) => asset.symbol))].join(", ") || "Supported assets"}{minimum != null ? ` · minimum about $${minimum}` : ""}</p>
                  </div>
                );
              })}
              <p className="text-xs text-brand-danger">Only send the listed assets on the listed networks to the matching address. Other tokens may be lost.</p>
              {deposit.recent.length ? (
                <div className="text-xs text-brand-muted">
                  <p className="font-semibold">Recent deposits</p>
                  {deposit.recent.map((tx, index) => (
                    <p key={index}>{STATUS_LABEL[tx.status] ?? tx.status}{tx.createdTimeMs ? ` · ${new Date(tx.createdTimeMs).toLocaleString()}` : ""}</p>
                  ))}
                </div>
              ) : null}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {balance !== null && balance > 0n ? (
              <Link href={returnTo ? `${returnTo}#markets` : "/nfl/scores"} className="btn-primary inline-flex min-h-11 items-center gap-1.5">
                <span>{returnTo ? "Back to the game and trade" : "Find a game to trade"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link href={returnTo ? `${returnTo}#markets` : "/nfl/scores"} className="btn-secondary inline-flex min-h-11 items-center text-sm">
                {returnTo ? "Return to game page" : "Browse NFL games"}
              </Link>
            )}
          </div>
        </Step>
      </ol>

      {account && account.approved !== undefined ? (
        <section className="space-y-3 rounded-xl border border-brand-border bg-brand-surface p-4 text-sm" aria-label="Withdraw">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-text"><ArrowUpFromLine className="h-5 w-5" aria-hidden="true" />Withdraw</h2>
          <p className="text-brand-muted">Your pUSD is bridged and swapped to the token you choose. Polymarket charges no withdrawal fee; the bridge shows its estimate before you sign.</p>
          {!review ? (
            <>
              <label className="block">
                Receive as
                <select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setChecked(false); }} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 text-base">
                  {WITHDRAW_DESTINATIONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
                </select>
              </label>
              <label className="block">
                Destination address
                <input value={recipient} onChange={(event) => { setRecipient(event.target.value); setChecked(false); }} placeholder={destination.family === "evm" ? "0x…" : destination.family === "svm" ? "Solana address" : "T…"} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 font-mono text-sm" spellCheck={false} autoComplete="off" />
              </label>
              {destination.family === "evm" && evm.address ? (
                <button type="button" className="text-xs text-brand-primary underline" onClick={() => setRecipient(evm.address!)}>
                  Use my connected wallet {short(evm.address)}
                </button>
              ) : null}
              <label className="block">
                Amount (USD)
                <div className="mt-1 flex gap-2">
                  <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="25.00" className="block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 text-base" />
                  <button type="button" className="btn-secondary min-h-11" onClick={() => setAmount((Number(account.balanceMicros) / 1_000_000).toFixed(2))}>Max</button>
                </div>
              </label>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} className="mt-1" />
                <span>I checked that this is my {destination.label} address. Transfers to a wrong address cannot be recovered.</span>
              </label>
              <button type="button" className="btn-primary min-h-11" disabled={!adult || Boolean(busy) || !checked} onClick={() => void startWithdraw()}>
                {busy === "withdraw" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Review withdrawal
              </button>
            </>
          ) : (
            <div className="space-y-2 rounded-lg border border-brand-primary p-3">
              <p><strong>{usd(review.amountMicros)}</strong> → {review.destination}</p>
              <p className="break-all font-mono text-xs">{review.recipient}</p>
              {review.quote?.estOutputUsd != null ? (
                <p>Estimated to receive: <strong>${review.quote.estOutputUsd.toFixed(2)}</strong>{review.quote.totalImpactUsd != null ? ` (bridge and swap costs about $${review.quote.totalImpactUsd.toFixed(2)})` : ""}{review.quote.estCheckoutTimeMs ? ` · about ${Math.max(1, Math.round(review.quote.estCheckoutTimeMs / 60_000))} min` : ""}</p>
              ) : (
                <p className="text-brand-muted">Fee estimate unavailable right now; the bridge applies its standard fee.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary min-h-11" disabled={Boolean(busy)} onClick={() => void signWithdraw()}>
                  {busy === "sign-withdraw" ? <Loader2 className="mr-1 inline h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  Sign and withdraw
                </button>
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
              <span className="text-xs text-brand-muted">
                {STATUS_LABEL[operation.bridgeStatus ?? ""] ?? STATUS_LABEL[operation.status] ?? operation.status}
                {operation.transactionHash ? <> · <a className="underline" href={`https://polygonscan.com/tx/${operation.transactionHash}`} target="_blank" rel="noopener noreferrer">tx</a></> : null}
                {" · "}{new Date(operation.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </section>
      ) : null}

      {message ? <p role="status" aria-live="polite" className="rounded-lg bg-brand-surface2 p-3 text-sm text-brand-text">{message}</p> : null}
      <p className="text-xs text-brand-muted">
        Funds are held in your own Polymarket Deposit Wallet, controlled by your wallet&apos;s signature, not by superbowl.gg. Every trade quote shows the maximum provider and superbowl.gg builder fee before you sign. <Link href="/responsible-gaming" className="underline">Responsible gaming</Link>
      </p>
    </div>
  );
}
