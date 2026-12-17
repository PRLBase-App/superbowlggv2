-- AlterTable
ALTER TABLE "Article" ADD COLUMN "telegramPostedAt" TIMESTAMP(3);

-- Articles published before the channel post existed are marked as posted so the channel does not repeat the backlog.
UPDATE "Article" SET "telegramPostedAt" = CURRENT_TIMESTAMP WHERE "status" = 'PUBLISHED';
