-- Additive: existing observations remain intact; provenance is never fabricated.
ALTER TABLE "Player" ADD COLUMN "rosterSeason" INTEGER, ADD COLUMN "rosterSyncedAt" TIMESTAMP(3);
ALTER TABLE "GameTeamStats" ADD COLUMN "source" TEXT, ADD COLUMN "sourceUpdatedAt" TIMESTAMP(3), ADD COLUMN "fetchedAt" TIMESTAMP(3);
ALTER TABLE "PlayerGameStats" ADD COLUMN "source" TEXT, ADD COLUMN "sourceUpdatedAt" TIMESTAMP(3), ADD COLUMN "fetchedAt" TIMESTAMP(3);
ALTER TABLE "AffiliatePartner" ADD COLUMN "approvedAt" TIMESTAMP(3), ADD COLUMN "clickIdParam" TEXT;
