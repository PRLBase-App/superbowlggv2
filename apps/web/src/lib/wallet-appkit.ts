"use client";

import { createAppKit } from "@reown/appkit/react";
import { EthersAdapter } from "@reown/appkit-adapter-ethers";
import { SolanaAdapter } from "@reown/appkit-adapter-solana";
import { mainnet, polygon, solana } from "@reown/appkit/networks";

const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;
if (projectId) createAppKit({
  adapters: [new EthersAdapter(), new SolanaAdapter()], networks: [mainnet, polygon, solana], defaultNetwork: polygon,
  projectId, metadata: { name: "Superbowl.gg", description: "NFL games, analysis and prediction markets", url: process.env.NEXT_PUBLIC_APP_URL || "https://superbowl.gg", icons: [] },
  features: { swaps: false, onramp: false },
});
