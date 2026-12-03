import { getAddress } from "ethers";
import { createAuth, walletLogin } from "@sbgg/auth";
import { env } from "@sbgg/core";
import { toNextJsHandler } from "better-auth/next-js";
import { normalizeWalletAddress, verifyWalletChallenge } from "@/lib/wallet-link";

const configuration = env();

const routeAuth = createAuth([
  walletLogin({
    origin: new URL(configuration.APP_URL).origin,
    normalizeEvmAddress(input) {
      const normalized = normalizeWalletAddress("EVM", input);
      if (!normalized) return null;
      return { normalized, checksum: getAddress(normalized) };
    },
    verifyEvmSignature(normalizedAddress, message, signature) {
      return verifyWalletChallenge("EVM", normalizedAddress, message, signature);
    },
  }),
]);

export const { GET, POST } = toNextJsHandler(routeAuth);
