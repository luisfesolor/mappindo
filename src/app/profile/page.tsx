import { redirect } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { readOperationalSettings } from "@/modules/platform/operations";
import { travelerSummary } from "@/modules/bookings/traveler-summary";
import { TravelerProfilePresentation } from "@/components/traveler-profile-presentation";
import { TravelerActivity } from "@/components/traveler-activity";
import { ProviderOnboarding } from "@/components/provider-onboarding";

export const metadata = {
  title: "Mi perfil",
  robots: { index: false, follow: false },
};
export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const editing = (await searchParams).edit === "1";
  const user = await signedInPage("/profile");
  if (user.provider) redirect("/provider");
  const [summary, settings] = await Promise.all([
    travelerSummary(),
    readOperationalSettings(),
  ]);
  return (
    <TravelerProfilePresentation user={user} editing={editing}>
      <TravelerActivity summary={summary} />
      <ProviderOnboarding settings={settings} expandable />
    </TravelerProfilePresentation>
  );
}
