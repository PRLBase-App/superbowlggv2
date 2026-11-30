"use client";

import { useEffect, useRef, useState } from "react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import type { Provider as SolanaProvider } from "@reown/appkit-adapter-solana/react";
import "@/lib/wallet-appkit";
import bs58 from "bs58";

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };
type TradingStatus = { providers: { polymarket: { quoteFlagEnabled: boolean; serverAvailability: { status: string }; message: string }; dflow: { message: string } } };

async function requestJson(path: string, method: string, body?: unknown) {
  const response = await fetch(path, { method, credentials: "same-origin", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, ...(method !== "GET" ? { body: JSON.stringify(body ?? {}) } : {}) });
  const result = await response.json();
  if (!response.ok) throw new Error(String(result.error || "Wallet request failed"));
  return result;
}

export function WalletLinker({ initialWallets, initialDflowStatuses, initialPolymarketStatuses = {} }: { initialWallets: WalletRow[]; initialDflowStatuses: Record<string, string>; initialPolymarketStatuses?: Record<string, string> }) {
  const [wallets, setWallets] = useState(initialWallets);
  const [dflowStatuses, setDflowStatuses] = useState(initialDflowStatuses);
  const [polymarketStatuses, setPolymarketStatuses] = useState(initialPolymarketStatuses);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [tradingStatus, setTradingStatus] = useState<TradingStatus | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const proofReturn = useRef<{ walletId: string; request: Promise<{ status: string }> } | null>(null);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const sol = useAppKitAccount({ namespace: "solana" });
  const { walletProvider: evmProvider } = useAppKitProvider<{ request(args: { method: string; params?: unknown[] }): Promise<string> }>("eip155");
  const { walletProvider: solProvider } = useAppKitProvider<SolanaProvider>("solana");

  useEffect(() => {
    let active = true;
    requestJson("/api/trading/status", "GET").then((result: TradingStatus) => {
      if (active) setTradingStatus(result);
    }).catch(() => { if (active) setStatusUnavailable(true); });
    return () => { active = false; };
  }, []);
  const polymarketAvailable = tradingStatus?.providers.polymarket.quoteFlagEnabled && tradingStatus.providers.polymarket.serverAvailability.status === "ALLOWED";

  useEffect(() => {
    if (!proofReturn.current) {
      const url = new URL(window.location.href);
      if (url.searchParams.get("proof") !== "return") return;
      const id = url.searchParams.get("wallet");
      url.searchParams.delete("proof"); url.searchParams.delete("wallet");
      window.history.replaceState(window.history.state, "", url);
      // A callback marker is only a request to re-check, never verification evidence.
      if (!id || !initialWallets.some((wallet) => wallet.id === id && wallet.chain === "SOLANA" && wallet.verifiedAt)) return;
      // Retain one in-flight read across Strict Mode effect replays, not two POSTs.
      proofReturn.current = { walletId: id, request: requestJson("/api/trading/dflow/proof", "POST", { walletId: id, refresh: true }) };
    }
    const { walletId: id, request } = proofReturn.current;
    let active = true;
    setBusy(true);
    request.then((result) => {
      if (!active) return;
      setDflowStatuses((current) => ({ ...current, [id]: result.status }));
      setMessage(result.status === "VERIFIED" ? "dFlow confirmed this wallet's Proof/KYC. Separate location and order eligibility still apply." : "dFlow has not verified this wallet. Trading remains blocked.");
    }).catch(() => {
      if (active) { setDflowStatuses((current) => ({ ...current, [id]: "UNKNOWN" })); setMessage("Proof status is unavailable; trading remains blocked. Please check status again."); }
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [initialWallets]);

  async function link(chain: "EVM" | "SOLANA") {
    const account = chain === "EVM" ? evm : sol;
    if (!account.isConnected || !account.address) {
      await open({ view: "Connect", namespace: chain === "EVM" ? "eip155" : "solana" });
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      let chainId: number | undefined;
      if (chain === "EVM") {
        if (!evmProvider) throw new Error("EVM wallet provider unavailable");
        chainId = Number.parseInt(await evmProvider.request({ method: "eth_chainId" }), 16);
      }
      const challenge = await requestJson("/api/wallets", "POST", { chain, address: account.address, chainId });
      let signature: string;
      if (chain === "EVM") {
        signature = await evmProvider.request({ method: "personal_sign", params: [challenge.message, account.address] });
      } else {
        if (!solProvider) throw new Error("Solana wallet provider unavailable");
        signature = bs58.encode(await solProvider.signMessage(new TextEncoder().encode(challenge.message)));
      }
      await requestJson("/api/wallets", "PATCH", { challengeId: challenge.challengeId, signature });
      const listed = await requestJson("/api/wallets", "GET");
      setWallets(listed.wallets);
      setMessage(`${chain === "EVM" ? "EVM" : "Solana"} wallet verified and linked.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Wallet verification failed"); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    setBusy(true);
    setMessage("");
    try {
      await requestJson(`/api/wallets/${id}`, "DELETE");
      setWallets((current) => current.filter((wallet) => wallet.id !== id));
      setMessage("Wallet link revoked. Any provider connection was also revoked on Superbowl.gg.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Revocation failed"); }
    finally { setBusy(false); }
  }

  async function checkDflowProof(walletId: string) {
    setBusy(true);
    setMessage("");
    try {
      const result = await requestJson("/api/trading/dflow/proof", "POST", { walletId, refresh: true });
      setDflowStatuses((current) => ({ ...current, [walletId]: result.status }));
      setMessage(result.status === "VERIFIED" ? "dFlow Proof verified this wallet. Trading still requires separate eligibility and order activation." : "dFlow Proof has not verified this wallet. Trading remains unavailable.");
    } catch (error) { setDflowStatuses((current) => ({ ...current, [walletId]: "UNKNOWN" })); setMessage(error instanceof Error ? error.message : "Proof status unavailable; trading remains blocked"); }
    finally { setBusy(false); }
  }

  async function connectPolymarket(wallet: WalletRow) {
    if (!polymarketAvailable) { setMessage(tradingStatus?.providers.polymarket.message || "Trading availability has not been verified."); return; }
    if (!adult) { setMessage("Confirm age and legal eligibility first."); return; }
    if (!evm.isConnected || evm.address?.toLowerCase() !== wallet.address.toLowerCase() || !evmProvider) { setMessage("Connect the same verified EVM wallet first."); return; }
    setBusy(true);
    setMessage("");
    try {
      if (await evmProvider.request({ method: "eth_chainId" }) !== "0x89") await evmProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
      const challenge = await requestJson("/api/trading/polymarket/connect", "POST", { walletId: wallet.id, adult: true });
      const signature = await evmProvider.request({ method: "eth_signTypedData_v4", params: [wallet.address, JSON.stringify(challenge.payload)] });
      const result = await requestJson("/api/trading/polymarket/connect", "PATCH", { walletId: wallet.id, adult: true, authorizeDepositWallet: true, challengeId: challenge.challengeId, signature });
      setPolymarketStatuses((current) => ({ ...current, [wallet.id]: "CONNECTED" }));
      setMessage(`Polymarket connected. Deposit Wallet: ${result.depositWallet}. This does not fund the wallet or place an order.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Polymarket connection unavailable"); }
    finally { setBusy(false); }
  }

  async function revokePolymarket(walletId: string) {
    setBusy(true);
    try {
      await requestJson("/api/trading/polymarket/connect", "DELETE", { walletId });
      setPolymarketStatuses((current) => ({ ...current, [walletId]: "REVOKED" }));
      setMessage("Polymarket API credentials revoked at the provider and removed from Superbowl.gg.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Provider revocation failed; your local wallet link can still be revoked."); }
    finally { setBusy(false); }
  }

  async function startDflowProof(wallet: WalletRow) {
    if (sol.address !== wallet.address || !sol.isConnected || !solProvider) { setMessage("Connect the same Solana wallet before starting Proof."); return; }
    if (window.location.protocol !== "https:") { setMessage("Proof requires an HTTPS return URL."); return; }
    setBusy(true);
    try {
      const timestamp = Date.now();
      const signature = bs58.encode(await solProvider.signMessage(new TextEncoder().encode(`Proof KYC verification: ${timestamp}`)));
      const url = new URL("https://dflow.net/proof");
      url.searchParams.set("wallet", wallet.address);
      url.searchParams.set("signature", signature);
      url.searchParams.set("timestamp", String(timestamp));
      const callback = new URL("/settings", window.location.origin);
      callback.searchParams.set("proof", "return"); callback.searchParams.set("wallet", wallet.id);
      url.searchParams.set("redirect_uri", callback.toString());
      window.location.assign(url.toString());
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start Proof"); setBusy(false); }
  }

  return <section className="card space-y-4" aria-label="Connected wallets">
    <div><h2 className="font-display text-xl font-semibold">Connected wallets</h2><p className="mt-1 text-sm text-brand-muted">Verify wallet ownership with a one-time signature. Your private keys never leave your wallet. Linking does not enable trading. Revoking or unlinking does not cancel submitted orders; review pending positions with the provider.</p></div>
    <div className="space-y-1 rounded-lg border border-brand-border p-3 text-sm" aria-label="Trading availability">
      <p>{tradingStatus?.providers.polymarket.message || (statusUnavailable ? "Trading availability is unavailable; new provider connections remain blocked." : "Checking trading availability…")}</p>
      {tradingStatus ? <p>{tradingStatus.providers.dflow.message}</p> : null}
      <p className="text-xs text-brand-muted">Availability checks do not verify your identity or location and never authorize an order.</p>
    </div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} disabled={busy} className="mt-1" /><span>I am at least 21 and legally eligible in my location. Connecting Polymarket authorizes API authentication and creation of my deterministic Deposit Wallet if needed, not a deposit or trade.</span></label>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void link("EVM")} className="btn-secondary min-h-11">{evm.isConnected ? "Verify EVM wallet" : "Connect EVM wallet"}</button>
      <button type="button" disabled={busy} onClick={() => void link("SOLANA")} className="btn-secondary min-h-11">{sol.isConnected ? "Verify Solana wallet" : "Connect Solana wallet"}</button>
    </div>
    <div className="space-y-2">{wallets.length ? wallets.map((wallet) => <div key={wallet.id} className="rounded-lg border border-brand-border p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span><strong>{wallet.chain}</strong> · <span className="break-all font-mono text-xs">{wallet.address}</span></span><button type="button" disabled={busy} onClick={() => void revoke(wallet.id)} className="text-brand-primary underline">Revoke</button></div>{wallet.chain === "SOLANA" ? <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><span>dFlow Proof: {dflowStatuses[wallet.id] === "VERIFIED" ? "Verified" : "Not verified"}</span><button type="button" disabled={busy} onClick={() => void checkDflowProof(wallet.id)} className="text-brand-primary underline">Check status</button><button type="button" disabled={busy} onClick={() => void startDflowProof(wallet)} className="text-brand-primary underline">Start Proof at dFlow ↗</button></div> : null}</div>) : <p className="text-sm text-brand-muted">No wallet linked yet.</p>}</div>
    {wallets.filter((wallet) => wallet.chain === "EVM").map((wallet) => <div key={`poly-${wallet.id}`} className="rounded-lg border border-brand-border p-3 text-sm"><p>Polymarket · {wallet.address.slice(0, 8)}… · {polymarketStatuses[wallet.id] === "CONNECTED" ? "Connected" : "Not connected"}</p><div className="mt-2 flex flex-wrap gap-3"><button type="button" disabled={busy || !adult || !polymarketAvailable} className="text-brand-primary underline" onClick={() => void connectPolymarket(wallet)}>Connect Polymarket</button>{polymarketStatuses[wallet.id] === "CONNECTED" ? <button type="button" disabled={busy} className="text-brand-primary underline" onClick={() => void revokePolymarket(wallet.id)}>Revoke provider credentials</button> : null}<a href="https://polymarket.com" target="_blank" rel="noopener noreferrer" className="text-brand-primary underline">Funding and approvals at Polymarket ↗</a></div></div>)}
    {message ? <p role="status" className="text-sm text-brand-muted">{message}</p> : null}
  </section>;
}
