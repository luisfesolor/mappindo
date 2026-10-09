import { planCountLabel } from "@/modules/reviews/ranking";
import { reviewReputation } from "@/modules/reviews/queries";
import { ReviewSummary } from "@/components/review-summary";
import { ProfilePresentation } from "@/components/profile-presentation";
import { publicProviderType } from "@/modules/providers/public-type";
import { avatarSelect } from "@/modules/auth/avatars";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { providerPhoto, profileCover } from "@/modules/tours/presentation";
import { TourCard } from "@/components/tour-card";
import { cache } from "react";
import { publicMetadata } from "@/lib/site-metadata";
import { StructuredData } from "@/components/structured-data";
import { metadataExcerpt, publicHostData } from "@/lib/structured-data";
export const dynamic = "force-dynamic";
const publicHost = cache((id: string) => db().providerProfile.findFirst({
    where: {
      id,
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED", moderationBlockedAt: null } },
    },
    include: {
      user: { select: { ...avatarSelect, roles: { select: { role: true } } } },
      verifications: { select: { kind: true, status: true } },
      tours: {
        where: { status: "PUBLISHED", moderationBlockedAt: null },
        include: { images: { orderBy: { position: "asc" }, take: 1 } },
        orderBy: { publishedAt: "desc" },
      },
    },
  }));
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await publicHost(id);
  if (!profile) notFound();
  const type = publicProviderType(profile) === "PROFESSIONAL_GUIDE" ? "Guía profesional" : "Anfitrión local";
  const description = metadataExcerpt(`${type} en ${profile.city}. ${profile.bio || "Conoce sus planes y elige el recorrido que más te interese."}`);
  return publicMetadata(`${profile.displayName} · ${profile.city}`, description, `/hosts/${encodeURIComponent(id)}`, providerPhoto(profile) || undefined);
}
export default async function Host({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await publicHost(id);
  if (!p) notFound();
  const reputation = await reviewReputation({ tour: { providerId: p.id } });
  const cover = profileCover(p.user);
  const verified = p.verifications.some(
    (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
  );
  return (
    <>
    <StructuredData data={publicHostData(p, p.user.avatarMode === "CUSTOM" && (p.user.photoKey || p.user.image) ? providerPhoto(p) : undefined)} />
    <ProfilePresentation
      p={p}
      cover={cover}
      photo={providerPhoto(p)}
      presetId={p.user.avatarPresetId}
      roles={p.user.roles}
      publicType={publicProviderType(p)}
      verified={verified}
      reputation={
        reputation.count ? <ReviewSummary {...reputation} verified /> : <p>Aún no hay reseñas verificadas.</p>
      }
      actions={
        <a className="button secondary" href="#host-plans">
          Ver {p.tours.length === 1 ? "su" : "sus"}{" "}
          {planCountLabel(p.tours.length)}
        </a>
      }
    >
      <section id="host-plans" className="profile-section">
        <div className="host-section-heading">
          <h2 className="profile-section-heading">Sus planes</h2>
          <span>
            {planCountLabel(p.tours.length)} · {p.city}
          </span>
        </div>
        <div className="discovery-grid host-plans-grid">
          {p.tours.map((t) => (
            <TourCard key={t.id} tour={{ ...t, provider: p }} />
          ))}
        </div>
      </section>
    </ProfilePresentation>
    </>
  );
}
