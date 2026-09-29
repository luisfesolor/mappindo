"use client";

import { ProviderForm } from "./provider-form";
import type { OperationSettings } from "@/modules/platform/operations";
import { AccentEnding } from "./accent-dot";
import { useCreatePlanEntry } from "./create-plan-entry";
import { CREATE_PLAN_PATH } from "@/modules/auth/return-to";

export function ProviderOnboarding({ settings, returnTo = CREATE_PLAN_PATH, expandable = false }: {
  settings: OperationSettings;
  returnTo?: string;
  expandable?: boolean;
}) {
  const { open, pending } = useCreatePlanEntry();
  const availableTypes = [
    ...(settings.localHostOnboardingEnabled ? ["LOCAL_HOST" as const] : []),
    ...(settings.professionalGuideOnboardingEnabled ? ["PROFESSIONAL_GUIDE" as const] : []),
  ];
  return <section className="profile-section provider-onboarding" aria-labelledby="provider-invite-heading">
    <div className="provider-onboarding-intro">
      <p className="eyebrow">COMPARTE TU CIUDAD</p>
      <h2 id="provider-invite-heading"><AccentEnding text={expandable ? "Comparte tu ciudad con viajeros." : "Crea tu perfil de guía o anfitrión."} /></h2>
      <p>{expandable ? "Crea planes con tus lugares favoritos y acompaña a otros a descubrirlos." : "Cuéntanos sobre ti y empieza a crear planes para compartir tu ciudad."}</p>
    </div>
    {expandable ? <button type="button" className="provider-onboarding-toggle" disabled={pending}
      onClick={(event) => void open(CREATE_PLAN_PATH, event.currentTarget)}>
      Crear mi perfil de guía o anfitrión
    </button> : <div className="provider-onboarding-content">
      <p className="provider-onboarding-help">Para publicar planes, verificaremos tu identidad.</p>
      {availableTypes.length ? <ProviderForm returnTo={returnTo} availableTypes={availableTypes} />
        : <p role="status">Las nuevas altas de guías y anfitriones están temporalmente pausadas.</p>}
    </div>}
  </section>;
}
