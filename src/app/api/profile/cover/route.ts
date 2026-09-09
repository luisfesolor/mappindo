import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { limitActor } from "@/lib/rate-limit";
import { coverIds } from "@/modules/auth/covers";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "profile-cover", 30);
    const { coverPresetId } = z
      .object({ coverPresetId: z.enum(coverIds) })
      .strict()
      .parse(await jsonInput(request));
    await db().user.update({
      where: { id: user.id },
      data: { coverPresetId, coverMode: "PRESET" },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
