-- AlterTable
ALTER TABLE "Prompt" ADD COLUMN IF NOT EXISTS "imageUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Backfill existing prompts so imageUrls contains the primary cover image
UPDATE "Prompt"
SET "imageUrls" = ARRAY["imageUrl"]
WHERE cardinality("imageUrls") = 0 AND "imageUrl" <> '';
