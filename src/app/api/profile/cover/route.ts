import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { limitActor } from "@/lib/rate-limit";
import { coverIds } from "@/modules/auth/covers";
import { DomainError } from "@/lib/errors";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "profile-cover", 30);
    const selection = z
      .union([
        z.object({ coverPresetId: z.enum(coverIds) }).strict(),
        z.object({ useCover: z.literal(true) }).strict(),
      ])
      .parse(await jsonInput(request));
    if ("useCover" in selection) {
      const result = await db().user.updateMany({
        where: { id: user.id, coverKey: { not: null } },
        data: { coverMode: "CUSTOM" },
      });
      if (!result.count)
        throw new DomainError("Ya no hay una portada propia para seleccionar.", 409);
    } else {
      await db().user.update({
        where: { id: user.id },
        data: { coverPresetId: selection.coverPresetId, coverMode: "PRESET" },
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
