-- Season-long prediction markets mapped to teams (indicative prices).
CREATE TABLE "FuturesMarket" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'POLYMARKET',
    "kind" TEXT NOT NULL,
    "scope" TEXT,
    "eventSlug" TEXT NOT NULL,
    "eventTitle" TEXT NOT NULL,
    "marketId" TEXT NOT NULL,
    "conditionId" TEXT NOT NULL,
    "marketSlug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "teamId" TEXT,
    "yesPrice" DOUBLE PRECISION NOT NULL,
    "volume" DOUBLE PRECISION,
    "url" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FuturesMarket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FuturesMarket_provider_conditionId_key" ON "FuturesMarket"("provider", "conditionId");
CREATE INDEX "FuturesMarket_teamId_kind_idx" ON "FuturesMarket"("teamId", "kind");
CREATE INDEX "FuturesMarket_kind_scope_idx" ON "FuturesMarket"("kind", "scope");
ALTER TABLE "FuturesMarket" ADD CONSTRAINT "FuturesMarket_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
