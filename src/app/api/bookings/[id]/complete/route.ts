import { completeBooking } from "@/modules/bookings/service";
import { failure, mutationOrigin } from "@/lib/http";
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    return Response.json(await completeBooking((await ctx.params).id));
  } catch (error) {
    return failure(error);
  }
}
