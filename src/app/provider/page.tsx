import { avatarIds } from "@/modules/auth/avatars";
import { Action } from "@/components/action";
import { CreatePlanCTA } from "@/components/create-plan-cta";
import { hasUploadedProfilePhoto } from "@/modules/auth/profile-photo";
import { CoverPicker } from "@/components/cover-picker";
import { ProfileMediaDialog } from "@/components/profile-media-dialog";
import { profileCover } from "@/modules/tours/presentation";
import { OwnerPlanActions } from "@/components/owner-plan-actions";
import {
  CalendarDays,
  ArrowRight,
  ImageIcon,
  ShieldCheck,
  Route,
} from "lucide-react";
import { categoryLabels } from "@/modules/tours/categories";
import Link from "next/link";
import { providerPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { ProviderForm } from "@/components/provider-form";
import { ProfilePresentation } from "@/components/profile-presentation";
import { publicProviderType } from "@/modules/providers/public-type";
import { providerPhoto, tourPhoto } from "@/modules/tours/presentation";
import { Photo } from "@/components/photo";
import { Upload } from "@/components/upload";
import { AvatarPicker } from "@/components/avatar-picker";
import { publicImage } from "@/modules/storage/s3";
export default async function Provider({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const editing = (await searchParams).edit === "1";
  const user = await providerPage();
  const p = user.provider;
  const [tours, verifications] = await Promise.all([
    db().tour.findMany({
      where: { providerId: p.id },
      include: { images: { orderBy: { position: "asc" }, take: 1 } },
      orderBy: { createdAt: "desc" },
    }),
    db().providerVerification.findMany({
      where: { providerId: p.id },
      include: {
        documents: { select: { id: true, description: true, createdAt: true } },
      },
    }),
  ]);
  const identity = verifications.find((v) => v.kind === "IDENTITY");
  const verified = identity?.status === "APPROVED";
  const professional =
    p.type !== "PROFESSIONAL_GUIDE" ||
    verifications.some(
      (v) => v.kind === "PROFESSIONAL" && v.status === "APPROVED",
    );
  const steps = [
    {
      done: hasUploadedProfilePhoto(user) || (user.avatarMode === "PRESET" && avatarIds.some(id => id === user.avatarPresetId)),
      label: "Agregar foto",
      href: "#profile-avatar",
    },
    { done: p.languages.length > 0, label: "Idiomas", href: "#profile" },
    {
      done: verified,
      label:
        identity?.status === "PENDING"
          ? "Identidad en revisión"
          : "Verifica tu identidad",
      href: "#verification",
    },
    ...(p.type === "PROFESSIONAL_GUIDE"
      ? [
          {
            done: professional,
            label: "Acreditación profesional",
            href: "#verification",
          },
        ]
      : []),
    {
      done: tours.some((t) => t.status === "PUBLISHED"),
      label: "Publica tu primer plan",
      href: tours.length ? "#tours" : "/provider/experiences/new",
    },
  ];
  const pending = steps.find((step) => !step.done);
  const states = {
    NOT_STARTED: "Sin enviar",
    PENDING: "Pendiente de revisión",
    APPROVED: "Aprobada",
    REJECTED: "Necesita correcciones",
  };
  const plans = (
    <section id="tours" className="profile-section">
      <div className="section-title owner-plans-heading">
        <h2 className="profile-section-heading">Tus planes</h2>
        <Link className="text-action" href="/provider/bookings">
          <CalendarDays size={18} aria-hidden="true" /> Reservas recibidas
        </Link>
      </div>
      {tours.length ? (
        <div className="provider-tours">
          {tours.map((t) => (
            <article className="panel provider-tour" key={t.id}>
              {tourPhoto(t) ? (
                <Photo src={tourPhoto(t)} alt={t.name} />
              ) : (
                <div className="plan-no-cover">
                  <ImageIcon size={24} />
                  <span>Sin portada</span>
                </div>
              )}
              <div>
                <span className="badge">
                  {
                    {
                      DRAFT: "Plan en borrador",
                      PUBLISHED: "Plan publicado",
                      PAUSED: "Plan pausado",
                    }[t.status]
                  }
                </span>
                <h3>{t.name}</h3>
                <p>
                  {t.city} ·{" "}
                  {categoryLabels[
                    t.categoryId as keyof typeof categoryLabels
                  ] || t.categoryId}{" "}
                  · ${t.priceCop.toLocaleString("es-CO")} COP
                </p>
              </div>
              <OwnerPlanActions id={t.id} name={t.name} status={t.status} />
            </article>
          ))}
        </div>
      ) : (
        <div className="panel provider-plans-empty">
          <h3>Aún no tienes planes publicados.</h3>
          <p>Puedes crear tu primer borrador cuando quieras.</p>
          {!verified && <p className="provider-empty-note">Para publicar, primero verificaremos tu identidad.</p>}
          {p.type === "PROFESSIONAL_GUIDE" && !professional && (
            <p className="provider-empty-note">También verificaremos tu acreditación profesional antes de publicar.</p>
          )}
          <CreatePlanCTA />
        </div>
      )}
    </section>
  );
  return (
    <ProfilePresentation
      p={p}
      cover={profileCover(user)}
      photo={providerPhoto({ ...p, user })}
      presetId={user.avatarPresetId}
      roles={user.roles}
      publicType={publicProviderType({ ...p, verifications })}
      verified={verified}
      verificationHref="/provider?edit=1#verification"
      coverEditor={
        <ProfileMediaDialog kind="cover">
          <CoverPicker
            embedded
            selected={user.coverPresetId}
            mode={user.coverMode}
            url={profileCover(user)}
            customUrl={user.coverKey ? publicImage(user.coverKey) : ""}
          />
        </ProfileMediaDialog>
      }
      avatarEditor={
        <ProfileMediaDialog kind="avatar">
          <AvatarPicker
            selected={user.avatarPresetId}
            mode={user.avatarMode}
            photoUrl={
              user.photoKey ? publicImage(user.photoKey) : ""
            }
          />
        </ProfileMediaDialog>
      }
      actions={
        <div className="owner-profile-controls">
          <Link
            className="button secondary"
            href={editing ? "/provider" : "/provider?edit=1#profile"}
          >
            {editing ? "Ver mi perfil" : "Editar perfil"}
          </Link>
        </div>
      }
    >
      <nav className="profile-nav" aria-label="Secciones de tu perfil">
        <div className="profile-nav-group">
          <a href={editing ? "#verification" : "/provider?edit=1#verification"}>
            <ShieldCheck size={18} aria-hidden="true" />
            Verificación
          </a>
          <span className="profile-nav-divider" aria-hidden="true" />
          <a href="#tours">
            <Route size={18} aria-hidden="true" />
            Planes ({tours.length})
          </a>
        </div>
      </nav>
      {editing ? (
        <div className="profile-grid">
          <aside className="profile-summary panel next-steps">
            <h2>Próximos pasos</h2>
            <p>
              {pending
                ? "Completa estos pasos para empezar a publicar."
                : "Tu perfil ya está listo y tienes planes publicados."}
            </p>
            <progress
              aria-label="Progreso de tu perfil"
              value={steps.filter((s) => s.done).length}
              max={steps.length}
            />
            <ul>
              {steps.map((step) => (
                <li key={step.label}>
                  <span aria-label={step.done ? "Completado" : "Pendiente"}>
                    {step.done ? "✓" : "○"}
                  </span>{" "}
                  {step.done ? (
                    step.label
                  ) : (
                    <Link href={step.href}>{step.label}</Link>
                  )}
                </li>
              ))}
            </ul>
            {pending ? (
              <Action href={pending.href}>
                {pending.label}
              </Action>
            ) : (
              <Link className="text-action" href={`/hosts/${p.id}`}>
                Ver perfil público <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
          </aside>
          <div className="profile-sections">
            <section id="profile" className="profile-section">
              <div className="section-title">
                <h2>Perfil público</h2>
                <p>
                  Esta información ayuda al viajero a conocer a quien lo
                  acompañará.
                </p>
              </div>
              <ProviderForm
                initial={{
                  displayName: p.displayName,
                  city: p.city,
                  bio: p.bio,
                  type: p.type,
                  languages: p.languages,
                }}
              />
            </section>
            <section id="verification" className="profile-section">
              <div className="section-title">
                <h2>Tu verificación</h2>
                <p>
                  Envía los documentos que correspondan a tu tipo de perfil.
                  Necesitas la aprobación antes de publicar.
                </p>
              </div>
              {verifications
                .filter(
                  (v) =>
                    v.kind === "IDENTITY" || p.type === "PROFESSIONAL_GUIDE",
                )
                .map((v) => (
                  <article className="panel verification-card" key={v.id}>
                    <div className="verification-heading">
                      <h3>
                        {v.kind === "IDENTITY"
                          ? "Documento de identidad"
                          : "Acreditación profesional"}
                      </h3>
                      <span
                        className={`badge ${v.status === "APPROVED" ? "approved" : ""}`}
                      >
                        {states[v.status]}
                      </span>
                    </div>
                    {v.publicFeedback && (
                      <p className="review-feedback">
                        Mensaje del equipo: {v.publicFeedback}
                      </p>
                    )}
                    {v.documents.length > 0 && (
                      <ul>
                        {v.documents.map((d) => (
                          <li key={d.id}>
                            {d.description || "Documento enviado"} ·{" "}
                            {d.createdAt.toLocaleDateString("es-CO")}
                          </li>
                        ))}
                      </ul>
                    )}
                    {v.status !== "APPROVED" && v.documents.length < 5 && (
                      <Upload kind={v.kind} />
                    )}
                  </article>
                ))}
            </section>
            {plans}
          </div>
        </div>
      ) : (
        plans
      )}
    </ProfilePresentation>
  );
}
