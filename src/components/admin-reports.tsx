import Link from "next/link";
import { db } from "@/lib/db";
import { reportReasons } from "@/modules/reports/domain";
import { AdminReportAction } from "./admin-report-action";
import styles from "@/app/admin/admin.module.css";
import reviewStyles from "./reviews.module.css";

const statuses = { OPEN: "Abierto", RESOLVED: "Resuelto", DISMISSED: "Descartado" } as const;

export async function AdminReports({ filter, page }: { filter: string; page: number }) {
  const status = filter === "RESOLVED" || filter === "DISMISSED" ? filter : "OPEN";
  const rows = await db().tourReport.findMany({
    where: { status },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    skip: (Math.max(1, Math.min(10000, Math.floor(page))) - 1) * 50,
    include: {
      reporter: { select: { name: true, email: true } },
      tour: { select: { id: true } },
      resolvedBy: { select: { name: true } },
    },
  });
  const href = (state: string, number = 1) =>
    `/admin?section=reports&filter=${state}&page=${number}`;
  return (
    <>
      <nav className={styles.nav} aria-label="Estado de los reportes">
        {(["OPEN", "RESOLVED", "DISMISSED"] as const).map((value) => (
          <Link key={value} href={href(value)} aria-current={status === value ? "page" : undefined}>
            {value === "OPEN" ? "Abiertos" : value === "RESOLVED" ? "Resueltos" : "Descartados"}
          </Link>
        ))}
      </nav>
      {!rows.length && <p>No hay reportes en este estado.</p>}
      <div className="stack">
        {rows.slice(0, 50).map((report) => (
          <article key={report.id} className="panel stack">
            <div className={styles.row}>
              <h2>{report.tourNameSnapshot}</h2>
              <span className={styles.badge} data-state={status}>{statuses[status]}</span>
            </div>
            <p>
              <time dateTime={report.createdAt.toISOString()}>
                {report.createdAt.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}
              </time>
              {" · "}{report.reporter.name} · {report.reporter.email}
            </p>
            <p><strong>Motivo:</strong> {reportReasons.find(([value]) => value === report.reason)?.[1]}</p>
            <p className={reviewStyles.body}>{report.details}</p>
            <div className={styles.row}>
              {report.tour ? (
                <Link href={`/admin?section=plans&id=${encodeURIComponent(report.tour.id)}`}>Ver plan en Admin</Link>
              ) : (
                <p>Plan ya no disponible · Ruta original: {report.tourPathSnapshot}</p>
              )}
              {status === "OPEN" && <AdminReportAction id={report.id} />}
            </div>
            {report.resolvedAt && (
              <p>Revisado por {report.resolvedBy?.name ?? "Admin"} el {report.resolvedAt.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}</p>
            )}
          </article>
        ))}
      </div>
      <nav className={styles.nav} aria-label="Páginas de reportes">
        {page > 1 && <Link href={href(status, page - 1)}>Anterior</Link>}
        <span>Página {page}</span>
        {rows.length > 50 && <Link href={href(status, page + 1)}>Siguiente</Link>}
      </nav>
    </>
  );
}
