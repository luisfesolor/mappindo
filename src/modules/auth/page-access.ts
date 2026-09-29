import "server-only";
import { redirect } from "next/navigation";
import { actor } from "./authorization";
import { DomainError } from "@/lib/errors";
import { safeReturnTo, loginPath, CREATE_PLAN_PATH } from "./return-to";
export async function signedInPage(returnTo = "/") {
  try {
    return await actor();
  } catch (error) {
    if (error instanceof DomainError && error.status === 401)
      redirect(loginPath(returnTo));
    throw error;
  }
}
export async function providerPage(returnTo = "/provider") {
  const user = await signedInPage(returnTo);
  if (!user.provider || !user.roles.some((r) => r.role === "PROVIDER"))
    redirect(
      returnTo === CREATE_PLAN_PATH
        ? "/?createPlan=1"
        : "/become-provider?returnTo=" + encodeURIComponent(safeReturnTo(returnTo)),
    );
  return { ...user, provider: user.provider };
}
