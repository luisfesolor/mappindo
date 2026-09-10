import Link from "next/link";
import { signedInPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { avatarSelect } from "@/modules/auth/avatars";
import { TourCard } from "@/components/tour-card";
export const metadata = { title: "Tus planes guardados" };
export default async function Saved() {
  const user = await signedInPage("/saved");
  const plans = await db().tour.findMany({
    where: {
      savedBy: { some: { userId: user.id } },
      status: "PUBLISHED",
      provider: { user: { suspendedAt: null } },
    },
    include: {
      provider: { include: { user: { select: avatarSelect } } },
      images: { orderBy: { position: "asc" }, take: 1 },
    },
  });
  return (
    <section className="wrap">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">A TU RITMO</p>
          <h1>Tus planes guardados</h1>
        </div>
      </div>
      {plans.length ? (
        <div className="discovery-grid">
          {plans.map((t) => (
            <TourCard key={t.id} tour={t} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <p>Aún no tienes planes guardados disponibles.</p>
          <Link href="/">Descubrir planes</Link>
        </div>
      )}
      <aside className="saved-continuation"><h2>Todavía queda ciudad.</h2><Link href="/">Sigue explorando planes →</Link></aside>
    </section>
  );
}
