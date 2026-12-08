"use client";

import Link from "@/components/link";
import { useCallback, useEffect, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import type { Provider as SolanaProvider } from "@reown/appkit-adapter-solana/react";
import { VersionedTransaction } from "@solana/web3.js";
import { Loader2, Wallet } from "lucide-react";
import "@/lib/wallet-appkit";
import { trackEvent } from "@/lib/pick-store";
import { readAdultConfirmed, signInWithEvmWallet, writeAdultConfirmed, type EvmWalletProvider } from "@/lib/wallet-auth-client";

const authClient = createAuthClient();

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | null };
type Quote = { intentId: string; expiresAt: string; ordersEnabled: boolean; signaturePayload?: unknown; quote: { outcome: string; maximumLoss: number; currency: string; minimumShares: number; maximumPrice?: number; feeMaximum?: number; platformFee?: number; providerFees?: string; maximumNetworkSOL?: number; observedAt: string } };
type Order = { id: string; status: string; intent: { provider: string; gameId: string; mapping: { label: string } } };
type PolyAccountPreview = { balanceMicros: string; approved: boolean; closedOnly: boolean; needsSetup?: boolean };

async function requestJson(path: string, method: string, body?: unknown, key = crypto.randomUUID()) {
  const response = await fetch(path, { method, credentials: "same-origin", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (!response.ok) throw new Error(String(result.error || "Trading request failed"));
  return result;
}

async function messageHash(transaction: VersionedTransaction) {
  const bytes = new Uint8Array(transaction.message.serialize());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function usd(micros: string) {
  return `$${(Number(micros) / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function MarketTradePanel({
  mappingId,
  provider,
  gameId,
  googleEnabled = false,
}: {
  mappingId: string;
  provider: "POLYMARKET" | "DFLOW";
  gameId: string;
  googleEnabled?: boolean;
}) {
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("10.00");
  const [adult, setAdult] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [key, setKey] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState<"wallet" | "google" | null>(null);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [polyAccount, setPolyAccount] = useState<PolyAccountPreview | null>(null);
  const [availability, setAvailability] = useState<{ ok: boolean; message: string } | null>(null);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const sol = useAppKitAccount({ namespace: "solana" });
  const { walletProvider: evmProvider } = useAppKitProvider<EvmWalletProvider>("eip155");
  const { walletProvider: solProvider } = useAppKitProvider<SolanaProvider>("solana");
  const namespace = provider === "DFLOW" ? "solana" : "eip155";
  const unresolved = orders.some((order) => order.intent.provider === provider && ["UNKNOWN", "SUBMITTING", "ACCEPTED", "INCIDENT"].includes(order.status));
  const msRemaining = quote ? Math.max(0, Date.parse(quote.expiresAt) - now) : 0;
  const expired = !quote || msRemaining <= 0;
  const fundsHref = `/funds?from=${encodeURIComponent(`/games/${gameId}`)}`;

  const fetchSessionState = useCallback(async () => {
    const [listed, history] = await Promise.all([requestJson("/api/wallets", "GET"), requestJson("/api/trading/orders", "GET")]);
    const rows = (listed.wallets as WalletRow[]).filter((wallet) => wallet.verifiedAt && wallet.chain === (provider === "DFLOW" ? "SOLANA" : "EVM"));
    return { rows, orders: history.orders as Order[] };
  }, [provider]);

  const applySessionState = useCallback((data: { rows: WalletRow[]; orders: Order[] }) => {
    setWallets(data.rows);
    setWalletId(data.rows[0]?.id || "");
    setOrders(data.orders);
    setNeedsAccount(false);
    setLoaded(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled && readAdultConfirmed()) setAdult(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    // Show a clear, honest state before asking for wallets: provider or server availability can change at any time.
    fetch("/api/trading/status", { cache: "no-store" })
      .then((response) => response.json())
      .then((status) => {
        const entry = status?.providers?.[provider === "DFLOW" ? "dflow" : "polymarket"];
        const serverOk = provider === "DFLOW" || entry?.serverAvailability?.status === "ALLOWED";
        setAvailability({ ok: Boolean(entry?.quoteFlagEnabled) && serverOk, message: String(entry?.message ?? "") });
      })
      .catch(() => setAvailability({ ok: false, message: "Trading status is temporarily unavailable." }));
  }, [provider]);

  useEffect(() => {
    let active = true;
    fetchSessionState()
      .then((data) => {
        if (active) applySessionState(data);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof Error && /sign in/i.test(error.message)) setNeedsAccount(true);
        else setMessage(error instanceof Error ? error.message : "Sign in and link a wallet first.");
      });
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => { active = false; clearInterval(timer); };
  }, [fetchSessionState, applySessionState]);

  // Quietly load available Polymarket balance & approval state so users know before requesting a quote.
  useEffect(() => {
    if (provider !== "POLYMARKET" || !walletId || !adult || needsAccount) return;
    let active = true;
    requestJson("/api/trading/polymarket/account", "POST", { walletId, adult: true })
      .then((result) => {
        if (active) setPolyAccount({ balanceMicros: String(result.balanceMicros ?? "0"), approved: Boolean(result.approved), closedOnly: Boolean(result.closedOnly) });
      })
      .catch((error) => {
        if (!active) return;
        const text = error instanceof Error ? error.message : "";
        if (/connect polymarket/i.test(text)) {
          setPolyAccount({ balanceMicros: "0", approved: false, closedOnly: false, needsSetup: true });
        }
      });
    return () => { active = false; };
  }, [provider, walletId, adult, needsAccount]);

  async function quickWalletSignIn() {
    setMessage("");
    if (!evm.isConnected || !evm.address) {
      await open({ view: "Connect", namespace: "eip155" });
      return;
    }
    if (!evmProvider) {
      setMessage("Wallet is still initializing. Please try again in a moment.");
      return;
    }
    setAuthBusy("wallet");
    try {
      const result = await signInWithEvmWallet(evmProvider, evm.address);
      trackEvent(result.isNewUser ? "sign_up" : "sign_in", { method: "wallet", gameId });
      applySessionState(await fetchSessionState());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Wallet sign-in failed.");
    } finally {
      setAuthBusy(null);
    }
  }

  async function quickGoogleSignIn() {
    setMessage("");
    setAuthBusy("google");
    try {
      const callbackURL = `/auth/social-complete?next=${encodeURIComponent(fundsHref)}`;
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        newUserCallbackURL: callbackURL,
        errorCallbackURL: `/auth/sign-in?error=oauth&next=${encodeURIComponent(fundsHref)}`,
      });
      if (result.error) {
        setMessage(result.error.message ?? "Google sign-in could not be started.");
        setAuthBusy(null);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Google sign-in is temporarily unavailable.");
      setAuthBusy(null);
    }
  }

  async function refreshOrders(id?: string) {
    setBusy(true);
    try {
      if (id) {
        const result = await requestJson(`/api/trading/orders/${id}/reconcile`, "POST", {});
        setMessage(`Order status: ${result.status}. No replacement was submitted.`);
      }
      const history = await requestJson("/api/trading/orders", "GET");
      setOrders(history.orders);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Order status unavailable");
    } finally {
      setBusy(false);
    }
  }

  async function getQuote() {
    if (unresolved || !adult || !walletId || !/^\d{1,2}(?:\.\d{1,2})?$/.test(amount)) {
      setMessage("Choose a linked wallet, confirm eligibility and enter a $1–$25 budget.");
      return;
    }
    const [whole, cents = ""] = amount.split(".");
    const amountMicros = (BigInt(whole!) * 1_000_000n + BigInt(cents.padEnd(6, "0"))).toString();
    if (BigInt(amountMicros) < 1_000_000n || BigInt(amountMicros) > 25_000_000n) {
      setMessage("The application budget limit is $1–$25 per order.");
      return;
    }
    setBusy(true);
    setMessage("");
    setQuote(null);
    setConfirmed(false);
    try {
      const requestKey = crypto.randomUUID();
      const result = await requestJson(`/api/trading/${provider.toLowerCase()}/quote`, "POST", { walletId, mappingId, amountMicros, slippageBps: 50, adult: true }, requestKey);
      setKey(requestKey);
      setQuote(result);
      setNow(Date.now());
      trackEvent("trade_quote", { provider });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Quote unavailable");
    } finally {
      setBusy(false);
    }
  }

  async function signAndSubmit() {
    if (!quote || expired || !confirmed || !quote.ordersEnabled || !adult || unresolved) return;
    const wallet = wallets.find((row) => row.id === walletId);
    const activeAccount = provider === "DFLOW" ? sol : evm;
    if (!wallet || !activeAccount.isConnected || (provider === "DFLOW" ? activeAccount.address !== wallet.address : activeAccount.address?.toLowerCase() !== wallet.address.toLowerCase())) {
      setMessage("Connect the exact linked wallet selected for this quote.");
      await open({ view: "Connect", namespace });
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      let result;
      if (provider === "POLYMARKET") {
        if (!evmProvider || !quote.signaturePayload) throw new Error("Polymarket signing request unavailable");
        if (await evmProvider.request({ method: "eth_chainId" }) !== "0x89") {
          await evmProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
        }
        const signature = await evmProvider.request({ method: "eth_signTypedData_v4", params: [wallet.address, JSON.stringify(quote.signaturePayload)] });
        result = await requestJson("/api/trading/polymarket/submit", "POST", { intentId: quote.intentId, signature, adult: true }, key);
      } else {
        if (!solProvider) throw new Error("Solana signing provider unavailable");
        const prepared = await requestJson("/api/trading/dflow/prepare", "POST", { intentId: quote.intentId, adult: true }, key);
        if (!prepared.ordersEnabled || Date.parse(prepared.expiresAt) <= Date.now()) throw new Error("Order activation is unavailable or the quote expired");
        const transaction = VersionedTransaction.deserialize(Uint8Array.from(atob(prepared.transaction), (character) => character.charCodeAt(0)));
        if (transaction.message.staticAccountKeys[0]?.toBase58() !== wallet.address || await messageHash(transaction) !== prepared.messageHash) throw new Error("Transaction does not match the server-validated quote");
        const signed = await solProvider.signTransaction(transaction);
        if (await messageHash(signed) !== prepared.messageHash) throw new Error("Wallet changed the prepared transaction");
        const signedTransaction = btoa(String.fromCharCode(...signed.serialize()));
        result = await requestJson("/api/trading/dflow/submit", "POST", { intentId: quote.intentId, signedTransaction, adult: true }, key);
      }
      setMessage(result.message || `Order status: ${result.status}`);
      setQuote(null);
      setConfirmed(false);
      const history = await requestJson("/api/trading/orders", "GET");
      setOrders(history.orders);
    } catch (error) {
      // A lost HTTP response can follow a successful provider submission. Always load durable history.
      setMessage(error instanceof Error ? `${error.message} Check order history before requesting another quote.` : "Submission status unavailable; check order history.");
      setQuote(null);
      try {
        const history = await requestJson("/api/trading/orders", "GET");
        setOrders(history.orders);
      } catch {
        /* Keep the warning visible. */
      }
    } finally {
      setBusy(false);
    }
  }

  if (availability && !availability.ok) {
    return (
      <div className="mt-4 space-y-2 border-t border-brand-border pt-4 text-sm" role="status">
        <p className="font-semibold text-brand-text">In-app trading is not available right now.</p>
        {availability.message ? <p className="text-brand-muted">{availability.message}</p> : null}
        <p><Link href="/predict" className="font-semibold text-brand-primary underline">Make a free pick instead</Link></p>
      </div>
    );
  }

  if (needsAccount) {
    const next = encodeURIComponent(fundsHref);
    return (
      <div className="mt-4 space-y-3 rounded-xl border border-brand-primary/40 bg-brand-primary/5 p-4 text-sm">
        <p className="font-semibold text-brand-text">Sign in once to trade this game</p>
        <p className="text-xs text-brand-muted">
          Use Email, Google, Apple, X or your crypto wallet — no password or email confirmation needed.
        </p>

        {provider === "POLYMARKET" ? (
          <button
            type="button"
            disabled={Boolean(authBusy)}
            onClick={() => void quickWalletSignIn()}
            className="btn-primary min-h-11 w-full justify-center gap-2 text-sm"
          >
            {authBusy === "wallet" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wallet className="h-4 w-4" aria-hidden="true" />}
            <span>
              {authBusy === "wallet"
                ? "Signing in…"
                : evm.isConnected && evm.address
                  ? `Sign in with ${short(evm.address)} (1 free signature)`
                  : "Continue with Wallet, Email or Google"}
            </span>
          </button>
        ) : null}

        {googleEnabled ? (
          <button
            type="button"
            disabled={Boolean(authBusy)}
            onClick={() => void quickGoogleSignIn()}
            className="btn-secondary min-h-11 w-full justify-center text-sm"
          >
            {authBusy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-brand-muted">
          <div className="flex items-center gap-3">
            <Link href={`/auth/sign-in?next=${next}`} className="font-semibold text-brand-primary hover:underline">Email sign in</Link>
            <Link href={`/auth/sign-up?next=${next}`} onClick={() => trackEvent("cta_trade_signup", { gameId })} className="font-semibold text-brand-primary hover:underline">Create account</Link>
          </div>
          <span>21+ · <Link href="/responsible-gaming" className="underline">Responsible gaming</Link></span>
        </div>

        {message ? <p role="status" aria-live="polite" className="text-xs text-brand-danger">{message}</p> : null}
      </div>
    );
  }

  const needsPolymarketSetup = provider === "POLYMARKET" && (
    (loaded && !wallets.length) || polyAccount?.needsSetup || (polyAccount && !polyAccount.approved)
  );
  const lowBalance = provider === "POLYMARKET" && polyAccount && !polyAccount.needsSetup && polyAccount.approved && BigInt(polyAccount.balanceMicros) < 1_000_000n;

  return (
    <div className="mt-4 space-y-3 border-t border-brand-border pt-4 text-sm" aria-label={`${provider === "DFLOW" ? "dFlow" : "Polymarket"} trade controls`}>
      <p className="text-brand-muted">
        Non-custodial trading for eligible users. {provider === "DFLOW" ? "Proof/KYC is required. Only validated synchronous routes are supported." : "Uses your Polymarket Deposit Wallet, pUSD balance and existing provider approvals."}
      </p>

      {provider === "POLYMARKET" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-border bg-brand-surface2/60 px-3 py-2 text-xs">
          <span className="text-brand-muted">
            {polyAccount && !polyAccount.needsSetup ? (
              <>Balance: <strong className="scoreboard-num text-brand-text">{usd(polyAccount.balanceMicros)}</strong> pUSD</>
            ) : (
              "Polymarket Deposit Wallet"
            )}
          </span>
          <div className="flex items-center gap-3">
            <Link href={fundsHref} className="font-semibold text-brand-primary underline">Add funds / withdraw</Link>
            <Link href="/responsible-gaming" className="text-brand-muted underline">Responsible gaming</Link>
          </div>
        </div>
      ) : (
        <p><Link href="/settings" className="text-brand-primary underline">Link wallets and complete provider setup</Link> · <Link href="/responsible-gaming" className="text-brand-primary underline">Responsible gaming</Link></p>
      )}

      {needsPolymarketSetup ? (
        <div className="space-y-2 rounded-xl border border-brand-primary bg-brand-primary/5 p-3">
          <p className="font-semibold text-brand-text">
            {!wallets.length ? "Set up trading in about a minute" : "Finish Polymarket activation (1 min)"}
          </p>
          <p className="text-xs text-brand-muted">
            {!wallets.length
              ? "Connect with email, Google or your wallet, activate Polymarket and add funds — then jump right back to this game."
              : "Your wallet is verified! Activate your gas-free Polymarket Deposit Wallet and add funds to trade this game."}
          </p>
          <Link href={fundsHref} className="btn-primary inline-flex min-h-11 items-center text-sm" onClick={() => trackEvent("funds_cta", { from: "trade_panel", gameId })}>
            {!wallets.length ? "Set up wallet and funds →" : "Activate Polymarket & add funds →"}
          </Link>
        </div>
      ) : null}

      {lowBalance ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-gold/40 bg-brand-gold/10 px-3 py-2 text-xs text-brand-text">
          <span>Your pUSD balance is $0.00. Deposit USDC, ETH, SOL or BTC to trade.</span>
          <Link href={fundsHref} className="font-semibold text-brand-primary underline">Deposit now →</Link>
        </div>
      ) : null}

      {wallets.length === 1 ? (
        <p className="text-xs text-brand-muted">Wallet <span className="font-mono text-brand-text">{wallets[0]!.address.slice(0, 8)}…{wallets[0]!.address.slice(-6)}</span></p>
      ) : wallets.length > 1 ? (
        <label className="block">
          Verified wallet
          <select value={walletId} disabled={busy} onChange={(event) => { setWalletId(event.target.value); setQuote(null); setPolyAccount(null); }} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 text-base">
            <option value="">Select a linked wallet</option>
            {wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.address.slice(0, 8)}…{wallet.address.slice(-6)}</option>)}
          </select>
        </label>
      ) : null}

      <div>
        <span className="block text-xs font-semibold text-brand-muted">Amount ($1–$25)</span>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {["5", "10", "25"].map((preset) => (
            <button key={preset} type="button" disabled={busy} onClick={() => { setAmount(`${preset}.00`); setQuote(null); }} className={`min-h-11 rounded border text-sm font-semibold ${Number(amount) === Number(preset) ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border"}`}>
              ${preset}
            </button>
          ))}
          <input type="text" inputMode="decimal" aria-label="Custom amount in dollars" value={amount} disabled={busy} onChange={(event) => { setAmount(event.target.value); setQuote(null); }} className="block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2 text-base" />
        </div>
      </div>

      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={adult}
          disabled={busy}
          onChange={(event) => {
            setAdult(event.target.checked);
            writeAdultConfirmed(event.target.checked);
          }}
          className="mt-0.5"
        />
        <span>I am at least 21 and legally eligible in my location. Prediction-market positions can lose their full value.</span>
      </label>

      <button type="button" disabled={busy || !walletId || !adult || unresolved} onClick={() => void getQuote()} className="btn-secondary min-h-11 w-full justify-center">
        {busy && !quote ? <><Loader2 className="mr-1.5 inline h-4 w-4 animate-spin" aria-hidden="true" />Fetching live quote…</> : "Request fresh quote"}
      </button>

      {quote ? (
        <div className="space-y-2 rounded-xl border border-brand-primary/50 bg-brand-surface2/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-brand-text">{quote.quote.outcome}</p>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${expired ? "bg-brand-danger/15 text-brand-danger" : "bg-brand-primary/15 text-brand-primary"}`}>
              {expired ? "Expired" : `${Math.ceil(msRemaining / 1000)}s left`}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-brand-surface p-2.5 text-xs">
            <div>
              <p className="text-brand-muted">Max cost</p>
              <p className="scoreboard-num font-bold text-brand-text">${quote.quote.maximumLoss.toFixed(2)} {quote.quote.currency}</p>
            </div>
            <div>
              <p className="text-brand-muted">Est. payout if wins</p>
              <p className="scoreboard-num font-bold text-brand-success">${quote.quote.minimumShares.toFixed(2)}</p>
            </div>
          </div>
          <p className="text-xs text-brand-muted">
            Min shares: {quote.quote.minimumShares.toFixed(4)}{quote.quote.maximumPrice != null ? ` · limit ${(quote.quote.maximumPrice * 100).toFixed(2)}¢` : ""}
          </p>
          <p className="text-xs text-brand-muted">
            {quote.quote.feeMaximum != null ? `Max provider + builder fee: ${quote.quote.feeMaximum.toFixed(6)} ${quote.quote.currency} (included in cap).` : `App platform fee: ${quote.quote.platformFee}. ${quote.quote.providerFees}`}
          </p>
          {quote.quote.maximumNetworkSOL != null ? <p className="text-xs text-brand-muted">Separate network and rent loss cap: {quote.quote.maximumNetworkSOL} SOL.</p> : null}
          <p className="text-xs text-brand-muted">Slippage capped at 0.5%. A quote is not a guaranteed fill.</p>
          {!quote.ordersEnabled ? (
            <p className="text-xs font-semibold text-brand-muted">Provider orders are not enabled for this rollout.</p>
          ) : (
            <>
              <label className="flex items-start gap-2 text-xs">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={busy || expired} className="mt-0.5" />
                <span>I reviewed the outcome, fees, price and loss cap and authorize this order.</span>
              </label>
              <button type="button" disabled={busy || expired || !confirmed || !adult || unresolved} onClick={() => void signAndSubmit()} className="btn-primary min-h-11 w-full justify-center">
                {busy ? <><Loader2 className="mr-1.5 inline h-4 w-4 animate-spin" aria-hidden="true" />Submitting…</> : expired ? "Quote expired" : "Sign in wallet and submit"}
              </button>
            </>
          )}
        </div>
      ) : null}

      {orders.filter((order) => order.intent.provider === provider && (order.intent.gameId === gameId || ["UNKNOWN", "SUBMITTING", "ACCEPTED", "INCIDENT"].includes(order.status))).slice(0, 5).map((order) => (
        <div key={order.id} className="rounded border border-brand-border p-2 text-xs">
          <p>{order.intent.mapping.label} · <strong>{order.status}</strong></p>
          <button type="button" disabled={busy} onClick={() => void refreshOrders(order.id)} className="mt-1 text-brand-primary underline">Check order status</button>
        </div>
      ))}

      {unresolved ? <p role="alert" className="text-xs font-semibold text-brand-danger">An order is unresolved. Do not submit a replacement; check its status.</p> : null}

      <button type="button" disabled={busy} className="text-xs text-brand-primary underline" onClick={() => void refreshOrders()}>Refresh order history</button>

      {message ? (
        <p role="status" aria-live="polite" className="break-words text-xs text-brand-text">
          {message}
          {provider === "POLYMARKET" && /balance|approval|funds page|connect polymarket/i.test(message) ? <> <Link href={fundsHref} className="font-semibold text-brand-primary underline">Go to funds →</Link></> : null}
        </p>
      ) : null}
    </div>
  );
}
