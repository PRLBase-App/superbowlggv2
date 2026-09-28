-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "draftPick" INTEGER,
ADD COLUMN     "draftRound" INTEGER,
ADD COLUMN     "draftYear" INTEGER,
ADD COLUMN     "experienceYears" INTEGER;

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "finalObservedAt" TIMESTAMP(3),
ADD COLUMN     "liveSource" TEXT;

-- AlterTable
ALTER TABLE "GameEvent" ADD COLUMN     "correctedAt" TIMESTAMP(3),
ADD COLUMN     "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "providerUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sequence" INTEGER;

-- AlterTable
ALTER TABLE "PlayerGameStats" ADD COLUMN     "assistTackles" INTEGER,
ADD COLUMN     "attempts" INTEGER,
ADD COLUMN     "carries" INTEGER,
ADD COLUMN     "completions" INTEGER,
ADD COLUMN     "defensiveInterceptions" INTEGER,
ADD COLUMN     "extraPointAttempts" INTEGER,
ADD COLUMN     "extraPointsMade" INTEGER,
ADD COLUMN     "fieldGoalAttempts" INTEGER,
ADD COLUMN     "fieldGoalLongest" INTEGER,
ADD COLUMN     "fieldGoalsMade" INTEGER,
ADD COLUMN     "forcedFumbles" INTEGER,
ADD COLUMN     "fumbles" INTEGER,
ADD COLUMN     "kickReturnYards" INTEGER,
ADD COLUMN     "kickReturns" INTEGER,
ADD COLUMN     "passesDefended" INTEGER,
ADD COLUMN     "passingFirstDowns" INTEGER,
ADD COLUMN     "passingSacks" INTEGER,
ADD COLUMN     "puntLongest" INTEGER,
ADD COLUMN     "puntReturnYards" INTEGER,
ADD COLUMN     "puntReturns" INTEGER,
ADD COLUMN     "puntYards" INTEGER,
ADD COLUMN     "punts" INTEGER,
ADD COLUMN     "receivingFirstDowns" INTEGER,
ADD COLUMN     "rushingFirstDowns" INTEGER,
ADD COLUMN     "soloTackles" INTEGER,
ADD COLUMN     "tacklesForLoss" DOUBLE PRECISION,
ADD COLUMN     "targets" INTEGER;

-- CreateTable
CREATE TABLE "ArticleGame" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EditorialJob" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "evidenceVersion" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "agent" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "articleId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EditorialJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectedWallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chain" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConnectedWallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletLinkChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chain" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletLinkChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradingConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "encryptedCredentials" TEXT,
    "eligibilityStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradingConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalMarketMapping" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "providerMarketId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REVIEW',
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalMarketMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketQuoteSnapshot" (
    "id" TEXT NOT NULL,
    "mappingId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "source" TEXT NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "raw" JSONB,

    CONSTRAINT "MarketQuoteSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeIntent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "mappingId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "maxLoss" DOUBLE PRECISION NOT NULL,
    "quote" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradeIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalOrder" (
    "id" TEXT NOT NULL,
    "intentId" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reconciledAt" TIMESTAMP(3),
    "response" JSONB,

    CONSTRAINT "ExternalOrder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ArticleGame_gameId_role_idx" ON "ArticleGame"("gameId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleGame_gameId_role_key" ON "ArticleGame"("gameId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleGame_articleId_gameId_key" ON "ArticleGame"("articleId", "gameId");

-- CreateIndex
CREATE INDEX "EditorialJob_status_createdAt_idx" ON "EditorialJob"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EditorialJob_gameId_type_key" ON "EditorialJob"("gameId", "type");

-- CreateIndex
CREATE INDEX "ConnectedWallet_userId_revokedAt_idx" ON "ConnectedWallet"("userId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ConnectedWallet_chain_address_key" ON "ConnectedWallet"("chain", "address");

-- CreateIndex
CREATE UNIQUE INDEX "WalletLinkChallenge_nonce_key" ON "WalletLinkChallenge"("nonce");

-- CreateIndex
CREATE INDEX "WalletLinkChallenge_userId_createdAt_idx" ON "WalletLinkChallenge"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletLinkChallenge_expiresAt_idx" ON "WalletLinkChallenge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "TradingConnection_walletId_provider_key" ON "TradingConnection"("walletId", "provider");

-- CreateIndex
CREATE INDEX "ExternalMarketMapping_provider_providerEventId_idx" ON "ExternalMarketMapping"("provider", "providerEventId");

-- CreateIndex
CREATE INDEX "ExternalMarketMapping_gameId_status_idx" ON "ExternalMarketMapping"("gameId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalMarketMapping_provider_providerMarketId_key" ON "ExternalMarketMapping"("provider", "providerMarketId");

-- CreateIndex
CREATE INDEX "MarketQuoteSnapshot_mappingId_observedAt_idx" ON "MarketQuoteSnapshot"("mappingId", "observedAt");

-- CreateIndex
CREATE INDEX "TradeIntent_status_createdAt_idx" ON "TradeIntent"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TradeIntent_userId_idempotencyKey_key" ON "TradeIntent"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "ExternalOrder_status_submittedAt_idx" ON "ExternalOrder"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalOrder_intentId_providerOrderId_key" ON "ExternalOrder"("intentId", "providerOrderId");

-- CreateIndex
CREATE INDEX "GameEvent_gameId_observedAt_id_idx" ON "GameEvent"("gameId", "observedAt", "id");

-- CreateIndex
CREATE INDEX "GameEvent_gameId_sequence_idx" ON "GameEvent"("gameId", "sequence");

-- AddForeignKey
ALTER TABLE "ArticleGame" ADD CONSTRAINT "ArticleGame_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleGame" ADD CONSTRAINT "ArticleGame_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialJob" ADD CONSTRAINT "EditorialJob_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialJob" ADD CONSTRAINT "EditorialJob_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectedWallet" ADD CONSTRAINT "ConnectedWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletLinkChallenge" ADD CONSTRAINT "WalletLinkChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingConnection" ADD CONSTRAINT "TradingConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingConnection" ADD CONSTRAINT "TradingConnection_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "ConnectedWallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalMarketMapping" ADD CONSTRAINT "ExternalMarketMapping_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketQuoteSnapshot" ADD CONSTRAINT "MarketQuoteSnapshot_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "ExternalMarketMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeIntent" ADD CONSTRAINT "TradeIntent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeIntent" ADD CONSTRAINT "TradeIntent_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeIntent" ADD CONSTRAINT "TradeIntent_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "ExternalMarketMapping"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOrder" ADD CONSTRAINT "ExternalOrder_intentId_fkey" FOREIGN KEY ("intentId") REFERENCES "TradeIntent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
