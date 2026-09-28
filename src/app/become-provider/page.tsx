import { redirect } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { ProviderForm } from "@/components/provider-form";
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
  const availableTypes = [
    ...(settings.localHostOnboardingEnabled ? ["LOCAL_HOST" as const] : []),
    ...(settings.professionalGuideOnboardingEnabled ? ["PROFESSIONAL_GUIDE" as const] : []),
  ];
  return (
    <section className="wrap narrow">
      <p className="eyebrow">CREA TU PERFIL</p>
      <h1>Crea tu perfil.</h1>
      <p>
        Completa tu perfil de anfitrión local o guía profesional para crear un
        plan. Puedes guardar borradores mientras verificas tu identidad; la
        verificación es necesaria para publicar.
      </p>
      {availableTypes.length ? <ProviderForm returnTo={returnTo} availableTypes={availableTypes} />
        : <p role="status">Las nuevas altas de guías y anfitriones están temporalmente pausadas.</p>}
    </section>
  );
}
