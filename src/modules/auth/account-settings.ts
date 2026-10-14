import "server-only";
import { db } from "@/lib/db";

export async function hasLocalPassword(userId: string) {
  return Boolean(
    await db().account.findFirst({
      where: { userId, providerId: "credential", password: { not: null } },
      select: { id: true },
    }),
  );
}
