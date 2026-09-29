import { redirect } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { ProviderOnboarding } from "@/components/provider-onboarding";
import { readOperationalSettings } from "@/modules/platform/operations";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Crea tu perfil",
  robots: { index: false, follow: false },
};
import { safeReturnTo, CREATE_PLAN_PATH } from "@/modules/auth/return-to";
export default async function BecomeProvider({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const returnTo = safeReturnTo(
    (await searchParams).returnTo,
    CREATE_PLAN_PATH,
  );
  const user = await signedInPage(returnTo);
  if (user.provider && user.roles.some((r) => r.role === "PROVIDER"))
    redirect(returnTo);
  const settings = await readOperationalSettings();
  return (
    <div className="wrap page-shell become-provider-page">
      <ProviderOnboarding settings={settings} returnTo={returnTo} />
    </div>
  );
}
