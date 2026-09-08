import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { VerificationReview } from "@/components/verification-review";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Administración",
  robots: { index: false, follow: false },
};
export default async function Admin() {
  await admin();
  const pending = await db().providerVerification.findMany({
    where: { status: "PENDING" },
    include: { provider: true, documents: true },
    take: 50,
    orderBy: { createdAt: "asc" },
  });
  const actions = await db().adminAction.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return (
    <section className="wrap">
      <h1>Revisión de guías y anfitriones</h1>
      <p>{pending.length} solicitudes pendientes en esta página.</p>
      <div className="stack">
        {pending.map((v) => (
          <section className="panel stack" key={v.id}>
            <h2>{v.provider.displayName}</h2>
            <p>
              {v.kind === "IDENTITY" ? "Identidad" : "Acreditación profesional"}
            </p>
            {v.documents.map((d, i) => (
              <a
                key={d.id}
                href={`/api/admin/documents/${d.id}`}
                target="_blank"
                rel="noreferrer"
              >
                {d.description || `Documento ${i + 1}`} · descarga privada
              </a>
            ))}
            <VerificationReview id={v.id} />
          </section>
        ))}
      </div>
      <h2>Últimas acciones</h2>
      <ul>
        {actions.map((a) => (
          <li key={a.id}>
            {a.createdAt.toISOString()} · {a.action} · {a.targetId}
          </li>
        ))}
      </ul>
    </section>
  );
}
