import {
  saveTour,
  changeStatus,
  deleteOwnedTour,
} from "@/modules/tours/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { z } from "zod";
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const { id } = await context.params;
    const tour = await saveTour(await jsonInput(request), id);
    return Response.json({ id: tour.id, citySlug: tour.citySlug, slug: tour.slug });
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const { id } = await context.params;
    const { status } = z
      .object({ status: z.enum(["PUBLISHED", "PAUSED"]) })
      .strict()
      .parse(await jsonInput(request));
    const tour = await changeStatus(id, status);
    return Response.json({ id: tour.id, status: tour.status });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    z.object({ confirmed: z.literal(true) })
      .strict()
      .parse(await jsonInput(request));
    await deleteOwnedTour((await context.params).id);
    return Response.json({ deleted: true });
  } catch (error) {
    return failure(error);
  }
}
