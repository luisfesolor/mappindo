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
  const reputation = await reviewReputation({ tour: { providerId: p.id } });
  const cover = profileCover(p.user);
  const verified = p.verifications.some(
    (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
  );
  return (
    <ProfilePresentation
      p={p}
      cover={cover}
      photo={providerPhoto(p)}
      presetId={p.user.avatarPresetId}
      roles={p.user.roles}
      publicType={publicProviderType(p)}
      verified={verified}
      actions={
        <a className="button secondary" href="#host-plans">
          Ver {p.tours.length === 1 ? "su" : "sus"}{" "}
          {planCountLabel(p.tours.length)}
        </a>
      }
    >
      <section className="profile-section" aria-label="Reseñas verificadas">
        <ReviewSummary {...reputation} verified />
        {!reputation.count && <p>Aún no hay reseñas verificadas.</p>}
      </section>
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
  );
}
