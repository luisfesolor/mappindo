import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/modules/auth/auth";
import { trustedAuthHeaders } from "@/lib/client-identity";
import { db } from "@/lib/db";
export const savedPlans = cache(async () => {
  const session = await auth().api.getSession({ headers: trustedAuthHeaders(await headers()) });
  if (!session) return { authenticated: false, ids: new Set<string>() };
  const rows = await db().savedPlan.findMany({
    where: { userId: session.user.id },
    select: { tourId: true },
  });
  return { authenticated: true, ids: new Set(rows.map((r) => r.tourId)) };
});
