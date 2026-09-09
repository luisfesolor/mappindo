ALTER TABLE "Tour" DROP CONSTRAINT "tour_price_positive";
ALTER TABLE "Tour" ADD CONSTRAINT "tour_price_positive"
  CHECK ("priceCop" > 0 OR ("status" = 'DRAFT' AND "priceCop" = 0));
