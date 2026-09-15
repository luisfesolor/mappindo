import { createDeparture } from "@/modules/bookings/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    return Response.json(
      await createDeparture((await ctx.params).id, await jsonInput(request)),
      { status: 201 },
    );
  } catch (error) {
    return failure(error);
  }
}
