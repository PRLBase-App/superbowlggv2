"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import type { Provider as SolanaProvider } from "@reown/appkit-adapter-solana/react";
import { VersionedTransaction } from "@solana/web3.js";
import "@/lib/wallet-appkit";
import { trackEvent } from "@/lib/pick-store";

type Wallet = { id: string; chain: string; address: string; verifiedAt: string | null };
type Quote = { intentId: string; expiresAt: string; ordersEnabled: boolean; signaturePayload?: unknown; quote: { outcome: string; maximumLoss: number; currency: string; minimumShares: number; maximumPrice?: number; feeMaximum?: number; platformFee?: number; providerFees?: string; maximumNetworkSOL?: number; observedAt: string } };
type Order = { id: string; status: string; intent: { provider: string; gameId: string; mapping: { label: string } } };
type EvmProvider = { request(args: { method: string; params?: unknown[] }): Promise<string> };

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

export function MarketTradePanel({ mappingId, provider, gameId }: { mappingId: string; provider: "POLYMARKET" | "DFLOW"; gameId: string }) {
  const [wallets, setWallets] = useState<Wallet[]>([]), [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("10.00"), [adult, setAdult] = useState(false), [confirmed, setConfirmed] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null), [key, setKey] = useState("");
  const [orders, setOrders] = useState<Order[]>([]), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [now, setNow] = useState(0), [loaded, setLoaded] = useState(false), [needsAccount, setNeedsAccount] = useState(false);
  const [availability, setAvailability] = useState<{ ok: boolean; message: string } | null>(null);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" }), sol = useAppKitAccount({ namespace: "solana" });
  const { walletProvider: evmProvider } = useAppKitProvider<EvmProvider>("eip155");
  const { walletProvider: solProvider } = useAppKitProvider<SolanaProvider>("solana");
  const namespace = provider === "DFLOW" ? "solana" : "eip155";
  const unresolved = orders.some((order) => order.intent.provider === provider && ["UNKNOWN", "SUBMITTING", "ACCEPTED", "INCIDENT"].includes(order.status));
  const expired = !quote || Date.parse(quote.expiresAt) <= now;

  useEffect(() => {
    // Show a clear, honest state before asking for wallets: provider or server availability can change at any time.
    fetch("/api/trading/status", { cache: "no-store" }).then((response) => response.json()).then((status) => {
      const entry = status?.providers?.[provider === "DFLOW" ? "dflow" : "polymarket"];
      const serverOk = provider === "DFLOW" || entry?.serverAvailability?.status === "ALLOWED";
      setAvailability({ ok: Boolean(entry?.quoteFlagEnabled) && serverOk, message: String(entry?.message ?? "") });
    }).catch(() => setAvailability({ ok: false, message: "Trading status is temporarily unavailable." }));
  }, [provider]);

  useEffect(() => {
    let active = true;
    Promise.all([requestJson("/api/wallets", "GET"), requestJson("/api/trading/orders", "GET")]).then(([listed, history]) => {
      if (!active) return;
      const rows = (listed.wallets as Wallet[]).filter((wallet) => wallet.verifiedAt && wallet.chain === (provider === "DFLOW" ? "SOLANA" : "EVM"));
      setWallets(rows); setWalletId(rows[0]?.id || ""); setOrders(history.orders); setLoaded(true);
    }).catch((error) => {
      if (!active) return;
      if (error instanceof Error && /sign in/i.test(error.message)) setNeedsAccount(true);
      else setMessage(error instanceof Error ? error.message : "Sign in and link a wallet first.");
    });
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => { active = false; clearInterval(timer); };
  }, [provider]);

  async function refreshOrders(id?: string) {
    setBusy(true);
    try {
      if (id) {
        const result = await requestJson(`/api/trading/orders/${id}/reconcile`, "POST", {});
        setMessage(`Order status: ${result.status}. No replacement was submitted.`);
      }
      const history = await requestJson("/api/trading/orders", "GET");
      setOrders(history.orders);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Order status unavailable"); }
    finally { setBusy(false); }
  }

  async function getQuote() {
    if (unresolved || !adult || !walletId || !/^\d{1,2}(?:\.\d{1,2})?$/.test(amount)) { setMessage("Choose a linked wallet, confirm eligibility and enter a $1–$25 budget."); return; }
    const [whole, cents = ""] = amount.split(".");
    const amountMicros = (BigInt(whole!) * 1_000_000n + BigInt(cents.padEnd(6, "0"))).toString();
    if (BigInt(amountMicros) < 1_000_000n || BigInt(amountMicros) > 25_000_000n) { setMessage("The application budget limit is $1–$25 per order."); return; }
    setBusy(true); setMessage(""); setQuote(null); setConfirmed(false);
    try {
      const requestKey = crypto.randomUUID();
      const result = await requestJson(`/api/trading/${provider.toLowerCase()}/quote`, "POST", { walletId, mappingId, amountMicros, slippageBps: 50, adult: true }, requestKey);
      setKey(requestKey); setQuote(result); setNow(Date.now());
      trackEvent("trade_quote", { provider });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Quote unavailable"); }
    finally { setBusy(false); }
  }

  async function signAndSubmit() {
    if (!quote || expired || !confirmed || !quote.ordersEnabled || !adult || unresolved) return;
    const wallet = wallets.find((wallet) => wallet.id === walletId);
    const account = provider === "DFLOW" ? sol : evm;
    if (!wallet || !account.isConnected || (provider === "DFLOW" ? account.address !== wallet.address : account.address?.toLowerCase() !== wallet.address.toLowerCase())) { setMessage("Connect the exact linked wallet selected for this quote."); await open({ view: "Connect", namespace }); return; }
    setBusy(true); setMessage("");
    try {
      let result;
      if (provider === "POLYMARKET") {
        if (!evmProvider || !quote.signaturePayload) throw new Error("Polymarket signing request unavailable");
        if (await evmProvider.request({ method: "eth_chainId" }) !== "0x89") await evmProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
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
      setQuote(null); setConfirmed(false);
      const history = await requestJson("/api/trading/orders", "GET"); setOrders(history.orders);
    } catch (error) {
      // A lost HTTP response can follow a successful provider submission. Always load durable history.
      setMessage(error instanceof Error ? `${error.message} Check order history before requesting another quote.` : "Submission status unavailable; check order history.");
      setQuote(null);
      try { const history = await requestJson("/api/trading/orders", "GET"); setOrders(history.orders); } catch { /* Keep the warning visible. */ }
    } finally { setBusy(false); }
  }

  if (availability && !availability.ok) {
    return <div className="mt-4 space-y-2 border-t border-brand-border pt-4 text-sm" role="status">
      <p className="font-semibold text-brand-text">In-app trading is not available right now.</p>
      {availability.message ? <p className="text-brand-muted">{availability.message}</p> : null}
      <p><Link href="/predict" className="font-semibold text-brand-primary underline">Make a free pick instead</Link></p>
    </div>;
  }

  if (needsAccount) {
    const next = encodeURIComponent(`/funds?from=${encodeURIComponent(`/games/${gameId}`)}`);
    return <div className="mt-4 space-y-3 rounded-xl border border-brand-primary/40 bg-brand-primary/5 p-4 text-sm">
      <p className="font-semibold text-brand-text">Create your free account to trade this game</p>
      <ol className="list-decimal space-y-1 pl-5 text-brand-muted">
        <li>Sign up with email or Google (about 1 minute)</li>
        <li>Get your free wallet and add USDC, ETH, SOL or BTC</li>
        <li>Come back and buy at the live price</li>
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/auth/sign-up?next=${next}`} onClick={() => trackEvent("cta_trade_signup", { gameId })} className="btn-primary inline-flex min-h-11 items-center justify-center text-sm">Create account</Link>
        <Link href={`/auth/sign-in?next=${next}`} className="btn-secondary inline-flex min-h-11 items-center justify-center text-sm">Sign in</Link>
      </div>
      <p className="text-xs text-brand-muted">21+, eligible regions only. <Link href="/responsible-gaming" className="underline">Responsible gaming</Link></p>
    </div>;
  }

  return <div className="mt-4 space-y-3 border-t border-brand-border pt-4 text-sm" aria-label={`${provider === "DFLOW" ? "dFlow" : "Polymarket"} trade controls`}>
    <p className="text-brand-muted">Non-custodial trading for eligible users. {provider === "DFLOW" ? "Proof/KYC is required. Only validated synchronous routes are supported." : "Uses your Polymarket Deposit Wallet, pUSD balance and existing provider approvals."}</p>
    {provider === "POLYMARKET"
      ? <p><Link href="/funds" className="font-semibold text-brand-primary underline">Add funds or withdraw</Link> · <Link href="/responsible-gaming" className="text-brand-primary underline">Responsible gaming</Link></p>
      : <p><Link href="/settings" className="text-brand-primary underline">Link wallets and complete provider setup</Link> · <Link href="/responsible-gaming" className="text-brand-primary underline">Responsible gaming</Link></p>}
    {provider === "POLYMARKET" && loaded && !wallets.length ? <div className="space-y-2 rounded border border-brand-primary p-3">
      <p className="font-semibold text-brand-text">Set up trading in about a minute</p>
      <p className="text-brand-muted">Sign in with email or Google to get a free wallet, create your Polymarket account and add funds, all on superbowl.gg.</p>
      <Link href="/funds" className="btn-primary inline-flex min-h-11 items-center" onClick={() => trackEvent("funds_cta", { from: "trade_panel" })}>Set up wallet and funds</Link>
    </div> : null}
    {wallets.length === 1 ? <p>Wallet <span className="font-mono">{wallets[0]!.address.slice(0, 8)}…{wallets[0]!.address.slice(-6)}</span></p>
      : wallets.length > 1 ? <label className="block">Verified wallet<select value={walletId} disabled={busy} onChange={(event) => { setWalletId(event.target.value); setQuote(null); }} className="mt-1 block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2"><option value="">Select a linked wallet</option>{wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.address.slice(0, 8)}…{wallet.address.slice(-6)}</option>)}</select></label> : null}
    <div>
      <span className="block">Amount ($1–$25)</span>
      <div className="mt-1 grid grid-cols-4 gap-2">
        {["5", "10", "25"].map((preset) => <button key={preset} type="button" disabled={busy} onClick={() => { setAmount(`${preset}.00`); setQuote(null); }} className={`min-h-11 rounded border text-sm font-semibold ${Number(amount) === Number(preset) ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border"}`}>${preset}</button>)}
        <input type="text" inputMode="decimal" aria-label="Custom amount in dollars" value={amount} disabled={busy} onChange={(event) => { setAmount(event.target.value); setQuote(null); }} className="block min-h-11 w-full rounded border border-brand-border bg-brand-surface px-2" />
      </div>
    </div>
    <label className="flex items-start gap-2"><input type="checkbox" checked={adult} disabled={busy} onChange={(event) => setAdult(event.target.checked)} className="mt-1" /><span>I am at least 21 and legally eligible in my location. Prediction-market positions can lose their full value.</span></label>
    <button type="button" disabled={busy || !walletId || !adult || unresolved} onClick={() => void getQuote()} className="btn-secondary min-h-11">Request fresh quote</button>
    {quote ? <div className="space-y-2 rounded border border-brand-border p-3">
      <p><strong>{quote.quote.outcome}</strong> · budget cap {quote.quote.maximumLoss.toFixed(2)} {quote.quote.currency}</p>
      <p>Minimum shares if filled: {quote.quote.minimumShares.toFixed(6)}{quote.quote.maximumPrice != null ? ` · limit ${(quote.quote.maximumPrice * 100).toFixed(2)}¢` : ""}</p>
      <p>{quote.quote.feeMaximum != null ? `Provider and builder fee upper bound: ${quote.quote.feeMaximum.toFixed(6)} ${quote.quote.currency}, included in the cap.` : `App platform fee: ${quote.quote.platformFee}. ${quote.quote.providerFees}`}</p>
      {quote.quote.maximumNetworkSOL != null ? <p>Separate network and rent loss cap: {quote.quote.maximumNetworkSOL} SOL.</p> : null}
      <p className="text-xs text-brand-muted">Quote expires {new Date(quote.expiresAt).toLocaleTimeString()}. Slippage is capped at 0.5%. A quote is not a guaranteed fill.</p>
      {!quote.ordersEnabled ? <p>Provider orders are not enabled for this rollout.</p> : <>
        <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={busy || expired} className="mt-1" /><span>I reviewed the outcome, fees, price and loss cap and authorize this order.</span></label>
        <button type="button" disabled={busy || expired || !confirmed || !adult || unresolved} onClick={() => void signAndSubmit()} className="btn-primary min-h-11">{expired ? "Quote expired" : "Sign in wallet and submit"}</button>
      </>}
    </div> : null}
    {orders.filter((order) => order.intent.provider === provider && (order.intent.gameId === gameId || ["UNKNOWN", "SUBMITTING", "ACCEPTED", "INCIDENT"].includes(order.status))).slice(0, 5).map((order) => <div key={order.id} className="rounded border border-brand-border p-2"><p>{order.intent.mapping.label} · {order.status}</p><button type="button" disabled={busy} onClick={() => void refreshOrders(order.id)} className="mt-1 text-brand-primary underline">Check order status</button></div>)}
    {unresolved ? <p role="alert">An order is unresolved. Do not submit a replacement; check its status.</p> : null}
    <button type="button" disabled={busy} className="text-brand-primary underline" onClick={() => void refreshOrders()}>Refresh order history</button>
    {message ? <p role="status" className="break-words">{message}{provider === "POLYMARKET" && /balance|approval|funds page/i.test(message) ? <> <Link href="/funds" className="font-semibold text-brand-primary underline">Go to funds</Link></> : null}</p> : null}
  </div>;
}
