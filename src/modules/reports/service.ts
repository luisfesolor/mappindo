import "server-only";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { limitActor } from "@/lib/rate-limit";
import { actor, admin } from "@/modules/auth/authorization";
import { z } from "zod";
import { reportInput } from "./domain";

export async function createTourReport(tourId: string, input: unknown) {
  const reporter = await actor();
  await limitActor(reporter.id, "tour-report", 3);
  const { reason, details } = reportInput.parse(input);
  const tour = await db().tour.findFirst({
    where: { id: tourId, status: "PUBLISHED", moderationBlockedAt: null },
    select: { id: true, name: true, citySlug: true, slug: true },
  });
  if (!tour) throw new DomainError("Plan no encontrado.", 404);
  try {
    const report = await db().tourReport.create({
      data: {
        reporterId: reporter.id,
        tourId: tour.id,
        tourNameSnapshot: tour.name,
        tourPathSnapshot: `/experiences/${encodeURIComponent(tour.citySlug)}/${encodeURIComponent(tour.slug)}`,
        reason,
        details,
      },
      select: { id: true, status: true },
    });
    return report;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002")
      throw new DomainError("Ya tienes un reporte abierto para este plan.", 409);
    throw error;
  }
}

const adminInput = z.object({ action: z.enum(["RESOLVE", "DISMISS"]) }).strict();

export async function processTourReport(id: string, input: unknown) {
  const reviewer = await admin();
  const { action } = adminInput.parse(input);
  const status = action === "RESOLVE" ? "RESOLVED" : "DISMISSED";
  const resolvedAt = new Date();
  return db().$transaction(async (tx) => {
    const changed = await tx.tourReport.updateMany({
      where: { id, status: "OPEN" },
      data: { status, resolvedAt, resolvedById: reviewer.id },
    });
    if (!changed.count) {
      const exists = await tx.tourReport.findUnique({ where: { id }, select: { id: true } });
      throw new DomainError(exists ? "El reporte ya fue revisado." : "Reporte no encontrado.", exists ? 409 : 404);
    }
    await tx.adminAction.create({
      data: {
        actorId: reviewer.id,
        action: action === "RESOLVE" ? "TOUR_REPORT_RESOLVE" : "TOUR_REPORT_DISMISS",
        targetId: id,
        note: `Estado: ${status}`,
      },
    });
    return { id, status, resolvedAt, resolvedById: reviewer.id };
  });
}
