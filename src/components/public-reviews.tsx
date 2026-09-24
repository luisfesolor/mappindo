import type { publicPlanReviews } from "@/modules/reviews/queries";
import { ProviderAvatar } from "./provider-avatar";
import { publicImage } from "@/modules/storage/s3";
import styles from "./reviews.module.css";
import { Pagination } from "./pagination";
export function PublicReviews({
  rows,
  pagination,
  href,
}: {
  rows: Awaited<ReturnType<typeof publicPlanReviews>>["rows"];
  pagination: Awaited<ReturnType<typeof publicPlanReviews>>["pagination"];
  href: (page: number) => string;
}) {
  return (
    <section aria-labelledby="traveler-reviews">
      <h2 id="traveler-reviews">Lo que dicen los viajeros</h2>
      {!rows.length ? (
        <p>
          Aún no hay reseñas. Las opiniones aparecerán después de realizar el
          plan.
        </p>
      ) : (
        <div className={styles.list}>
          {rows.map((r) => (
            <article key={r.id} className={styles.review}>
              <div className={styles.author}>
                <ProviderAvatar
                  name={r.booking.user.name}
                  presetId={r.booking.user.avatarPresetId}
                  src={
                    r.booking.user.avatarMode === "CUSTOM" &&
                    r.booking.user.photoKey
                      ? publicImage(r.booking.user.photoKey)
                      : undefined
                  }
                />
                <strong>{r.booking.user.name}</strong>
              </div>
              <p aria-label={`${r.rating} de 5 estrellas`}>
                {"★".repeat(r.rating)}
                {"☆".repeat(5 - r.rating)}
              </p>
              <p className={styles.body}>{r.body}</p>
              <div className={styles.meta}>
                <time dateTime={r.createdAt.toISOString()}>
                  {r.createdAt.toLocaleDateString("es-CO", {
                    dateStyle: "medium",
                    timeZone: "America/Bogota",
                  })}
                </time>
                <span>Reserva verificada</span>
              </div>
            </article>
          ))}
        </div>
      )}
      <Pagination
        page={pagination.page}
        pages={pagination.pages}
        href={href}
        label="Páginas de reseñas"
        className={styles.pagination}
      />
    </section>
  );
}
