ALTER TABLE "Tour" ADD CONSTRAINT "tour_price_positive" CHECK ("priceCop" > 0), ADD CONSTRAINT "tour_capacity_valid" CHECK ("minGuests" >= 1 AND "maxGuests" >= "minGuests" AND "maxGuests" <= 50), ADD CONSTRAINT "tour_duration_valid" CHECK ("durationMinutes" BETWEEN 15 AND 1440);
ALTER TABLE "TourStop" ADD CONSTRAINT "coordinates_valid" CHECK ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180), ADD CONSTRAINT "stop_position_valid" CHECK ("position" >= 0);
ALTER TABLE "TourDeparture" ADD CONSTRAINT "departure_capacity_valid" CHECK ("capacity" > 0 AND "reservedSeats" >= 0 AND "reservedSeats" <= "capacity");
ALTER TABLE "Booking" ADD CONSTRAINT "booking_money_balances" CHECK ("totalCop" = "commissionCop" + "providerAmountCop" AND "totalCop" = "unitPriceCop" * "guests" AND "guests" > 0 AND "unitPriceCop" > 0 AND "commissionBps" BETWEEN 0 AND 10000 AND "commissionCop" >= 0 AND "providerAmountCop" >= 0);
ALTER TABLE "Payment" ADD CONSTRAINT "payment_amount_positive" CHECK ("amountCop" > 0);
ALTER TABLE "Refund" ADD CONSTRAINT "refund_amount_positive" CHECK ("amountCop" > 0);
ALTER TABLE "Payout" ADD CONSTRAINT "payout_amount_nonnegative" CHECK ("amountCop" >= 0);
ALTER TABLE "Review" ADD CONSTRAINT "review_rating_valid" CHECK ("rating" BETWEEN 1 AND 5);
