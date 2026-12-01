-- Historical NFL results for head-to-head matchup pages (source: nflverse games.csv).
CREATE TABLE "HistoricalGame" (
    "id" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "gameType" TEXT NOT NULL,
    "week" INTEGER NOT NULL,
    "gameday" TIMESTAMP(3) NOT NULL,
    "awayTeamId" TEXT NOT NULL,
    "homeTeamId" TEXT NOT NULL,
    "awayScore" INTEGER,
    "homeScore" INTEGER,
    "overtime" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HistoricalGame_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "HistoricalGame_awayTeamId_homeTeamId_idx" ON "HistoricalGame"("awayTeamId", "homeTeamId");
CREATE INDEX "HistoricalGame_homeTeamId_awayTeamId_idx" ON "HistoricalGame"("homeTeamId", "awayTeamId");
CREATE INDEX "HistoricalGame_season_idx" ON "HistoricalGame"("season");
