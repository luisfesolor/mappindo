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
export default async function Profile() {
  const user = await signedInPage();
  if (user.provider) redirect("/provider");
  return (
    <section className="wrap narrow">
      <CoverPicker
        selected={user.coverPresetId}
        mode={user.coverMode}
        url={profileCover(user)}
        customUrl={user.coverKey ? publicImage(user.coverKey) : ""}
      />
      <ProviderAvatar
        name={user.name}
        src={userPhoto(user)}
        presetId={user.avatarPresetId}
        large
      />
      <h1>Mi perfil</h1>
      <p>
        {user.name} · {user.email}
      </p>
      <div className="panel">
        <AvatarPicker
          selected={user.avatarPresetId}
          mode={user.avatarMode}
          photoUrl={
            user.photoKey ? publicImage(user.photoKey) : (user.image ?? "")
          }
        />
      </div>
      <p>
        Si quieres crear planes, completa tu perfil de guía o anfitrión local.
      </p>
      <Link className="button" href="/become-provider">
        Crear mi perfil de guía o anfitrión
      </Link>
    </section>
  );
}
