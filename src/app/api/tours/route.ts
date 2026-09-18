import { saveTour } from "@/modules/tours/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const tour = await saveTour(await jsonInput(request));
    return Response.json({ id: tour.id, citySlug: tour.citySlug, slug: tour.slug }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
