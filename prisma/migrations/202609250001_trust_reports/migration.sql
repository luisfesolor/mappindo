CREATE TYPE "TourReportReason" AS ENUM ('INCORRECT_INFORMATION', 'INAPPROPRIATE', 'SAFETY', 'OTHER');
CREATE TYPE "TourReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

CREATE TABLE "TourReport" (
  "id" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "tourId" TEXT,
  "tourNameSnapshot" TEXT NOT NULL,
  "tourPathSnapshot" TEXT NOT NULL,
  "reason" "TourReportReason" NOT NULL,
  "details" TEXT NOT NULL,
  "status" "TourReportStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "resolvedById" TEXT,
  CONSTRAINT "TourReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TourReport_status_createdAt_id_idx" ON "TourReport"("status", "createdAt", "id");
CREATE INDEX "TourReport_tourId_idx" ON "TourReport"("tourId");
CREATE INDEX "TourReport_reporterId_createdAt_idx" ON "TourReport"("reporterId", "createdAt");
CREATE UNIQUE INDEX "TourReport_one_open_per_reporter_tour" ON "TourReport"("reporterId", "tourId") WHERE "status" = 'OPEN' AND "tourId" IS NOT NULL;

ALTER TABLE "TourReport" ADD CONSTRAINT "TourReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TourReport" ADD CONSTRAINT "TourReport_tourId_fkey" FOREIGN KEY ("tourId") REFERENCES "Tour"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TourReport" ADD CONSTRAINT "TourReport_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
