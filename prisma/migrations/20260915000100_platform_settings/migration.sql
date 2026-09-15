CREATE TABLE "PlatformSettings" (
  "id" TEXT NOT NULL DEFAULT 'platform',
  "onlinePaymentsEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PlatformSettings_singleton" CHECK ("id" = 'platform')
);
INSERT INTO "PlatformSettings" ("id", "updatedAt") VALUES ('platform', CURRENT_TIMESTAMP);
