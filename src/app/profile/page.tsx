import { StaffBadge } from "@/components/staff-badge";
import { Action } from "@/components/action";
import { Photo } from "@/components/photo";
import { CoverPicker } from "@/components/cover-picker";
import { profileCover } from "@/modules/tours/presentation";
import { redirect } from "next/navigation";
import Link from "next/link";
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
    <section className="wrap narrow">
      <div className="host-hero">
        <Photo src={profileCover(user)} alt="Portada de tu perfil" />
      </div>
      <ProviderAvatar
        name={user.name}
        src={userPhoto(user)}
        presetId={user.avatarPresetId}
        large
      />
      <h1>{user.name}</h1>
      <StaffBadge roles={user.roles} />
      <p>
        <Link
          className="button secondary"
          href={editing ? "/profile" : "/profile?edit=1"}
        >
          {editing ? "Ver mi perfil" : "Editar perfil"}
        </Link>
      </p>
      <p>
        {user.name} · {user.email}
      </p>
      {editing && (
        <section>
          <h2>Portada del perfil</h2>
          <CoverPicker
            selected={user.coverPresetId}
            mode={user.coverMode}
            url={profileCover(user)}
            customUrl={user.coverKey ? publicImage(user.coverKey) : ""}
          />
          <div className="panel">
            <h2>Foto de perfil</h2>
            <AvatarPicker
              selected={user.avatarPresetId}
              mode={user.avatarMode}
              photoUrl={
                user.photoKey ? publicImage(user.photoKey) : ""
              }
            />
          </div>
        </section>
      )}
      <p>
        Si quieres crear planes, completa tu perfil de guía o anfitrión local.
      </p>
      <Action href="/become-provider">
        Crear mi perfil de guía o anfitrión
      </Action>
    </section>
  );
}
