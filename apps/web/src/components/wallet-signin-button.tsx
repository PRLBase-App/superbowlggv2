"use client";

import { useState } from "react";
import { useAppKit, useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import { Loader2, Wallet } from "lucide-react";
import "@/lib/wallet-appkit";
import { signInWithEvmWallet, type EvmWalletProvider } from "@/lib/wallet-auth-client";
import { trackEvent } from "@/lib/pick-store";

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * 1-step Wallet / Email / Google sign-in button powered by Reown AppKit + Better Auth SIWE.
 * Signs the user into superbowl.gg and verifies their EVM wallet in a single free signature.
 */
export function WalletSignInButton({
  returnTo,
  referralCode,
  onError,
}: {
  returnTo: string;
  referralCode?: string;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const { open } = useAppKit();
  const evm = useAppKitAccount({ namespace: "eip155" });
  const { walletProvider } = useAppKitProvider<EvmWalletProvider>("eip155");

  async function handleClick() {
    onError("");
    if (!evm.isConnected || !evm.address) {
      await open({ view: "Connect", namespace: "eip155" });
      return;
    }
    if (!walletProvider) {
      onError("Wallet is still initializing. Please try again in a moment.");
      return;
    }
    setBusy(true);
    try {
      const result = await signInWithEvmWallet(walletProvider, evm.address, referralCode);
      trackEvent(result.isNewUser ? "sign_up" : "sign_in", { method: "wallet" });
      window.location.assign(returnTo);
    } catch (caught) {
      onError(caught instanceof Error ? caught.message : "Wallet sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={busy}
      className="btn-primary min-h-12 w-full justify-center gap-2"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wallet className="h-4 w-4" aria-hidden="true" />}
      <span>
        {busy
          ? "Signing in with wallet…"
          : evm.isConnected && evm.address
            ? `Sign in with ${short(evm.address)} (1 free signature)`
            : "Continue with Wallet (Polymarket ready)"}
      </span>
    </button>
  );
}
