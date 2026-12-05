-- Store verified email per OAuth provider account so multi-provider users retain each provider's email
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "providerEmail" TEXT;

-- Backfill existing single-account users safely without cross-provider ambiguity
UPDATE "Account" a
SET "providerEmail" = u."email"
FROM "User" u
WHERE a."userId" = u."id"
  AND a."providerEmail" IS NULL
  AND u."email" IS NOT NULL
  AND (SELECT COUNT(*) FROM "Account" a2 WHERE a2."userId" = u."id") = 1;
