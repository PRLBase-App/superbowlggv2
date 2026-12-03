import { randomBytes } from "node:crypto";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { prisma } from "@sbgg/db";
import { z } from "zod";

const CHALLENGE_PREFIX = "wallet-auth:";
const CHALLENGE_TTL_MS = 5 * 60_000;
const CHALLENGE_WINDOW_MS = 10 * 60_000;
const MAX_CHALLENGES_PER_WINDOW = 10;

const challengeBody = z.object({
  address: z.string().trim().min(40).max(64),
  chainId: z.number().int().optional(),
}).strict();

const verifyBody = z.object({
  challengeId: z.string().min(10).max(100),
  signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/),
}).strict();

export interface WalletLoginOptions {
  /** Application origin used to bind the SIWE message, e.g. https://superbowl.gg */
  origin: string;
  /** Returns normalized lowercase address and checksummed display address, or null if invalid. */
  normalizeEvmAddress: (input: string) => { normalized: string; checksum: string } | null;
  /** Cryptographically verifies an EIP-191 personal_sign signature against the normalized lowercase address. */
  verifyEvmSignature: (normalizedAddress: string, message: string, signature: string) => boolean;
}

export function walletSignInMessage(input: {
  checksumAddress: string;
  origin: string;
  nonce: string;
  chainId: number;
  issuedAt: Date;
  expiresAt: Date;
}): string {
  const domain = new URL(input.origin).host;
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    input.checksumAddress,
    "",
    "Sign in to Superbowl.gg and link this wallet. This signature is free and does not authorize a trade.",
    "",
    `URI: ${input.origin}`,
    "Version: 1",
    `Chain ID: ${input.chainId}`,
    `Nonce: ${input.nonce}`,
    `Issued At: ${input.issuedAt.toISOString()}`,
    `Expiration Time: ${input.expiresAt.toISOString()}`,
  ].join("\n");
}

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

async function isWalletConnectEnabled(): Promise<boolean> {
  const flag = await prisma.featureFlag.findUnique({ where: { key: "wallet.connect" }, select: { enabled: true } });
  return flag?.enabled === true;
}

/**
 * Better Auth plugin for 1-step Sign-In With Ethereum (SIWE) + verified EVM wallet linking.
 * Works with Reown AppKit embedded wallets (email/Google/Apple/X) and external wallets (MetaMask/WalletConnect).
 */
export function walletLogin(options: WalletLoginOptions) {
  return {
    id: "wallet-login",
    endpoints: {
      walletChallenge: createAuthEndpoint("/sign-in/wallet/challenge", {
        method: "POST",
        body: challengeBody,
      }, async (context) => {
        if (!await isWalletConnectEnabled()) {
          throw new APIError("SERVICE_UNAVAILABLE", { message: "Wallet sign-in is currently unavailable." });
        }

        const parsedAddress = options.normalizeEvmAddress(context.body.address);
        const chainId = context.body.chainId ?? 137;
        if (!parsedAddress || ![1, 137].includes(chainId)) {
          throw new APIError("BAD_REQUEST", { message: "Unsupported wallet address or network." });
        }

        const now = new Date();
        const identifierPrefix = `${CHALLENGE_PREFIX}${parsedAddress.normalized}:`;
        const recentCount = await prisma.verificationToken.count({
          where: {
            identifier: { startsWith: identifierPrefix },
            createdAt: { gt: new Date(now.getTime() - CHALLENGE_WINDOW_MS) },
          },
        });
        if (recentCount >= MAX_CHALLENGES_PER_WINDOW) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many sign-in attempts. Please wait a few minutes." });
        }

        const nonce = randomBytes(18).toString("hex");
        const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);
        const message = walletSignInMessage({
          checksumAddress: parsedAddress.checksum,
          origin: options.origin,
          nonce,
          chainId,
          issuedAt: now,
          expiresAt,
        });

        const record = await prisma.verificationToken.create({
          data: {
            identifier: `${identifierPrefix}${nonce}`,
            value: JSON.stringify({
              address: parsedAddress.normalized,
              checksum: parsedAddress.checksum,
              message,
              chainId,
            }),
            expiresAt,
          },
        });

        return context.json({
          challengeId: record.id,
          message,
          expiresAt: expiresAt.toISOString(),
        });
      }),

      walletVerify: createAuthEndpoint("/sign-in/wallet/verify", {
        method: "POST",
        body: verifyBody,
      }, async (context) => {
        if (!await isWalletConnectEnabled()) {
          throw new APIError("SERVICE_UNAVAILABLE", { message: "Wallet sign-in is currently unavailable." });
        }

        const now = new Date();
        const token = await prisma.verificationToken.findUnique({ where: { id: context.body.challengeId } });
        if (!token || !token.identifier.startsWith(CHALLENGE_PREFIX) || token.expiresAt <= now) {
          throw new APIError("CONFLICT", { message: "Sign-in challenge expired or already used. Please try again." });
        }

        // Consume single-use challenge atomically before verifying or mutating accounts.
        const consumed = await prisma.verificationToken.deleteMany({
          where: { id: token.id, expiresAt: { gt: now } },
        });
        if (consumed.count !== 1) {
          throw new APIError("CONFLICT", { message: "Sign-in challenge already used. Please try again." });
        }

        let payload: { address?: string; checksum?: string; message?: string };
        try {
          payload = JSON.parse(token.value) as { address?: string; checksum?: string; message?: string };
        } catch {
          throw new APIError("BAD_REQUEST", { message: "Invalid sign-in challenge." });
        }

        const address = payload.address;
        const message = payload.message;
        if (!address || !message || !options.verifyEvmSignature(address, message, context.body.signature)) {
          throw new APIError("UNAUTHORIZED", { message: "Wallet signature could not be verified." });
        }

        const displayName = `Wallet ${shortAddress(payload.checksum ?? address)}`;
        const email = `wallet-${address.slice(2)}@auth.superbowl.gg`;

        const resolved = await prisma.$transaction(async (tx) => {
          const existingWallet = await tx.connectedWallet.findUnique({
            where: { chain_address: { chain: "EVM", address } },
            include: { user: true },
          });

          if (existingWallet) {
            if (existingWallet.revokedAt) {
              throw new APIError("FORBIDDEN", {
                message: "This wallet was previously unlinked. Sign in with your email or Google account to re-link it.",
              });
            }
            if (existingWallet.user.status !== "ACTIVE" || !existingWallet.user.emailVerified) {
              throw new APIError("FORBIDDEN", { message: "This account is not active." });
            }
            const wallet = existingWallet.verifiedAt
              ? existingWallet
              : await tx.connectedWallet.update({
                  where: { id: existingWallet.id },
                  data: { verifiedAt: now },
                });
            return { user: existingWallet.user, wallet, isNewUser: false };
          }

          const linkedAccount = await tx.account.findFirst({
            where: { providerId: "wallet", accountId: address },
            include: { user: true },
          });

          if (linkedAccount) {
            if (linkedAccount.user.status !== "ACTIVE" || !linkedAccount.user.emailVerified) {
              throw new APIError("FORBIDDEN", { message: "This account is not active." });
            }
            const wallet = await tx.connectedWallet.create({
              data: { userId: linkedAccount.userId, chain: "EVM", address, verifiedAt: now },
            });
            return { user: linkedAccount.user, wallet, isNewUser: false };
          }

          const existingByEmail = await tx.user.findUnique({ where: { email } });
          if (existingByEmail && existingByEmail.status !== "ACTIVE") {
            throw new APIError("FORBIDDEN", { message: "This account is not active." });
          }

          const user = existingByEmail ?? await tx.user.create({
            data: {
              email,
              emailVerified: true,
              name: displayName,
              status: "ACTIVE",
            },
          });

          await tx.account.create({
            data: {
              userId: user.id,
              providerId: "wallet",
              accountId: address,
            },
          });

          const wallet = await tx.connectedWallet.create({
            data: {
              userId: user.id,
              chain: "EVM",
              address,
              verifiedAt: now,
            },
          });

          return { user, wallet, isNewUser: !existingByEmail };
        });

        const session = await context.context.internalAdapter.createSession(resolved.user.id);
        if (!session) {
          throw new APIError("INTERNAL_SERVER_ERROR", { message: "A session could not be created." });
        }
        await setSessionCookie(context, {
          session,
          user: { ...resolved.user, name: resolved.user.name ?? displayName },
        });

        return context.json({
          ok: true,
          userId: resolved.user.id,
          walletId: resolved.wallet.id,
          address,
          isNewUser: resolved.isNewUser,
        });
      }),
    },
  };
}
