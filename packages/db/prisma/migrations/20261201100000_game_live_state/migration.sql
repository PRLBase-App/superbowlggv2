-- ESPN public feed mapping and live situation (Game.broadcast already exists).
ALTER TABLE "Game" ADD COLUMN "espnEventId" TEXT;
CREATE UNIQUE INDEX "Game_espnEventId_key" ON "Game"("espnEventId");

CREATE TABLE "GameLiveState" (
    "gameId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'espn',
    "possessionTeamId" TEXT,
    "down" INTEGER,
    "distance" INTEGER,
    "ballOnHomeYard" INTEGER,
    "downDistanceText" TEXT,
    "possessionText" TEXT,
    "isRedZone" BOOLEAN NOT NULL DEFAULT false,
    "lastPlayText" TEXT,
    "homeWinPct" DOUBLE PRECISION,
    "winProbability" JSONB,
    "teamStats" JSONB,
    "currentDrive" JSONB,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GameLiveState_pkey" PRIMARY KEY ("gameId")
);
ALTER TABLE "GameLiveState" ADD CONSTRAINT "GameLiveState_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
