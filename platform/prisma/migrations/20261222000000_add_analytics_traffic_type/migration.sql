-- AlterTable
ALTER TABLE "AnalyticsLog" ADD COLUMN "trafficType" TEXT NOT NULL DEFAULT 'HUMAN';

-- CreateIndex
CREATE INDEX "AnalyticsLog_trafficType_timestamp_idx" ON "AnalyticsLog"("trafficType", "timestamp");
