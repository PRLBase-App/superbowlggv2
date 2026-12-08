-- AlterTable
ALTER TABLE "User" ADD COLUMN     "spoilerFree" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "watchability" INTEGER;

