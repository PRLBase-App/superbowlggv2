import { getAddress, verifyMessage } from "ethers";
import bs58 from "bs58";
import nacl from "tweetnacl";

export type WalletChain = "EVM" | "SOLANA";

export function normalizeWalletAddress(chain: WalletChain, input: string): string | null {
  try {
    if (chain === "EVM") return getAddress(input).toLowerCase();
    if (chain === "SOLANA" && bs58.decode(input).length === 32) return input;
  } catch { /* invalid address */ }
  return null;
}

export function walletChallengeMessage(input: { chain: WalletChain; address: string; nonce: string; origin: string; issuedAt: Date; expiresAt: Date; chainId?: number }): string {
  const domain = new URL(input.origin).host;
  const address = input.chain === "EVM" ? getAddress(input.address) : input.address;
  const chainName = input.chain === "EVM" ? "Ethereum" : "Solana";
  const chainId = input.chain === "EVM" ? String(input.chainId ?? 137) : "solana:mainnet";
  return `${domain} wants you to sign in with your ${chainName} account:\n${address}\n\nLink this wallet to your existing Superbowl.gg account. This signature does not authorize a trade.\n\nURI: ${input.origin}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${input.nonce}\nIssued At: ${input.issuedAt.toISOString()}\nExpiration Time: ${input.expiresAt.toISOString()}`;
}

export function verifyWalletChallenge(chain: WalletChain, address: string, message: string, signature: string): boolean {
  try {
    if (chain === "EVM") return verifyMessage(message, signature).toLowerCase() === address;
    const bytes = bs58.decode(signature);
    return bytes.length === 64 && nacl.sign.detached.verify(new TextEncoder().encode(message), bytes, bs58.decode(address));
  } catch { return false; }
}

export function sameSiteMutation(request: Request): boolean {
  try {
    const expected = new URL(process.env.APP_URL || request.url).origin;
    return request.headers.get("origin") === expected;
  } catch { return false; }
}
