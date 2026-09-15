import { changeDeparture } from "@/modules/bookings/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
type Context = { params: Promise<{ id: string; departureId: string }> };
export async function PATCH(request: Request, ctx: Context) {
  try {
    mutationOrigin(request);
    const { id, departureId } = await ctx.params;
    return Response.json(
      await changeDeparture(id, departureId, await jsonInput(request)),
    );
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(request: Request, ctx: Context) {
  try {
    mutationOrigin(request);
    const { id, departureId } = await ctx.params;
    await changeDeparture(id, departureId, null, true);
    return Response.json({ deleted: true });
  } catch (error) {
    return failure(error);
  }
}
