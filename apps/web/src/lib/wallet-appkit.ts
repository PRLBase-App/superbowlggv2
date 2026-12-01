"use client";

import { createAppKit } from "@reown/appkit/react";
import { EthersAdapter } from "@reown/appkit-adapter-ethers";
import { SolanaAdapter } from "@reown/appkit-adapter-solana";
import { mainnet, polygon, solana } from "@reown/appkit/networks";

const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;
if (projectId) createAppKit({
  adapters: [new EthersAdapter(), new SolanaAdapter()], networks: [mainnet, polygon, solana], defaultNetwork: polygon,
  projectId, metadata: { name: "Superbowl.gg", description: "NFL games, analysis and prediction markets", url: process.env.NEXT_PUBLIC_APP_URL || "https://superbowl.gg", icons: [] },
  // Email/social sign-in creates a Reown embedded wallet. It must be a plain EOA: Polymarket Deposit Wallets
  // need an ECDSA owner signature (a smart account's ERC-1271 signature would not verify).
  features: { swaps: false, onramp: false, email: true, socials: ["google", "apple", "x"], emailShowWallets: true },
  defaultAccountTypes: { eip155: "eoa" },
});
