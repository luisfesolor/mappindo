import { createReview } from "@/modules/reviews/service";
import { failure, mutationOrigin, jsonInput } from "@/lib/http";
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    return Response.json(
      await createReview((await ctx.params).id, await jsonInput(request)),
      { status: 201 },
    );
  } catch (error) {
    return failure(error);
  }
}
