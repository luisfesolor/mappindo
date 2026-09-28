import { AccountPanel } from "@/components/account-panel";
import { userPhoto } from "@/modules/tours/presentation";
import { TourBuilder } from "@/components/tour-builder";
import { providerPage } from "@/modules/auth/page-access";
import { catalog } from "@/modules/platform/operations";
export default async function NewTour() {
  const user = await providerPage("/provider/experiences/new");
  const catalogChoices = await catalog();
  return (
    <TourBuilder
      account={
        <AccountPanel
          name={user.provider.displayName}
          src={userPhoto(user)}
          presetId={user.avatarPresetId}
          profileHref="/provider"
        />
      }
      provider={user.provider}
      catalogChoices={catalogChoices}
    />
  );
}
