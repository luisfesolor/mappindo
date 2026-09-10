import { StaffBadge } from "@/components/staff-badge";
import { publicProviderType } from "@/modules/providers/public-type";
import { avatarSelect } from "@/modules/auth/avatars";
import { notFound } from "next/navigation";
import Link from "next/link";
import { MapPin, ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto, profileCover } from "@/modules/tours/presentation";
import { Photo } from "@/components/photo";
import { Languages } from "@/components/languages";
import { HostType, IdentityStatus } from "@/components/host-status";
import { TourCard } from "@/components/tour-card";
export const dynamic = "force-dynamic";
export default async function Host({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = await db().providerProfile.findFirst({
    where: {
      id,
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED" } },
    },
    include: {
      user: { select: { ...avatarSelect, roles: { select: { role: true } } } },
      verifications: true,
      tours: {
        where: { status: "PUBLISHED" },
        include: { images: { orderBy: { position: "asc" }, take: 1 } },
        orderBy: { publishedAt: "desc" },
      },
    },
  });
  if (!p) notFound();
  const cover = profileCover(p.user);
  const verified = p.verifications.some(
    (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
  );
  return (
    <div className="public-host">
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
      <div className="wrap host-profile-content">
        <div className="host-profile-avatar">
          <ProviderAvatar
            name={p.displayName}
            src={providerPhoto(p)}
            presetId={p.user.avatarPresetId}
            large
          />
        </div>
        <div className="host-profile-intro">
          <div>
            <p className="eyebrow">CONOCE A QUIEN TE ACOMPAÑA</p>
            <h1>{p.displayName}</h1>
            <StaffBadge roles={p.user.roles} />
            <HostType type={publicProviderType(p)} />
            <div className="host-verifications">
              <IdentityStatus verified={verified} />
              {publicProviderType(p) === "PROFESSIONAL_GUIDE" && (
                <span className="professional-note">
                  Acreditación profesional verificada
                </span>
              )}
            </div>
          </div>
          <a className="button secondary" href="#host-plans">
            Ver sus {p.tours.length} planes
          </a>
        </div>
        <div className="host-about">
          <div>
            <h2>Sobre {p.displayName.split(" ")[0]}</h2>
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
        <section id="host-plans" className="profile-section">
          <div className="host-section-heading">
            <h2>Sus planes</h2>
            <span>
              {p.tours.length} planes · {p.city}
            </span>
          </div>
          <div className="discovery-grid host-plans-grid">
            {p.tours.map((t) => (
              <TourCard key={t.id} tour={{ ...t, provider: p }} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
