"use client";

import { useState } from "react";
import { createAppKit, useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import { EthersAdapter } from "@reown/appkit-adapter-ethers";
import { SolanaAdapter, type Provider as SolanaProvider } from "@reown/appkit-adapter-solana/react";
import { mainnet, polygon, solana } from "@reown/appkit/networks";
import bs58 from "bs58";

const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;
if (projectId) {
  createAppKit({
    adapters: [new EthersAdapter(), new SolanaAdapter()],
    networks: [mainnet, polygon, solana],
    defaultNetwork: polygon,
    projectId,
    metadata: { name: "Superbowl.gg", description: "NFL games, analysis and prediction markets", url: process.env.NEXT_PUBLIC_APP_URL || "https://superbowl.gg", icons: [] },
    features: { swaps: false, onramp: false },
  });
}

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };

async function requestJson(path: string, method: string, body?: unknown) {
  const response = await fetch(path, { method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (!response.ok) throw new Error(String(result.error || "Wallet request failed"));
  return result;
}

export function WalletLinker({ initialWallets, initialDflowStatuses }: { initialWallets: WalletRow[]; initialDflowStatuses: Record<string, string> }) {
  const [wallets, setWallets] = useState(initialWallets);
  const [dflowStatuses, setDflowStatuses] = useState(initialDflowStatuses);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const sol = useAppKitAccount({ namespace: "solana" });
  const { walletProvider: evmProvider } = useAppKitProvider<{ request(args: { method: string; params?: unknown[] }): Promise<string> }>("eip155");
  const { walletProvider: solProvider } = useAppKitProvider<SolanaProvider>("solana");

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
      const result = await requestJson("/api/trading/dflow/proof", "POST", { walletId });
      setDflowStatuses((current) => ({ ...current, [walletId]: result.status }));
      setMessage(result.status === "VERIFIED" ? "dFlow Proof verified this wallet. Trading still requires separate eligibility and order activation." : "dFlow Proof has not verified this wallet. Trading remains unavailable.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Proof status unavailable"); }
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
      url.searchParams.set("redirect_uri", `${window.location.origin}/settings`);
      window.location.assign(url.toString());
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start Proof"); setBusy(false); }
  }

  return <section className="card space-y-4" aria-label="Connected wallets">
    <div><h2 className="font-display text-xl font-semibold">Connected wallets</h2><p className="mt-1 text-sm text-brand-muted">Verify wallet ownership with a one-time signature. Your private keys never leave your wallet. Linking does not enable trading.</p></div>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void link("EVM")} className="btn-secondary min-h-11">{evm.isConnected ? "Verify EVM wallet" : "Connect EVM wallet"}</button>
      <button type="button" disabled={busy} onClick={() => void link("SOLANA")} className="btn-secondary min-h-11">{sol.isConnected ? "Verify Solana wallet" : "Connect Solana wallet"}</button>
    </div>
    <div className="space-y-2">{wallets.length ? wallets.map((wallet) => <div key={wallet.id} className="rounded-lg border border-brand-border p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span><strong>{wallet.chain}</strong> · <span className="break-all font-mono text-xs">{wallet.address}</span></span><button type="button" disabled={busy} onClick={() => void revoke(wallet.id)} className="text-brand-primary underline">Revoke</button></div>{wallet.chain === "SOLANA" ? <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><span>dFlow Proof: {dflowStatuses[wallet.id] === "VERIFIED" ? "Verified" : "Not verified"}</span><button type="button" disabled={busy} onClick={() => void checkDflowProof(wallet.id)} className="text-brand-primary underline">Check status</button><button type="button" disabled={busy} onClick={() => void startDflowProof(wallet)} className="text-brand-primary underline">Start Proof at dFlow ↗</button></div> : null}</div>) : <p className="text-sm text-brand-muted">No wallet linked yet.</p>}</div>
    {message ? <p role="status" className="text-sm text-brand-muted">{message}</p> : null}
  </section>;
}
