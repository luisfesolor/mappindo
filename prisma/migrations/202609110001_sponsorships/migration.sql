-- CreateEnum
CREATE TYPE "SponsorshipStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED');

-- CreateEnum
CREATE TYPE "SponsorPlacement" AS ENUM ('HOME_SPONSOR_STRIP', 'HOME_RAIL_LEFT', 'HOME_RAIL_RIGHT', 'HOME_MOBILE_BANNER');

-- AlterTable
ALTER TABLE "HomeContent" ADD COLUMN     "creatorEyebrow" TEXT NOT NULL DEFAULT 'TU CIUDAD · A TU MANERA',
ADD COLUMN     "creatorHeading" TEXT NOT NULL DEFAULT 'Convierte lo que conoces en un plan.',
ADD COLUMN     "creatorHref" TEXT NOT NULL DEFAULT '/provider/experiences/new',
ADD COLUMN     "creatorLabel" TEXT NOT NULL DEFAULT 'Crear un plan',
ADD COLUMN     "creatorText" TEXT NOT NULL DEFAULT 'Diseña el recorrido, define los detalles y compártelo con viajeros.',
ADD COLUMN     "creatorVisible" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "SponsorshipAsset" (
    "id" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SponsorshipAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sponsor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoAssetId" TEXT NOT NULL,
    "altText" TEXT NOT NULL,
    "websiteUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sponsor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SponsorshipCampaign" (
    "id" TEXT NOT NULL,
    "internalName" TEXT NOT NULL,
    "sponsorId" TEXT NOT NULL,
    "status" "SponsorshipStatus" NOT NULL DEFAULT 'DRAFT',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "clickUrl" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SponsorshipCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SponsorshipCreative" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "placement" "SponsorPlacement" NOT NULL,
    "assetId" TEXT NOT NULL,
    "altText" TEXT NOT NULL,
    "targetUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SponsorshipCreative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignTour" (
    "campaignId" TEXT NOT NULL,
    "tourId" TEXT NOT NULL,

    CONSTRAINT "CampaignTour_pkey" PRIMARY KEY ("campaignId","tourId")
);

-- CreateIndex
CREATE UNIQUE INDEX "SponsorshipAsset_objectKey_key" ON "SponsorshipAsset"("objectKey");

-- CreateIndex
CREATE INDEX "SponsorshipCampaign_status_startsAt_endsAt_idx" ON "SponsorshipCampaign"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "SponsorshipCreative_campaignId_placement_key" ON "SponsorshipCreative"("campaignId", "placement");

-- CreateIndex
CREATE INDEX "CampaignTour_tourId_idx" ON "CampaignTour"("tourId");

-- AddForeignKey
ALTER TABLE "SponsorshipAsset" ADD CONSTRAINT "SponsorshipAsset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sponsor" ADD CONSTRAINT "Sponsor_logoAssetId_fkey" FOREIGN KEY ("logoAssetId") REFERENCES "SponsorshipAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsorshipCampaign" ADD CONSTRAINT "SponsorshipCampaign_sponsorId_fkey" FOREIGN KEY ("sponsorId") REFERENCES "Sponsor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsorshipCreative" ADD CONSTRAINT "SponsorshipCreative_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SponsorshipCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsorshipCreative" ADD CONSTRAINT "SponsorshipCreative_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "SponsorshipAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTour" ADD CONSTRAINT "CampaignTour_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SponsorshipCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTour" ADD CONSTRAINT "CampaignTour_tourId_fkey" FOREIGN KEY ("tourId") REFERENCES "Tour"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SponsorshipCampaign" ADD CONSTRAINT "SponsorshipCampaign_valid_period" CHECK ("endsAt" > "startsAt");
