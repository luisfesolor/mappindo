import { Languages } from "./languages";
import { SavePlan } from "./save-plan";
import { savedPlans } from "@/modules/tours/saved";
import Link from "next/link";
import { Clock } from "lucide-react";
import { Photo } from "./photo";
import { ProviderAvatar } from "./provider-avatar";
import { providerPhoto, tourPhoto } from "@/modules/tours/presentation";
import type { DiscoveryTour } from "@/modules/tours/discovery";
export async function TourCard({ tour: t }: { tour: DiscoveryTour }) {
  const saved = await savedPlans();
  const href = `/experiences/${t.citySlug}/${t.slug}`;
  return (
    <article className="tour-card">
      <div className="card-visual">
        <Link href={href} aria-label={`Descubrir ${t.name}`}>
          <Photo src={tourPhoto(t)} alt={t.name} />
        </Link>
        <span className="card-city">{t.city}</span>
        <SavePlan
          id={t.id}
          name={t.name}
          initialSaved={saved.ids.has(t.id)}
          authenticated={saved.authenticated}
        />
      </div>
      <p className="card-area">{t.area || "Zona por confirmar"}</p>
      <h3>
        <Link href={href}>{t.name}</Link>
      </h3>
      {t.description.trim() && (
        <p className="card-description">{t.description}</p>
      )}
      <Link className="card-host" href={`/hosts/${t.providerId}`}>
        <ProviderAvatar
          name={t.provider.displayName}
          src={providerPhoto(t.provider)}
        />
        <span>Con {t.provider.displayName}</span>
      </Link>
      <Languages codes={t.languages} />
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
