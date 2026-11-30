-- Additive only. Existing order rows are preserved; submit uses a TradeIntent CAS.
CREATE TABLE "TradingRequestAudit" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TradingRequestAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TradingRequestAudit_userId_scope_createdAt_idx" ON "TradingRequestAudit"("userId", "scope", "createdAt");
CREATE INDEX "TradingRequestAudit_createdAt_idx" ON "TradingRequestAudit"("createdAt");
ALTER TABLE "ExternalOrder" ADD COLUMN "lastCheckedAt" TIMESTAMP(3);
CREATE INDEX "ExternalOrder_status_lastCheckedAt_idx" ON "ExternalOrder"("status", "lastCheckedAt");
