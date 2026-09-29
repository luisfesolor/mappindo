import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { signedInPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { avatarSelect } from "@/modules/auth/avatars";
import { TourCard } from "@/components/tour-card";
import { Action } from "@/components/action";
export const metadata = {
  title: "Tus planes guardados",
  robots: { index: false, follow: false },
};
export default async function Saved() {
  const user = await signedInPage("/saved");
  const [savedCount, plans] = await Promise.all([
    db().savedPlan.count({ where: { userId: user.id } }),
    db().tour.findMany({
      where: {
        savedBy: { some: { userId: user.id } },
        status: "PUBLISHED",
        moderationBlockedAt: null,
        provider: { user: { suspendedAt: null } },
      },
      include: {
        provider: { include: { user: { select: avatarSelect } } },
        images: { orderBy: { position: "asc" }, take: 1 },
      },
    }),
  ]);
  return (
    <section className="wrap page-shell">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">A TU RITMO</p>
          <h1>Tus planes guardados</h1>
        </div>
      </div>
      <div className={plans.length === 1 ? "saved-single" : undefined}>
        {plans.length ? (
          <>
            {savedCount > plans.length && (
              <p className="saved-availability-note">
                Algunos de tus planes guardados ya no están disponibles. Los
                conservamos en tu lista.
              </p>
            )}
            <div className="home-tour-grid">
              {plans.map((t) => (
                <TourCard key={t.id} tour={t} />
              ))}
            </div>
          </>
        ) : (
          <div className="empty saved-empty">
            <h2>
              {savedCount
                ? "Tus guardados siguen aquí."
                : "Todavía queda ciudad."}
            </h2>
            <p>
              {savedCount
                ? "Los planes que guardaste no están disponibles por ahora. Los conservamos en tu lista para cuando vuelvan."
                : "Guarda los planes que te llamen la atención y encuéntralos aquí."}
            </p>
            <Action href="/#planes">Explorar planes</Action>
          </div>
        )}
        {plans.length > 0 && (
          <aside className="saved-continuation">
            <h2>Todavía queda ciudad.</h2>
            <p>Descubre más planes creados por quienes conocen la ciudad.</p>
            <Link href="/#planes">
              Seguir explorando planes{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </aside>
        )}
      </div>
    </section>
  );
}
