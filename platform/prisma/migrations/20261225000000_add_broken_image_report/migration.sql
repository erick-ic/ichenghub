-- CreateTable
CREATE TABLE "BrokenImageReport" (
    "id" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "promptIds" JSONB NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'FRONTEND',
    "lastCheckStatus" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reportCount" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkedAt" TIMESTAMPTZ(0),
    "resolvedAt" TIMESTAMPTZ(0),

    CONSTRAINT "BrokenImageReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BrokenImageReport_imageUrl_key" ON "BrokenImageReport"("imageUrl");

-- CreateIndex
CREATE INDEX "BrokenImageReport_status_lastSeenAt_idx" ON "BrokenImageReport"("status", "lastSeenAt");
