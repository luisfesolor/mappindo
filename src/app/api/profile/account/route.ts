import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { limitActor } from "@/lib/rate-limit";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";

const accountInput = z
  .object({ name: z.string().trim().min(2).max(80) })
  .strict();

export async function PATCH(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "profile", 10);
    const input = accountInput.parse(await jsonInput(request));
    await db().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const current = await tx.user.findUnique({
        where: { id: user.id },
        include: { provider: true, roles: true },
      });
      if (!current || current.suspendedAt || !current.emailVerified)
        throw new DomainError("Esta cuenta no está disponible.", 403);
      if (current.provider) {
        if (!current.roles.some((role) => role.role === "PROVIDER"))
          throw new DomainError("Tu acceso de creador requiere revisión administrativa.", 403);
        await tx.providerProfile.update({
          where: { userId: user.id },
          data: { displayName: input.name },
        });
      }
      await tx.user.update({ where: { id: user.id }, data: input });
    });
    return Response.json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
