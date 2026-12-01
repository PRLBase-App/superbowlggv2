-- User-signed Polymarket Deposit Wallet operations (trading approvals, bridge withdrawals). No server-held keys.
CREATE TABLE "FundsOperation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_SIGNATURE',
    "amountMicros" TEXT,
    "destination" JSONB,
    "bridgeAddress" TEXT,
    "transactionHash" TEXT,
    "transactionId" TEXT,
    "bridgeStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FundsOperation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FundsOperation_userId_createdAt_idx" ON "FundsOperation"("userId", "createdAt");
ALTER TABLE "FundsOperation" ADD CONSTRAINT "FundsOperation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
