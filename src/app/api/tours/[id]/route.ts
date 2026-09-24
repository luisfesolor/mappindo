import {
  saveTour,
  changeStatus,
  deleteOwnedTour,
  ProviderTermsRequired,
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
    const { status, providerTermsVersionId, acceptProviderTerms } = z
      .object({ status: z.enum(["PUBLISHED", "PAUSED"]), providerTermsVersionId: z.string().optional(), acceptProviderTerms: z.boolean().optional() })
      .strict()
      .parse(await jsonInput(request));
    const tour = await changeStatus(id, status, providerTermsVersionId ? { versionId: providerTermsVersionId, accepted: acceptProviderTerms === true } : undefined);
    return Response.json({ id: tour.id, status: tour.status });
  } catch (error) {
    if (error instanceof ProviderTermsRequired) return Response.json({ error: error.message, providerTermsVersionId: error.versionId }, { status: error.status });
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
