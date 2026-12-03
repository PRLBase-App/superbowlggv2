"use client";

export type EvmWalletProvider = {
  request(args: { method: string; params?: unknown[] }): Promise<string>;
};

export interface WalletSignInResult {
  ok: true;
  userId: string;
  walletId: string;
  address: string;
  isNewUser: boolean;
}

const ADULT_STORAGE_KEY = "sbgg.tradeAdultConfirmed";

export function readAdultConfirmed(): boolean {
  try {
    return window.localStorage.getItem(ADULT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeAdultConfirmed(confirmed: boolean): void {
  try {
    if (confirmed) window.localStorage.setItem(ADULT_STORAGE_KEY, "1");
    else window.localStorage.removeItem(ADULT_STORAGE_KEY);
  } catch {
    // Storage may be unavailable in private browsing modes.
  }
}

async function resolveSupportedChainId(provider: EvmWalletProvider): Promise<1 | 137> {
  try {
    const raw = await provider.request({ method: "eth_chainId" });
    if (raw === "0x89") return 137;
    if (raw === "0x1") return 1;
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
    return 137;
  } catch {
    // Allow signing on Polygon chainId metadata even if the wallet declined an automatic network switch.
    return 137;
  }
}

/**
 * Authenticates the user with Better Auth AND links/verifies their EVM wallet in one free signature,
 * then idempotently initializes their profile and welcome balance.
 */
export async function signInWithEvmWallet(
  provider: EvmWalletProvider,
  address: string,
  referralCode?: string,
): Promise<WalletSignInResult> {
  const chainId = await resolveSupportedChainId(provider);

  const challengeRes = await fetch("/api/auth/sign-in/wallet/challenge", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, chainId }),
  });
  const challenge = (await challengeRes.json().catch(() => ({}))) as {
    challengeId?: string;
    message?: string;
    error?: string;
  };
  if (!challengeRes.ok || !challenge.challengeId || !challenge.message) {
    throw new Error(challenge.message || challenge.error || "Could not start wallet sign-in.");
  }

  const signature = await provider.request({
    method: "personal_sign",
    params: [challenge.message, address],
  });

  const verifyRes = await fetch("/api/auth/sign-in/wallet/verify", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: challenge.challengeId, signature }),
  });
  const verified = (await verifyRes.json().catch(() => ({}))) as Partial<WalletSignInResult> & {
    error?: string;
    message?: string;
  };
  if (!verifyRes.ok || !verified.ok || !verified.walletId || !verified.userId || !verified.address) {
    throw new Error(verified.message || verified.error || "Wallet sign-in could not be verified.");
  }

  // Ensure profile, referral code and welcome coins exist right away without a bounce page.
  await fetch("/api/onboarding", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(referralCode ? { ref: referralCode } : {}),
  }).catch(() => undefined);

  return {
    ok: true,
    userId: verified.userId,
    walletId: verified.walletId,
    address: verified.address,
    isNewUser: Boolean(verified.isNewUser),
  };
}
