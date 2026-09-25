import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
      <div className={plans.length === 1 ? "saved-single" : undefined}>
        {plans.length ? (
          <div className="home-tour-grid">
            {plans.map((t) => (
              <TourCard key={t.id} tour={t} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>Aún no tienes planes guardados disponibles.</p>
            <Link href="/#planes">
              Descubrir planes <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        )}
        <aside className="saved-continuation">
          <h2>Todavía queda ciudad.</h2>
          <p>Descubre más planes creados por quienes conocen la ciudad.</p>
          <Link href="/#planes">
            Seguir explorando planes <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </section>
  );
}
