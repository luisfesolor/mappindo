ALTER TABLE "PlatformSettings"
  ADD COLUMN "registrationsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "providerPublishingEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "bookingsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "localHostOnboardingEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "professionalGuideOnboardingEnabled" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "TourCategory"
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sortOrder" INTEGER;
UPDATE "TourCategory" SET "sortOrder" = CASE id
  WHEN 'culture' THEN 10 WHEN 'food' THEN 20 WHEN 'nightlife' THEN 30
  WHEN 'nature' THEN 40 WHEN 'art' THEN 50 WHEN 'coffee' THEN 60
  ELSE 1000 END;
ALTER TABLE "TourCategory" ALTER COLUMN "sortOrder" SET NOT NULL;
ALTER TABLE "TourCategory" ALTER COLUMN "sortOrder" SET DEFAULT 1000;

CREATE TABLE "OperatingCity" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "OperatingCity_slug_key" ON "OperatingCity"("slug");
INSERT INTO "OperatingCity" ("id", "name", "slug", "sortOrder", "updatedAt") VALUES
  ('bogota', 'Bogotá', 'bogota', 10, CURRENT_TIMESTAMP),
  ('medellin', 'Medellín', 'medellin', 20, CURRENT_TIMESTAMP),
  ('cartagena', 'Cartagena', 'cartagena', 30, CURRENT_TIMESTAMP),
  ('cali', 'Cali', 'cali', 40, CURRENT_TIMESTAMP),
  ('santa-marta', 'Santa Marta', 'santa-marta', 50, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
