-- AlterEnum
ALTER TYPE "PoolType" ADD VALUE 'SQUARES';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "lineScores" JSONB;

-- CreateTable
CREATE TABLE "SquaresBoard" (
    "poolId" TEXT NOT NULL,
    "gameId" TEXT,
    "superBowl" BOOLEAN NOT NULL DEFAULT false,
    "maxPerPlayer" INTEGER NOT NULL DEFAULT 10,
    "reverse" BOOLEAN NOT NULL DEFAULT false,
    "payouts" JSONB NOT NULL,
    "columnDigits" INTEGER[],
    "rowDigits" INTEGER[],
    "drawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SquaresBoard_pkey" PRIMARY KEY ("poolId")
);

-- CreateTable
CREATE TABLE "SquaresCell" (
    "poolId" TEXT NOT NULL,
    "cell" INTEGER NOT NULL,
    "userId" TEXT,
    "guestName" TEXT,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SquaresCell_pkey" PRIMARY KEY ("poolId","cell")
);

-- CreateIndex
CREATE INDEX "SquaresBoard_gameId_idx" ON "SquaresBoard"("gameId");

-- CreateIndex
CREATE INDEX "SquaresCell_poolId_userId_idx" ON "SquaresCell"("poolId", "userId");

-- AddForeignKey
ALTER TABLE "SquaresBoard" ADD CONSTRAINT "SquaresBoard_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "Pool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SquaresBoard" ADD CONSTRAINT "SquaresBoard_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SquaresCell" ADD CONSTRAINT "SquaresCell_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "Pool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SquaresCell" ADD CONSTRAINT "SquaresCell_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

