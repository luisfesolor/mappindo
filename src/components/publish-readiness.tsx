import Link from "next/link";
import { missingProviderApproval } from "@/modules/tours/policy";

export function PublishReadiness({ provider, hasCover }: {
  provider: { type: string; verifications: { kind: string; status: string }[] };
  hasCover: boolean;
}) {
  const missingIdentity = missingProviderApproval(provider);
  const status = provider.verifications.find(v => v.kind === "IDENTITY")?.status;
  const pending = status === "PENDING";
  const rejected = status === "REJECTED";
  return <section className="publish-readiness">
    <h3>Tu borrador está listo para guardar</h3>
    <p>{!missingIdentity
      ? "Puedes guardar tu plan o publicarlo cuando cumpla los requisitos del plan y los términos vigentes."
      : pending || rejected
        ? "Puedes guardar tu plan ahora."
        : "Puedes guardar tu plan ahora. Para publicarlo, necesitamos verificar tu identidad."}</p>
    {missingIdentity && pending && <p role="status">Tu identidad está en revisión. Te avisaremos cuando termine.</p>}
    {missingIdentity && rejected && <p role="status">Tu identidad necesita correcciones para poder publicar.</p>}
    {missingIdentity && !pending && <div className="publish-readiness-action">
      <Link className="button secondary" href="/provider?edit=1#verification">
        {rejected ? "Revisar identidad" : "Completar perfil"}
      </Link>
    </div>}
    {!hasCover && <p>Agrega una foto de portada al plan antes de publicar.</p>}
  </section>;
}
