import type { ReactNode } from "react";
import Link from "next/link";
import { MapPin, ArrowLeft } from "lucide-react";
import { Photo } from "./photo";
import { ProviderAvatar } from "./provider-avatar";
import { Languages } from "./languages";
import { HostType, IdentityStatus } from "./host-status";
import { StaffBadge } from "./staff-badge";
import { AccentEnding } from "./accent-dot";
export function ProfilePresentation({
  p,
  cover,
  photo,
  presetId,
  roles,
  publicType,
  professionalVerified = true,
  verified,
  verificationHref,
  reputation,
  coverEditor,
  avatarEditor,
  actions,
  children,
}: {
  p: { displayName: string; city: string; bio: string; languages: string[] };
  cover: string;
  photo: string;
  presetId: string;
  roles: { role: string }[];
  publicType: "LOCAL_HOST" | "PROFESSIONAL_GUIDE";
  professionalVerified?: boolean;
  verified: boolean;
  verificationHref?: string;
  reputation?: ReactNode;
  coverEditor?: ReactNode;
  avatarEditor?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="public-host">
      <div className="host-cover-media">
        <div className="host-hero">
          <Photo
            sizes="100vw"
            src={cover}
            alt={`Portada de ${p.displayName}`}
            priority
          />
          <Link className="host-back" href="/hosts">
            <ArrowLeft size={16} />
            Guías locales
          </Link>
          <span className="host-city-stamp">
            <MapPin size={15} />
            {p.city}
          </span>
        </div>
        {coverEditor}
      </div>
      <div className="wrap host-profile-content">
        <div className="host-profile-avatar">
          <ProviderAvatar
            name={p.displayName}
            src={photo}
            presetId={presetId}
            large
          />
          {avatarEditor}
        </div>
        <div className="host-profile-intro">
          <div>
            <p className="eyebrow">CONOCE A QUIEN TE ACOMPAÑA</p>
            <h1>
              <AccentEnding text={p.displayName} />
            </h1>
            <div className="profile-badges">
              <StaffBadge roles={roles} />
              <HostType type={publicType} />
            </div>
            <div className="host-verifications">
              {!verified && verificationHref ? (
                <Link className="identity-action" href={verificationHref}>
                  <IdentityStatus verified={false} />
                </Link>
              ) : (
                <IdentityStatus verified={verified} />
              )}
              {publicType === "PROFESSIONAL_GUIDE" && (
                <span className="professional-note">
                  {professionalVerified ? "Acreditación profesional verificada" : "Acreditación profesional pendiente"}
                </span>
              )}
            </div>
            {reputation && <div className="host-reputation">{reputation}</div>}
          </div>
          {actions && <div className="profile-primary-action">{actions}</div>}
        </div>
        <div className="host-about">
          <div>
            <h2 className="profile-section-heading">
              Sobre {p.displayName.split(" ")[0]}
            </h2>
            <p>
              {p.bio ||
                "Conoce sus planes y elige el recorrido que más te interese."}
            </p>
          </div>
          <div className="host-language-block">
            <p className="eyebrow">PODEMOS CONVERSAR EN</p>
            <Languages codes={p.languages} />
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
