ALTER TABLE "VerificationDocument" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
CREATE TABLE "UploadIntent" (
 "id" TEXT NOT NULL PRIMARY KEY, "ownerId" TEXT NOT NULL, "providerId" TEXT NOT NULL,
 "kind" TEXT NOT NULL, "tourId" TEXT, "originalName" TEXT NOT NULL, "description" TEXT NOT NULL,
 "mimeType" TEXT NOT NULL, "sizeBytes" INTEGER NOT NULL CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 8388608),
 "temporaryKey" TEXT NOT NULL UNIQUE, "objectKey" TEXT, "expiresAt" TIMESTAMP(3) NOT NULL,
 "completedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "UploadIntent_ownerId_createdAt_idx" ON "UploadIntent"("ownerId", "createdAt");
