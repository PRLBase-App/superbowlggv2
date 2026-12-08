-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('KICKOFF', 'SCORE', 'LEAD_CHANGE', 'CLOSE_GAME', 'RED_ZONE', 'FINAL', 'INJURY', 'CLINCH', 'ODDS_MOVE');

-- CreateTable
CREATE TABLE "AlertProfile" (
    "userId" TEXT NOT NULL,
    "chatId" TEXT,
    "telegramUsername" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "types" "AlertType"[] DEFAULT ARRAY['KICKOFF', 'FINAL']::"AlertType"[],
    "spoilerFree" BOOLEAN NOT NULL DEFAULT false,
    "pausedAt" TIMESTAMP(3),
    "linkedAt" TIMESTAMP(3),
    "linkTokenHash" TEXT,
    "linkTokenExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "AlertTeam" (
    "userId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertTeam_pkey" PRIMARY KEY ("userId","teamId")
);

-- CreateTable
CREATE TABLE "AlertEvent" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "types" "AlertType"[],
    "teamIds" TEXT[],
    "gameId" TEXT,
    "payload" JSONB NOT NULL,
    "suppressed" BOOLEAN NOT NULL DEFAULT false,
    "dispatchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertDelivery" (
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertDelivery_pkey" PRIMARY KEY ("eventId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "AlertProfile_chatId_key" ON "AlertProfile"("chatId");

-- CreateIndex
CREATE UNIQUE INDEX "AlertProfile_linkTokenHash_key" ON "AlertProfile"("linkTokenHash");

-- CreateIndex
CREATE INDEX "AlertTeam_teamId_idx" ON "AlertTeam"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "AlertEvent_key_key" ON "AlertEvent"("key");

-- CreateIndex
CREATE INDEX "AlertEvent_dispatchedAt_createdAt_idx" ON "AlertEvent"("dispatchedAt", "createdAt");

-- CreateIndex
CREATE INDEX "AlertDelivery_userId_sentAt_idx" ON "AlertDelivery"("userId", "sentAt");

-- AddForeignKey
ALTER TABLE "AlertProfile" ADD CONSTRAINT "AlertProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertTeam" ADD CONSTRAINT "AlertTeam_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AlertProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertTeam" ADD CONSTRAINT "AlertTeam_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertDelivery" ADD CONSTRAINT "AlertDelivery_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "AlertEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

