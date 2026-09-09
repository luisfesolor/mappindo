import { z } from "zod";
import { saveCover } from "@/modules/tours/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const { uploadId } = z
      .object({ uploadId: z.string().min(1).max(128) })
      .strict()
      .parse(await jsonInput(request));
    await saveCover((await params).id, uploadId);
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
