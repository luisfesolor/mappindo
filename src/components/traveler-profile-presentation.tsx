import type { ReactNode } from "react";
import { StaffBadge } from "./staff-badge";
import { Action } from "./action";
import { AccentEnding } from "./accent-dot";
import { Photo } from "./photo";
import { CoverPicker } from "./cover-picker";
import { ProfileMediaDialog } from "./profile-media-dialog";
import { ProviderAvatar } from "./provider-avatar";
import { AvatarPicker } from "./avatar-picker";
import {
  profileCover,
  userPhoto,
  type AvatarUser,
} from "@/modules/tours/presentation";
import { publicImage } from "@/modules/storage/s3";

export function TravelerProfilePresentation({
  user,
  editing = false,
  children,
}: {
  user: AvatarUser & {
    name: string;
    roles: { role: string }[];
    coverPresetId: string;
    coverMode: string;
    coverKey: string | null;
  };
  editing?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="public-host page-shell">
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
        {children}
      </div>
    </section>
  );
}
