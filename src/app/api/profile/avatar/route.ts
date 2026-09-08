import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { avatarIds } from "@/modules/auth/avatars";
import { limitActor } from "@/lib/rate-limit";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "avatar", 30);
    const { avatarPresetId } = z
      .object({ avatarPresetId: z.enum(avatarIds) })
      .strict()
      .parse(await jsonInput(request));
    await db().user.update({
      where: { id: user.id },
      data: { avatarPresetId, avatarMode: "PRESET" },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
