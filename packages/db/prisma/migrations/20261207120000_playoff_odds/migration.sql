-- Simulated playoff odds per team and week plus ESPN clinch markers.
CREATE TABLE "PlayoffOddsSnapshot" (
    "id" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "teamId" TEXT NOT NULL,
    "playoff" DOUBLE PRECISION NOT NULL,
    "division" DOUBLE PRECISION NOT NULL,
    "seed1" DOUBLE PRECISION NOT NULL,
    "seeds" JSONB NOT NULL,
    "rooting" JSONB NOT NULL,
    "clincher" TEXT,
    "espnSeed" INTEGER,
    "wins" INTEGER NOT NULL,
    "losses" INTEGER NOT NULL,
    "ties" INTEGER NOT NULL,
    "runs" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayoffOddsSnapshot_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlayoffOddsSnapshot_season_week_teamId_key" ON "PlayoffOddsSnapshot"("season", "week", "teamId");
CREATE INDEX "PlayoffOddsSnapshot_season_week_idx" ON "PlayoffOddsSnapshot"("season", "week");
