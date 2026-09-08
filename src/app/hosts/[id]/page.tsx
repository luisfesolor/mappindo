import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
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
    include: { verifications: true, tours: { where: { status: "PUBLISHED" } } },
  });
  if (!p) notFound();
  return (
    <section className="wrap narrow">
      <p className="eyebrow">{p.city}</p>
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
      <h2>Sus experiencias</h2>
      {p.tours.map((t) => (
        <p key={t.id}>
          <Link href={`/experiences/${t.citySlug}/${t.slug}`}>{t.name}</Link>
        </p>
      ))}
    </section>
  );
}
