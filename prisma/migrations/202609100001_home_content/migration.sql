CREATE TABLE "HomeContent" (
 "id" TEXT NOT NULL DEFAULT 'home',
 "eyebrow" TEXT NOT NULL,
 "heading" TEXT NOT NULL,
 "headingAccent" TEXT NOT NULL,
 "subtitle" TEXT NOT NULL,
 "ctaLabel" TEXT NOT NULL,
 "ctaHref" TEXT NOT NULL,
 "plansHeading" TEXT NOT NULL,
 "plansSubtitle" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "HomeContent_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "HomeContent_singleton" CHECK ("id" = 'home')
);
CREATE TABLE "HomeFeaturedPlan" (
 "position" INTEGER NOT NULL,
 "tourId" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "HomeFeaturedPlan_pkey" PRIMARY KEY ("position"),
 CONSTRAINT "HomeFeaturedPlan_slot" CHECK ("position" BETWEEN 1 AND 3)
);
CREATE UNIQUE INDEX "HomeFeaturedPlan_tourId_key" ON "HomeFeaturedPlan"("tourId");
ALTER TABLE "HomeFeaturedPlan" ADD CONSTRAINT "HomeFeaturedPlan_tourId_fkey" FOREIGN KEY ("tourId") REFERENCES "Tour"("id") ON DELETE CASCADE ON UPDATE CASCADE;
