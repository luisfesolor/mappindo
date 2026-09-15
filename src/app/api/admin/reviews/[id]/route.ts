import { moderateReview } from "@/modules/reviews/service";
import { failure, mutationOrigin, jsonInput } from "@/lib/http";
export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    return Response.json(
      await moderateReview((await ctx.params).id, await jsonInput(request)),
    );
  } catch (error) {
    return failure(error);
  }
}
