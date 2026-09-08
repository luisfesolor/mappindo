import Link from "next/link";
import { Clock, Heart } from "lucide-react";
import { Photo } from "./photo";
import { ProviderAvatar } from "./provider-avatar";
import { providerPhoto, tourPhoto } from "@/modules/tours/presentation";
import type { DiscoveryTour } from "@/modules/tours/discovery";
export function TourCard({ tour: t }: { tour: DiscoveryTour }) {
  const href = `/experiences/${t.citySlug}/${t.slug}`;
  return (
    <article className="tour-card">
      <div className="card-visual">
        <Link href={href} aria-label={`Descubrir ${t.name}`}>
          <Photo src={tourPhoto(t)} alt={t.name} />
        </Link>
        <span className="card-city">{t.city}</span>
        <button
          className="save-placeholder"
          disabled
          aria-label="Guardar plan: próximamente"
          title="Guardados estará disponible próximamente"
        >
          <Heart size={20} />
        </button>
      </div>
      <p className="card-area">{t.area || "Zona por confirmar"}</p>
      <h3>
        <Link href={href}>{t.name}</Link>
      </h3>
      <Link className="card-host" href={`/hosts/${t.providerId}`}>
        <ProviderAvatar
          name={t.provider.displayName}
          src={providerPhoto(t.provider)}
        />
        <span>
          Con {t.provider.displayName} · {t.languages.join(" / ").toUpperCase()}
        </span>
      </Link>
      <div className="card-facts">
        <span>
          <Clock size={14} />{" "}
          {t.durationMinutes % 60 === 0
            ? `${t.durationMinutes / 60} horas`
            : `${t.durationMinutes} min`}{" "}
          · hasta {t.maxGuests}
        </span>
        <span>
          <strong>${t.priceCop.toLocaleString("es-CO")}</strong>{" "}
          <small>COP / persona</small>
        </span>
      </div>
    </article>
  );
}
