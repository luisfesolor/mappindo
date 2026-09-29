import { headers } from "next/headers";
import { auth } from "@/modules/auth/auth";
import { trustedAuthHeaders } from "@/lib/client-identity";
import { db } from "@/lib/db";
import { readOperationalSettings } from "@/modules/platform/operations";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth().api.getSession({ headers: trustedAuthHeaders(await headers()) });
  if (!session) return Response.json({ state: "guest" }, { headers: { "Cache-Control": "no-store" } });
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: {
      suspendedAt: true,
      emailVerified: true,
      provider: { select: { id: true } },
      roles: { select: { role: true } },
    },
  });
  let result;
  if (!user || user.suspendedAt) result = { state: "blocked" };
  else if (!user.emailVerified) result = { state: "verify" };
  else if (user.provider) result = { state: user.roles.some((role) => role.role === "PROVIDER") ? "provider" : "blocked" };
  else {
    const settings = await readOperationalSettings();
    result = {
      state: "onboarding",
      availableTypes: [
        ...(settings.localHostOnboardingEnabled ? ["LOCAL_HOST"] : []),
        ...(settings.professionalGuideOnboardingEnabled ? ["PROFESSIONAL_GUIDE"] : []),
      ],
    };
  }
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
