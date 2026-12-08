import { PrismaClient, type Prisma } from "@prisma/client";

/**
 * Pinned to the default client type on purpose. Inferring a second PrismaClient instantiation from the options and
 * combining it with the cached global made TypeScript compare two full client types on every typecheck (about a
 * minute per program).
 */
const options: Prisma.PrismaClientOptions = {
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
};

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.prisma ?? new PrismaClient<Prisma.PrismaClientOptions>(options);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export * from "@prisma/client";
