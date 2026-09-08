import { avatarSelect } from "@/modules/auth/avatars";
import Link from "next/link";
import { db } from "@/lib/db";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto } from "@/modules/tours/presentation";
export const metadata = { title: "Guías y anfitriones locales" };
export default async function Hosts() {
  const hosts = await db().providerProfile.findMany({
    where: {
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED" } },
    },
    include: { user: { select: avatarSelect } },
    orderBy: { displayName: "asc" },
    take: 60,
  });
  return (
    <section className="wrap">
      <p className="eyebrow">PERSONAS QUE CONOCEN</p>
      <h1>Guías y anfitriones locales</h1>
      <p>Conoce a quienes crean los recorridos publicados en Mappindo.</p>
      {hosts.length ? (
        <div className="discovery-grid">
          {hosts.map((h) => (
            <article className="panel" key={h.id}>
              <ProviderAvatar
                name={h.displayName}
                src={providerPhoto(h)}
                large
              />
              <h2>
                <Link href={`/hosts/${h.id}`}>{h.displayName}</Link>
              </h2>
              <p>
                {h.city} ·{" "}
                {h.type === "LOCAL_HOST"
                  ? "Anfitrión local"
                  : "Guía profesional"}
              </p>
              <p>{h.languages.join(" / ").toUpperCase()}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty">
          Los perfiles aparecerán aquí cuando publiquen su primer plan.
        </p>
      )}
    </section>
  );
}
