import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { avatarIds } from "@/modules/auth/avatars";
import { limitActor } from "@/lib/rate-limit";
import { DomainError } from "@/lib/errors";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "avatar", 30);
    const selection = z
      .union([
        z.object({ avatarPresetId: z.enum(avatarIds) }).strict(),
        z.object({ usePhoto: z.literal(true) }).strict(),
      ])
      .parse(await jsonInput(request));
    if ("usePhoto" in selection) {
      const result = await db().user.updateMany({
        where: { id: user.id, photoKey: { not: null } },
        data: { avatarMode: "CUSTOM" },
      });
      if (!result.count)
        throw new DomainError(
          "Ya no hay una foto propia para seleccionar.",
          409,
        );
    } else {
      await db().user.update({
        where: { id: user.id },
        data: {
          avatarPresetId: selection.avatarPresetId,
          avatarMode: "PRESET",
        },
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
