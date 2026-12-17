-- CreateEnum
CREATE TYPE "OrphanListingStatus" AS ENUM ('OPEN', 'CLAIMED', 'CLOSED');

-- CreateTable
CREATE TABLE "OrphanListing" (
    "id" TEXT NOT NULL,
    "sleeperLeagueId" TEXT NOT NULL,
    "leagueName" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "leagueType" TEXT NOT NULL,
    "totalRosters" INTEGER NOT NULL,
    "rosterId" INTEGER NOT NULL,
    "teamName" TEXT,
    "note" TEXT,
    "status" "OrphanListingStatus" NOT NULL DEFAULT 'OPEN',
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrphanListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrphanInterest" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrphanInterest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrphanListing_sleeperLeagueId_key" ON "OrphanListing"("sleeperLeagueId");

-- CreateIndex
CREATE INDEX "OrphanListing_status_createdAt_idx" ON "OrphanListing"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OrphanInterest_listingId_userId_key" ON "OrphanInterest"("listingId", "userId");

-- AddForeignKey
ALTER TABLE "OrphanListing" ADD CONSTRAINT "OrphanListing_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrphanInterest" ADD CONSTRAINT "OrphanInterest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "OrphanListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrphanInterest" ADD CONSTRAINT "OrphanInterest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
