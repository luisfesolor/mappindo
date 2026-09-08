import { avatarSelect } from "@/modules/auth/avatars";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto } from "@/modules/tours/presentation";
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
      user: { select: avatarSelect },
      verifications: true,
      tours: { where: { status: "PUBLISHED" } },
    },
  });
  if (!p) notFound();
  return (
    <section className="wrap narrow">
      <p className="eyebrow">{p.city}</p>
      <ProviderAvatar
        name={p.displayName}
        src={providerPhoto(p)}
        presetId={p.user.avatarPresetId}
        large
      />
      <h1>{p.displayName}</h1>
      <p>
        {p.type === "PROFESSIONAL_GUIDE"
          ? "Guía profesional"
          : "Anfitrión local"}
      </p>
      {p.verifications
        .filter((v) => v.status === "APPROVED")
        .map((v) => (
          <p className="badge" key={v.id}>
            {v.kind === "IDENTITY"
              ? "Identidad verificada"
              : "Acreditación profesional verificada"}
          </p>
        ))}
      <p>{p.bio}</p>
      <p>Idiomas: {p.languages.join(", ").toUpperCase()}</p>
      <h2>Sus planes</h2>
      {p.tours.map((t) => (
        <p key={t.id}>
          <Link href={`/experiences/${t.citySlug}/${t.slug}`}>{t.name}</Link>
        </p>
      ))}
    </section>
  );
}
