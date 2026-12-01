/** Reviewed Polymarket bridge withdrawal destinations (stablecoins only). Shared by server validation and the funds UI. */
export type AddressFamily = "evm" | "svm" | "tron";

export const WITHDRAW_DESTINATIONS = [
  { id: "polygon-usdc", label: "USDC on Polygon", chainId: "137", token: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", family: "evm" },
  { id: "ethereum-usdc", label: "USDC on Ethereum", chainId: "1", token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", family: "evm" },
  { id: "base-usdc", label: "USDC on Base", chainId: "8453", token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", family: "evm" },
  { id: "arbitrum-usdc", label: "USDC on Arbitrum", chainId: "42161", token: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", family: "evm" },
  { id: "optimism-usdc", label: "USDC on Optimism", chainId: "10", token: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", family: "evm" },
  { id: "solana-usdc", label: "USDC on Solana", chainId: "1151111081099710", token: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", family: "svm" },
  { id: "tron-usdt", label: "USDT on Tron", chainId: "728126428", token: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", family: "tron" },
] as const satisfies ReadonlyArray<{ id: string; label: string; chainId: string; token: string; family: AddressFamily }>;

export type WithdrawDestination = (typeof WITHDRAW_DESTINATIONS)[number];

const RECIPIENT: Record<AddressFamily, RegExp> = {
  evm: /^0x[0-9a-fA-F]{40}$/,
  svm: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  tron: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
};

export function validRecipient(family: AddressFamily, recipient: string): boolean {
  return RECIPIENT[family].test(recipient.trim());
}
