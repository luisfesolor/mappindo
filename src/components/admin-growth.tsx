import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import { dailyCounts } from "@/modules/admin/growth";
import styles from "@/app/admin/admin.module.css";
export async function AdminGrowth({
  start,
  registrations,
}: {
  start: Date;
  registrations: { createdAt: Date }[];
}) {
  await admin();
  const range = { gte: start, lt: new Date(start.getTime() + 30 * 86400000) };
  const [plans, approved] = await Promise.all([
    db().tour.findMany({
      where: { createdAt: range },
      select: { createdAt: true },
    }),
    db().providerVerification.findMany({
      where: { status: "APPROVED", reviewedAt: range },
      select: { reviewedAt: true },
    }),
  ]);
  const groups = [
    {
      title: "Usuarios registrados",
      dates: registrations.map((r) => r.createdAt),
    },
    { title: "Planes creados", dates: plans.map((p) => p.createdAt) },
    {
      title: "Verificaciones aprobadas",
      dates: approved.flatMap((v) => (v.reviewedAt ? [v.reviewedAt] : [])),
    },
  ];
  return (
    <section className="stack">
      <h2>Actividad de Mappindo</h2>
      <div className={styles.growth}>
        {groups.map((g) => {
          const days = dailyCounts(g.dates, start);
          const max = Math.max(1, ...days.map((d) => d.count));
          return (
            <article className="panel stack" key={g.title}>
              <h3>{g.title}</h3>
              <strong className={styles.count}>{g.dates.length}</strong>
              <div
                className={styles.miniChart}
                role="img"
                aria-label={`${g.title}: ${g.dates.length} en los últimos 30 días.`}
              >
                {days.map((d) => (
                  <div className={styles.barSlot} key={d.day}>
                    <div
                      className={styles.bar}
                      style={{ height: `${(d.count / max) * 100}%` }}
                      title={`${d.day}: ${d.count}`}
                    />
                  </div>
                ))}
              </div>
              <small>
                Últimos 30 días · Colombia
                {g.title === "Verificaciones aprobadas"
                  ? " · aprobadas actualmente, por fecha de revisión"
                  : ""}
              </small>
              <details>
                <summary>Ver cifras</summary>
                <ul>
                  {days.map((d) => (
                    <li key={d.day}>
                      {d.day}: {d.count}
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
