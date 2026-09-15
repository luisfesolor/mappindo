import "server-only";
import { db } from "@/lib/db";
import { actor, admin } from "@/modules/auth/authorization";
import { limitActor } from "@/lib/rate-limit";
import { DomainError } from "@/lib/errors";
import { z } from "zod";
import { reviewInput } from "./domain";
export async function createReview(bookingId: string, input: unknown) {
  const user = await actor();
  await limitActor(user.id, "create-review", 12);
  const data = reviewInput.parse(input);
  try {
    return await db().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
      const b = await tx.booking.findFirst({
        where: { id: bookingId, userId: user.id },
        include: {
          review: { select: { id: true } },
          tour: { select: { provider: { select: { userId: true } } } },
        },
      });
      if (!b) throw new DomainError("Reserva no encontrada.", 404);
      if (b.tour.provider.userId === user.id)
        throw new DomainError("No puedes reseñar tu propio plan.", 403);
      if (b.status !== "COMPLETED" || !b.completedAt)
        throw new DomainError(
          "Podrás reseñar cuando tu reserva esté realizada.",
          409,
        );
      if (b.review)
        throw new DomainError("Ya enviaste una reseña para esta reserva.", 409);
      return tx.review.create({
        data: { bookingId: b.id, ...data, status: "VISIBLE" },
        select: { id: true, rating: true, body: true, status: true },
      });
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    )
      throw new DomainError("Ya enviaste una reseña para esta reserva.", 409);
    throw error;
  }
}
export async function moderateReview(id: string, input: unknown) {
  const user = await admin();
  await limitActor(user.id, "moderate-review", 30);
  const { status } = z
    .object({ status: z.enum(["VISIBLE", "HIDDEN"]) })
    .strict()
    .parse(input);
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Review" WHERE id = ${id} FOR UPDATE`;
    const review = await tx.review.findUnique({ where: { id } });
    if (!review) throw new DomainError("Reseña no encontrada.", 404);
    if (review.status !== status) {
      await tx.review.update({ where: { id }, data: { status } });
      await tx.adminAction.create({
        data: {
          actorId: user.id,
          targetId: id,
          action: status === "HIDDEN" ? "REVIEW_HIDDEN" : "REVIEW_RESTORED",
          note: `Estado: ${status}`,
        },
      });
    }
    return { id, status };
  });
}
