import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { createTourReport } from "@/modules/reports/service";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    mutationOrigin(request);
    return Response.json(await createTourReport((await ctx.params).id, await jsonInput(request)), { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
