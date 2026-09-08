import { limitActor } from "@/lib/rate-limit";
import { actor } from "@/modules/auth/authorization";
import { providerInput } from "@/modules/providers/schema";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "profile", 10);
    const data = providerInput.parse(await jsonInput(request));
    if (user.provider && user.provider.type !== data.type)
      throw new DomainError(
        "El cambio de tipo requiere revisión administrativa.",
      );
    const result = await db().$transaction(async (tx) => {
      await tx.userRole.upsert({
        where: { userId_role: { userId: user.id, role: "PROVIDER" } },
        update: {},
        create: { userId: user.id, role: "PROVIDER" },
      });
      return tx.providerProfile.upsert({
        where: { userId: user.id },
        update: data,
        create: {
          ...data,
          userId: user.id,
          verifications: {
            create: [{ kind: "IDENTITY" }, { kind: "PROFESSIONAL" }],
          },
        },
      });
    });
    return Response.json({ id: result.id });
  } catch (error) {
    return failure(error);
  }
}
