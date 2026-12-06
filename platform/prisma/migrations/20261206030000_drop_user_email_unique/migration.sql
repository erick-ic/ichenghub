-- Identity uniqueness is defined by OAuth Account (provider, providerAccountId), not User.email.
-- Dropping the unique constraint on User.email allows unlinked providers sharing the same email
-- to sign in cleanly as independent users without implicit re-linking or OAuthAccountNotLinked errors.
DROP INDEX IF EXISTS "User_email_key";
CREATE INDEX IF NOT EXISTS "User_email_idx" ON "User"("email");
