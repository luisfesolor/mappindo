import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { limitActor } from "@/lib/rate-limit";
async function save(
  request: Request,
  params: Promise<{ id: string }>,
  enabled: boolean,
) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "saved-plans", 60);
    const { id } = await params;
    if (enabled) {
      const tour = await db().tour.findFirst({
        where: {
          id,
          status: "PUBLISHED",
          provider: { user: { suspendedAt: null } },
        },
        select: { id: true },
      });
      if (!tour) throw new DomainError("Plan no disponible.", 404);
      await db().savedPlan.upsert({
        where: { userId_tourId: { userId: user.id, tourId: id } },
        update: {},
        create: { userId: user.id, tourId: id },
      });
    } else
      await db().savedPlan.deleteMany({
        where: { userId: user.id, tourId: id },
      });
    return Response.json({ saved: enabled });
  } catch (e) {
    return failure(e);
  }
}
export function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return save(request, params, true);
}
export function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return save(request, params, false);
}
