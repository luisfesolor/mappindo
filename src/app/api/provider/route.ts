import { limitActor } from "@/lib/rate-limit";
import { actor } from "@/modules/auth/authorization";
import { providerInput } from "@/modules/providers/schema";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { lockedOperationalSettings, requireEnabled } from "@/modules/platform/operations";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "profile", 10);
    const data = providerInput.parse(await jsonInput(request));
    const result = await db().$transaction(async (tx) => {
      // Serialize enrollment/editing with administrative role changes.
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
        if (current.provider.type !== data.type)
          throw new DomainError("El cambio de tipo requiere revisión administrativa.");
        return tx.providerProfile.update({
          where: { userId: user.id },
          data,
        });
      }
      const settings = await lockedOperationalSettings(tx);
      requireEnabled(data.type === "LOCAL_HOST" ? settings.localHostOnboardingEnabled : settings.professionalGuideOnboardingEnabled,
        "Las nuevas altas de guías y anfitriones están temporalmente pausadas.");
      await tx.userRole.create({ data: { userId: user.id, role: "PROVIDER" } });
      return tx.providerProfile.create({
        data: {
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
