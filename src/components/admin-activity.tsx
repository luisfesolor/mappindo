import Link from "next/link";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import styles from "@/app/admin/admin.module.css";
export async function AdminActivity({ targets }: { targets?: string[] }) {
  await admin();
  const actions = await db().adminAction.findMany({
    where: targets ? { targetId: { in: targets } } : {},
    include: { actor: { select: { name: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 8,
  });
  if (!actions.length)
    return (
      <section className={`panel ${styles.activity}`}>
        <h2>Actividad reciente</h2>
        <p>
          No hay acciones administrativas registradas
          {targets ? " para este elemento" : ""}.
        </p>
      </section>
    );
  const ids = actions.map((a) => a.targetId);
  const [users, plans, verifications, documents, categories, cities] = await Promise.all([
    db().user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    }),
    db().tour.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    }),
    db().providerVerification.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        kind: true,
        provider: { select: { displayName: true } },
      },
    }),
    db().verificationDocument.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        verification: {
          select: {
            id: true,
            kind: true,
            provider: { select: { displayName: true } },
          },
        },
      },
    }),
    db().tourCategory.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
    db().operatingCity.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
  ]);
  const now = new Date().getTime();
  const items = actions.map((a) => {
    const u = users.find((u) => u.id === a.targetId);
    const p = plans.find((p) => p.id === a.targetId);
    const v =
      verifications.find((v) => v.id === a.targetId) ||
      documents.find((d) => d.id === a.targetId)?.verification;
    const verbs: Record<string, string> = {
      SPONSOR_CREATED: "creó la marca",
      SPONSOR_UPDATED: "actualizó la marca",
      SPONSORSHIP_CREATED: "creó la campaña",
      SPONSORSHIP_UPDATED: "actualizó la campaña",
      SPONSORSHIP_PAUSED: "pausó una campaña de",
      SPONSORSHIP_ENDED: "finalizó una campaña de",
      SPONSORSHIP_ASSET_UPLOADED: "subió un creativo para",
      HOME_CONTENT_UPDATED: "actualizó los textos de",
      HOME_FEATURED_UPDATED: "cambió la selección y el orden de destacados de",
      USER_ROLE_CHANGED: "cambió los roles de",
      USER_TYPE_CHANGED: "cambió el tipo de creador de",
      USER_VERIFICATION_CHANGED: "cambió una verificación de",
      PLAN_PAUSED: "retiró el plan",
      USER_SUSPENDED: "suspendió a",
      USER_REACTIVATED: "reactivó a",
      VERIFICATION_APPROVED: "aprobó",
      VERIFICATION_REJECTED: "rechazó",
      DOCUMENT_ACCESSED: "consultó un documento privado",
      PLATFORM_OPERATION_UPDATED: "actualizó los controles de operación de",
      PROVIDER_ONBOARDING_UPDATED: "actualizó las nuevas altas de creadores de",
      CATEGORY_STATE_UPDATED: "cambió el estado de la categoría",
      CATEGORY_ORDER_UPDATED: "cambió el orden de la categoría",
      CITY_STATE_UPDATED: "cambió el estado de la ciudad",
      CITY_ORDER_UPDATED: "cambió el orden de la ciudad",
    };
    const commercial = a.action.startsWith("SPONSOR");
    const label = a.targetId === "platform" ? "Mappindo" : categories.find((x) => x.id === a.targetId)?.name || cities.find((x) => x.id === a.targetId)?.name || (commercial ? (a.action.endsWith("CREATED") || a.action.endsWith("UPDATED") ? a.note : "Patrocinios") : a.targetId === "home" ? "Home" : v
      ? `${v.kind === "IDENTITY" ? "identidad" : "credencial profesional"} de ${v.provider.displayName}`
      : p?.name || u?.name || "");
    const href = a.targetId === "platform" ? "/admin?section=settings&tab=operations" : categories.some((x) => x.id === a.targetId) || cities.some((x) => x.id === a.targetId) ? "/admin?section=settings&tab=catalog" : commercial ? "/admin?section=content&tab=sponsorships" : a.targetId === "home" ? "/admin?section=content" : v
      ? `/admin?section=verifications&id=${encodeURIComponent(v.id)}`
      : p
        ? `/admin?section=plans&id=${encodeURIComponent(p.id)}`
        : u
          ? `/admin?section=users&id=${encodeURIComponent(u.id)}`
          : undefined;
    const mins = Math.max(0, Math.floor((now - a.createdAt.getTime()) / 60000));
    return (
      <li key={a.id} className={styles.activityRow}>
        <div>
          <strong>{a.actor.name}</strong>{" "}
          {verbs[a.action] || "registró una acción administrativa"}{" "}
          {href ? <Link href={href}>{label}</Link> : label}
        </div>
        <time
          dateTime={a.createdAt.toISOString()}
          title={a.createdAt.toLocaleString("es-CO", {
            timeZone: "America/Bogota",
          })}
        >
          {mins < 1
            ? "Ahora"
            : mins < 60
              ? `Hace ${mins} min`
              : mins < 1440
                ? `Hace ${Math.floor(mins / 60)} h`
                : `Hace ${Math.floor(mins / 1440)} días`}
        </time>
      </li>
    );
  });
  return (
    <section className={`panel ${styles.activity}`}>
      <h2>Actividad reciente</h2>
      {items.length ? (
        <>
          <ul>{items.slice(0, 5)}</ul>
          {items.length > 5 && (
            <details>
              <summary>
                Ver actividad · {items.length} registros recientes
              </summary>
              <ul>{items.slice(5)}</ul>
            </details>
          )}
        </>
      ) : (
        <p>
          No hay acciones administrativas registradas
          {targets ? " para este elemento" : ""}.
        </p>
      )}
    </section>
  );
}
