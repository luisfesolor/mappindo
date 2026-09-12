import { AccentDot } from "@/components/accent-dot";
import { publicProviderType } from "@/modules/providers/public-type";
import { avatarSelect } from "@/modules/auth/avatars";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { db } from "@/lib/db";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto, profileCover } from "@/modules/tours/presentation";
import { Languages } from "@/components/languages";
import { Photo } from "@/components/photo";
import { HostType, IdentityStatus } from "@/components/host-status";
export const metadata = { title: "Guías y anfitriones locales" };
export default async function Hosts() {
  const hosts = await db().providerProfile.findMany({
    where: {
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED" } },
    },
    include: {
      user: { select: avatarSelect },
      verifications: { select: { kind: true, status: true } },
      tours: {
        where: { status: "PUBLISHED" },
        include: { images: { orderBy: { position: "asc" }, take: 1 } },
        take: 1,
      },
      _count: { select: { tours: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: { displayName: "asc" },
    take: 60,
  });
  return (
    <section className="wrap hosts-catalog">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">GUÍAS LOCALES</p>
          <h1>
            Elige con quién conocer la ciudad
            <AccentDot />
          </h1>
          <p>
            Guías profesionales y anfitriones locales con planes para compartir.
          </p>
          <p className="catalog-count">{hosts.length} perfiles con planes</p>
        </div>
      </div>
      {hosts.length ? (
        <div className="hosts-grid">
          {hosts.map((h) => (
            <article className="host-card" key={h.id}>
              <div className="host-card-cover">
                <Photo src={profileCover(h.user)} alt="" />
                <span>
                  <MapPin size={14} />
                  {h.city}
                </span>
              </div>
              <div className="host-card-body">
                <ProviderAvatar
                  name={h.displayName}
                  src={providerPhoto(h)}
                  presetId={h.user.avatarPresetId}
                  large
                />
                <h2>
                  <Link href={`/hosts/${h.id}`}>{h.displayName}</Link>
                </h2>
                <HostType type={publicProviderType(h)} />
                <IdentityStatus
                  verified={h.verifications.some(
                    (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
                  )}
                />
                <p className="host-card-bio">
                  {h.bio ||
                    "Descubre los planes que ha preparado para conocer su ciudad."}
                </p>
                <Languages codes={h.languages} />
                <div className="host-card-footer">
                  <span>
                    {h._count.tours}{" "}
                    {h._count.tours === 1
                      ? "plan publicado"
                      : "planes publicados"}
                  </span>
                  <Link href={`/hosts/${h.id}`}>
                    Ver perfil
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
              </div>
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
