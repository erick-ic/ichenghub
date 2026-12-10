-- AlterTable
ALTER TABLE "ToolSubmission"
  ADD COLUMN IF NOT EXISTS "backlinkUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "backlinkStatus" TEXT NOT NULL DEFAULT 'UNCHECKED',
  ADD COLUMN IF NOT EXISTS "backlinkCheckedAt" TIMESTAMPTZ(0),
  ADD COLUMN IF NOT EXISTS "backlinkDetail" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ToolSubmission_backlinkStatus_createdAt_idx"
  ON "ToolSubmission"("backlinkStatus", "createdAt");
