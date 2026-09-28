import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { processTourReport } from "@/modules/reports/service";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    mutationOrigin(request);
    return Response.json(await processTourReport((await ctx.params).id, await jsonInput(request)));
  } catch (error) {
    return failure(error);
  }
}
