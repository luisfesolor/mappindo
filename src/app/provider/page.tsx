import Link from "next/link";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { ProviderForm } from "@/components/provider-form";
import { Logout } from "@/components/logout";
import { Upload } from "@/components/upload";
export default async function Provider() {
  const user = await actor();
  const provider = user.provider;
  const tours = provider
    ? await db().tour.findMany({
        where: { providerId: provider.id },
        orderBy: { createdAt: "desc" },
      })
    : [];
  return (
    <section className="wrap">
      <div className="toolbar">
        <div>
          <p className="eyebrow">TU ESPACIO EN MAPPINDO</p>
          <h1>Hola, {user.name}.</h1>
        </div>
        <Logout />
      </div>
      {provider && (
        <>
          <div className="toolbar">
            <h2>Tus experiencias</h2>
            <Link className="button" href="/provider/experiences/new">
              Crear una experiencia
            </Link>
          </div>
          {tours.length === 0 ? (
            <p className="empty">
              Tu primera experiencia empieza con lo que conoces. Crea un
              recorrido y guárdalo como borrador.
            </p>
          ) : (
            <div className="stack">
              {tours.map((t) => (
                <article className="panel" key={t.id}>
                  <span className="badge">
                    {
                      {
                        DRAFT: "Borrador",
                        PUBLISHED: "Publicada",
                        PAUSED: "Pausada",
                      }[t.status]
                    }
                  </span>
                  <h3>
                    <Link href={`/provider/experiences/${t.id}`}>{t.name}</Link>
                  </h3>
                  <p>{t.city}</p>
                </article>
              ))}
            </div>
          )}
          <h2>Tu verificación</h2>
          <div className="columns">
            {provider.verifications
              .filter(
                (v) =>
                  v.kind === "IDENTITY" ||
                  provider.type === "PROFESSIONAL_GUIDE",
              )
              .map((v) => (
                <section className="panel stack" key={v.id}>
                  <h3>
                    {v.kind === "IDENTITY"
                      ? "Identidad"
                      : "Acreditación profesional"}
                  </h3>
                  <span className="badge">
                    {
                      {
                        NOT_STARTED: "Sin iniciar",
                        PENDING: "Pendiente de revisión",
                        APPROVED: "Aprobada",
                        REJECTED: "Rechazada",
                      }[v.status]
                    }
                  </span>
                  {v.status !== "APPROVED" && <Upload kind={v.kind} />}
                </section>
              ))}
          </div>
        </>
      )}
      <h2>{provider ? "Tu perfil" : "Cuéntanos quién eres"}</h2>
      <ProviderForm
        initial={
          provider
            ? {
                displayName: provider.displayName,
                city: provider.city,
                bio: provider.bio,
                type: provider.type,
                languages: provider.languages,
              }
            : undefined
        }
      />
    </section>
  );
}
