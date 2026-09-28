import { StaffBadge } from "@/components/staff-badge";
import { Action } from "@/components/action";
import { AccentEnding } from "@/components/accent-dot";
import { Photo } from "@/components/photo";
import { CoverPicker } from "@/components/cover-picker";
import { ProfileMediaDialog } from "@/components/profile-media-dialog";
import { profileCover } from "@/modules/tours/presentation";
import { redirect } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { ProviderAvatar } from "@/components/provider-avatar";
import { AvatarPicker } from "@/components/avatar-picker";
import { userPhoto } from "@/modules/tours/presentation";
import { publicImage } from "@/modules/storage/s3";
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
  const user = await signedInPage();
  if (user.provider) redirect("/provider");
  return (
    <section className="public-host">
      <div className="host-cover-media">
        <div className="host-hero">
          <Photo
            sizes="100vw"
            src={profileCover(user)}
            alt="Portada de tu perfil"
            priority
          />
        </div>
        {editing && (
          <ProfileMediaDialog kind="cover">
            <CoverPicker
              embedded
              selected={user.coverPresetId}
              mode={user.coverMode}
              url={profileCover(user)}
              customUrl={user.coverKey ? publicImage(user.coverKey) : ""}
            />
          </ProfileMediaDialog>
        )}
      </div>
      <div className="wrap host-profile-content">
        <div className="host-profile-avatar">
          <ProviderAvatar
            name={user.name}
            src={userPhoto(user)}
            presetId={user.avatarPresetId}
            large
          />
          {editing && (
            <ProfileMediaDialog kind="avatar">
              <AvatarPicker
                selected={user.avatarPresetId}
                mode={user.avatarMode}
                photoUrl={user.photoKey ? publicImage(user.photoKey) : ""}
              />
            </ProfileMediaDialog>
          )}
        </div>
        <div className="host-profile-intro">
          <div>
            <p className="eyebrow">MI PERFIL</p>
            <h1>
              <AccentEnding text={user.name} />
            </h1>
            <StaffBadge roles={user.roles} />
          </div>
          <div className="profile-primary-action owner-profile-controls">
            <Action
              variant="secondary"
              href={editing ? "/profile" : "/profile?edit=1"}
            >
              {editing ? "Ver mi perfil" : "Editar perfil"}
            </Action>
          </div>
        </div>
        <div className="profile-section">
          <p>
            Si quieres crear planes, completa tu perfil de guía o anfitrión local.
          </p>
          <div className="owner-profile-controls">
            <Action href="/become-provider">
              Crear mi perfil de guía o anfitrión
            </Action>
          </div>
        </div>
      </div>
    </section>
  );
}
