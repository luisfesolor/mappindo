ALTER TABLE "ProviderProfile" ADD COLUMN "photoUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Tour" ADD COLUMN "area" TEXT NOT NULL DEFAULT '', ADD COLUMN "coverPhotoUrl" TEXT NOT NULL DEFAULT '';
INSERT INTO "TourCategory" (id, name) VALUES ('nightlife', 'Cerveza y noche'), ('coffee', 'Café') ON CONFLICT (id) DO NOTHING;
