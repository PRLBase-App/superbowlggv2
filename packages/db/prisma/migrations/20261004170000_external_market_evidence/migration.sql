-- Additive provenance only. No wallet, order, credential or flag is changed.
ALTER TABLE "ExternalMarketMapping" ADD COLUMN "evidence" JSONB;
