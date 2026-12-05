-- Ensure each user can bind at most one account per OAuth provider (google/github/gitee)
CREATE UNIQUE INDEX IF NOT EXISTS "Account_userId_provider_key" ON "Account"("userId", "provider");
