import Link from "next/link";
import { adminReviews } from "@/modules/reviews/queries";
import { AdminReviewAction } from "./admin-review-action";
import styles from "@/app/admin/admin.module.css";
import reviewStyles from "./reviews.module.css";
export async function AdminReviews({
  filter,
  page,
}: {
  filter: string;
  page: number;
}) {
  const rows = await adminReviews(filter, page);
  const href = (f: string, p = 1) =>
    `/admin?section=reviews&filter=${f}&page=${p}`;
  return (
    <>
      <nav className={styles.nav} aria-label="Estado de las reseñas">
        {[
          ["", "Todas"],
          ["VISIBLE", "Publicadas"],
          ["HIDDEN", "Ocultas"],
        ].map(([value, label]) => (
          <Link
            key={value}
            href={href(value)}
            aria-current={filter === value ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {!rows.length && <p>No hay reseñas en este estado.</p>}
      <div className="stack">
        {rows.slice(0, 50).map((r) => (
          <article key={r.id} className="panel stack">
            <div className={reviewStyles.author}>
              <h2>{r.booking.tour.name}</h2>
              <span className={styles.badge}>
                {r.status === "VISIBLE" ? "Publicada" : "Oculta"}
              </span>
            </div>
            <p>
              {r.rating} de 5 estrellas · {r.booking.user.name}
            </p>
            <p className={reviewStyles.body}>{r.body}</p>
            <p>
              {r.booking.tour.provider.displayName} ·{" "}
              <time dateTime={r.createdAt.toISOString()}>
                {r.createdAt.toLocaleDateString("es-CO", {
                  dateStyle: "medium",
                  timeZone: "America/Bogota",
                })}
              </time>
            </p>
            <div className={reviewStyles.author}>
              <Link href={`/admin?section=plans&id=${r.booking.tour.id}`}>
                Ver plan
              </Link>
              <Link
                href={`/admin?section=providers&id=${r.booking.tour.provider.id}`}
              >
                Ver creador
              </Link>
              <AdminReviewAction id={r.id} status={r.status} />
            </div>
          </article>
        ))}
      </div>
      <nav className={styles.nav} aria-label="Páginas de reseñas">
        {page > 1 && <Link href={href(filter, page - 1)}>Anterior</Link>}
        <span>Página {page}</span>
        {rows.length > 50 && (
          <Link href={href(filter, page + 1)}>Siguiente</Link>
        )}
      </nav>
    </>
  );
}
