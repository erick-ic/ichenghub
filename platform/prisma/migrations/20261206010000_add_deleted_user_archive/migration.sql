-- Archive table for deleted/merged user snapshots (never stores OAuth tokens or session secrets)
CREATE TABLE IF NOT EXISTS "DeletedUserArchive" (
    "id" TEXT NOT NULL,
    "originalUserId" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "image" TEXT,
    "providers" JSONB NOT NULL,
    "favoriteCount" INTEGER NOT NULL DEFAULT 0,
    "submissionCount" INTEGER NOT NULL DEFAULT 0,
    "activityCount" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL DEFAULT 'SELF_DELETE',
    "mergedIntoUserId" TEXT,
    "userCreatedAt" TIMESTAMPTZ(0) NOT NULL,
    "deletedAt" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeletedUserArchive_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "DeletedUserArchive_deletedAt_idx" ON "DeletedUserArchive"("deletedAt");
CREATE INDEX IF NOT EXISTS "DeletedUserArchive_originalUserId_idx" ON "DeletedUserArchive"("originalUserId");
CREATE INDEX IF NOT EXISTS "DeletedUserArchive_email_idx" ON "DeletedUserArchive"("email");
