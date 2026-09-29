import { AdminBookings } from "@/components/admin-bookings";
import { categoryLabel } from "@/modules/tours/categories";
import { AdminReviews } from "@/components/admin-reviews";
import { AdminReports } from "@/components/admin-reports";
import { AdminPaymentSettings } from "@/components/admin-payment-settings";
import { AdminOperations } from "@/components/admin-operations";
import { AdminCatalog } from "@/components/admin-catalog";
import { catalog, readOperationalSettings } from "@/modules/platform/operations";
import { getPaymentCollectionState } from "@/modules/payments/settings";
import { AdminHomeContent } from "@/components/admin-home-content";
import { AdminLegal } from "@/components/admin-legal";
import { legalInventory } from "@/modules/legal/service";
import { AdminSponsorships } from "@/components/admin-sponsorships";
import { adminSponsorships } from "@/modules/sponsorships/service";
import { readAdminHome, searchFeaturedPlans } from "@/modules/content/service";
import { AdminPlanModeration } from "@/components/admin-plan-moderation";
import { AdminDeletePlan } from "@/components/admin-delete-plan";
import { AdminStatePanel } from "@/components/admin-state-panel";
import { AdminGrowth } from "@/components/admin-growth";
import { AdminActionMenu } from "@/components/admin-action-menu";
import { AdminActivity } from "@/components/admin-activity";
import { adminSearch } from "@/modules/admin/search";
import { AdminShell } from "@/components/admin-shell";
import { AdminModeration } from "@/components/admin-moderation";
import { AdminAlert } from "@/components/admin-alert";
import { ArrowRight, Users, Map, ShieldCheck, UserRound, ExternalLink } from "lucide-react";
import { Photo } from "@/components/photo";
import { tourPhoto } from "@/modules/tours/presentation";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { admin } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { db } from "@/lib/db";
import { VerificationReview } from "@/components/verification-review";
import { ProviderAvatar } from "@/components/provider-avatar";
import { publicImage } from "@/modules/storage/s3";
import styles from "./admin.module.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: { absolute: "Mappindo | Panel de administración" },
  robots: { index: false, follow: false, noarchive: true },
};
const sections = {
  bookings: "Reservas",
  reviews: "Reseñas",
  settings: "Configuración",
  summary: "Resumen",
  content: "Contenido",
  legal: "Legales",
  verifications: "Verificaciones",
  providers: "Guías y anfitriones",
  plans: "Planes",
  reports: "Reportes",
  users: "Usuarios",
};
const statuses = {
  NOT_STARTED: "Sin iniciar",
  PENDING: "Pendiente",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
};
const date = (value: Date) =>
  value.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
const type = (value: string) =>
  value === "LOCAL_HOST" ? "Anfitrión" : "Guía profesional";
const kind = (value: string) =>
  value === "IDENTITY" ? "Identidad" : "Credencial profesional";
function Badge({
  status,
  children,
}: {
  status: string;
  children: React.ReactNode;
}) {
  return (
    <span className={styles.badge} data-state={status}>
      {children}
    </span>
  );
}
function Person({
  user,
  name,
}: {
  user: { photoKey: string | null; avatarMode: string; avatarPresetId: string };
  name: string;
}) {
  return (
    <span className={styles.person}>
      <ProviderAvatar
        name={name}
        presetId={user.avatarPresetId}
        src={
          user.avatarMode === "CUSTOM" && user.photoKey
            ? publicImage(user.photoKey)
            : undefined
        }
      />
      <strong>{name}</strong>
    </span>
  );
}
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let viewer;
  try {
    viewer = await admin();
  } catch (error) {
    if (error instanceof DomainError && error.status === 401)
      redirect("/login?returnTo=%2Fadmin");
    if (error instanceof DomainError && error.status === 403)
      return (
        <section className="wrap">
          <h1>Acceso restringido</h1>
          <p>Esta sección requiere una cuenta administradora.</p>
          <Link href="/">Volver al inicio</Link>
        </section>
      );
    throw error;
  }
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const section =
    typeof params.section === "string" &&
    Object.hasOwn(sections, params.section)
      ? (params.section as keyof typeof sections)
      : "summary";
  const filter = typeof params.filter === "string" ? params.filter : "";
  const page = Math.max(1, Math.min(10000, Number(params.page) || 1));
  const skip = (Math.floor(page) - 1) * 50;
  const id = typeof params.id === "string" ? params.id : undefined;
  const href = (s: string, f = "", p = 1) =>
    `/admin?${new URLSearchParams({ section: s, filter: f, page: String(p) })}`;
  let content;
  let hasNext = false;
  if (section === "bookings") {
    content = <AdminBookings params={params} />;
  } else if (section === "reviews") {
    content = <AdminReviews filter={filter} page={Math.floor(page)} />;
  } else if (section === "reports") {
    content = <AdminReports filter={filter} page={Math.floor(page)} />;
  } else if (section === "settings") {
    const tab = params.tab === "catalog" || params.tab === "payments" ? params.tab : "operations";
    content = (
      <>
        <nav className={styles.nav} aria-label="Configuración">
          {([ ["operations", "Operación"], ["catalog", "Catálogo"], ["payments", "Pagos"] ] as const).map(([key, label]) =>
            <Link key={key} href={`/admin?section=settings&tab=${key}`} aria-current={tab === key ? "page" : undefined}>{label}</Link>)}
        </nav>
        {tab === "operations" ? <AdminOperations initial={await readOperationalSettings()} />
          : tab === "catalog" ? <AdminCatalog {...await catalog()} />
          : <AdminPaymentSettings initial={await getPaymentCollectionState()} />}
      </>
    );
  } else if (section === "legal") {
    content = <AdminLegal groups={await legalInventory()} />;
  } else if (q) {
    const results = await adminSearch(q);
    content = (
      <>
        <p>Resultados para «{q}» · hasta 5 por grupo</p>
        {q.length < 2 ? (
          <AdminAlert>Escribe al menos dos caracteres.</AdminAlert>
        ) : (
          <>
            {[
              {
                label: "Usuarios",
                rows: results.users.map((u) => ({
                  id: u.id,
                  label: u.name,
                  detail: u.email,
                  href: `/admin?section=users&id=${encodeURIComponent(u.id)}`,
                })),
              },
              {
                label: "Planes",
                rows: results.plans.map((p) => ({
                  id: p.id,
                  label: p.name,
                  detail: "Plan",
                  href: `/admin?section=plans&id=${encodeURIComponent(p.id)}`,
                })),
              },
              {
                label: "Guías/anfitriones",
                rows: results.providers.map((p) => ({
                  id: p.id,
                  label: p.displayName,
                  detail: "Creador de planes",
                  href: `/admin?section=providers&id=${encodeURIComponent(p.id)}`,
                })),
              },
            ].map((group) => (
              <section className={styles.list} key={group.label}>
                <h2 className={styles.listTitle}>{group.label}</h2>
                {group.rows.length ? (
                  group.rows.map((row) => (
                    <Link
                      className={styles.searchResult}
                      key={row.id}
                      href={row.href}
                    >
                      <strong>{row.label}</strong>
                      <span>{row.detail}</span>
                      <span className="text-action">Ver <ArrowRight size={18} aria-hidden="true" /></span>
                    </Link>
                  ))
                ) : (
                  <p className={styles.empty}>
                    No encontramos {group.label.toLowerCase()} con esta
                    búsqueda.
                  </p>
                )}
              </section>
            ))}
          </>
        )}
        <Link href="/admin">Volver al resumen</Link>
      </>
    );
  } else if (section === "content") {
    const tab =
      params.tab === "featured" || params.tab === "sponsorships"
        ? params.tab
        : "home";
    const options = await searchFeaturedPlans("");
    const editor =
      tab === "sponsorships" ? (
        <AdminSponsorships data={await adminSponsorships()} options={options} />
      ) : (
        await (async () => {
          const home = await readAdminHome();
          return (
            <AdminHomeContent
              key={tab}
              mode={tab}
              initialCopy={home.copy}
              initialSelected={home.selected}
              options={options}
            />
          );
        })()
      );
    content = (
      <>
        <nav className={styles.contentNav} aria-label="Contenido del sitio">
          {[
            ["home", "Inicio"],
            ["featured", "Destacados"],
            ["sponsorships", "Patrocinios"],
          ].map(([id, label]) => (
            <Link
              key={id}
              href={`/admin?section=content&tab=${id}`}
              aria-current={tab === id ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          <Link href="/" target="_blank" rel="noopener noreferrer">
            Ver Home ↗
          </Link>
        </nav>
        {editor}
      </>
    );
  } else if (section === "summary") {
    // eslint-disable-next-line react-hooks/purity -- Dynamic server report uses one request timestamp, never a client render clock.
    const reportNow = Date.now();
    const today = new Date(reportNow - 5 * 3600000).toISOString().slice(0, 10);
    const start = new Date(`${today}T00:00:00-05:00`);
    start.setUTCDate(start.getUTCDate() - 29);
    const [pending, hosts, guides, plans, users, attention, registrations] =
      await Promise.all([
        db().providerVerification.count({ where: { status: "PENDING" } }),
        db().providerProfile.count({ where: { type: "LOCAL_HOST" } }),
        db().providerProfile.count({ where: { type: "PROFESSIONAL_GUIDE" } }),
        db().tour.count({ where: { status: "PUBLISHED" } }),
        db().user.count(),
        db().providerVerification.findMany({
          where: { status: "PENDING" },
          include: { provider: { include: { user: true } } },
          orderBy: { createdAt: "asc" },
          take: 5,
        }),
        db().user.findMany({
          where: {
            createdAt: {
              gte: start,
              lt: new Date(
                new Date(`${today}T00:00:00-05:00`).getTime() + 86400000,
              ),
            },
          },
          select: { createdAt: true },
        }),
      ]);
    content = (
      <>
        <div className={styles.metrics}>
          {[
            { label: "Usuarios totales", count: users, Icon: UserRound },
            {
              label: "Guías / anfitriones",
              count: hosts + guides,
              Icon: Users,
            },
            { label: "Planes publicados", count: plans, Icon: Map },
            {
              label: "Verificaciones pendientes",
              count: pending,
              Icon: ShieldCheck,
            },
          ].map(({ label, count, Icon }) => (
            <section className="panel" key={label}>
              <Icon size={22} aria-hidden="true" />
              <strong className={styles.count}>{count}</strong>
              <p>{label}</p>
            </section>
          ))}
        </div>
        <section className={styles.attention}>
          <div className={styles.row}>
            <h2>Necesitan atención</h2>
            <Badge status="PENDING">{pending} pendientes</Badge>
          </div>
          {attention.length ? (
            <div className={styles.queue}>
              {attention.map((v) => (
                <div className={styles.queueRow} key={v.id}>
                  <div className={styles.queuePerson}>
                    <Person
                      user={v.provider.user}
                      name={v.provider.displayName}
                    />
                    <span className={styles.queueKind}>{kind(v.kind)}</span>
                  </div>
                  <span>
                    {Math.floor(
                      (reportNow - v.createdAt.getTime()) / 86400000,
                    ) < 1
                      ? "Hoy"
                      : `Hace ${Math.floor((reportNow - v.createdAt.getTime()) / 86400000)} días`}
                  </span>
                  <Badge status="PENDING">Pendiente</Badge>
                  <Link
                    className={styles.queueReview}
                    href={`/admin?section=verifications&id=${encodeURIComponent(v.id)}`}
                  >
                    Revisar <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p>No hay verificaciones pendientes.</p>
          )}
          <Link href={href("verifications", "PENDING")}>
            Ver todas las pendientes
          </Link>
        </section>
        <AdminGrowth start={start} registrations={registrations} />
        <AdminActivity />
      </>
    );
  } else if (section === "verifications" && id) {
    const v = await db().providerVerification.findUnique({
      where: { id },
      include: {
        provider: { include: { user: true } },
        documents: {
          select: { id: true, description: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!v) notFound();
    content = (
      <div className={styles.detail}>
        <section className="panel stack">
          <Link href={href("verifications", "PENDING")}>
            Volver a verificaciones
          </Link>
          <h2>{kind(v.kind)}</h2>
          <Person user={v.provider.user} name={v.provider.displayName} />
          <p>
            {v.provider.user.email} · {type(v.provider.type)}
          </p>
          <p>
            <Badge status={v.status}>{statuses[v.status]}</Badge> · Solicitud:{" "}
            {date(v.createdAt)}
          </p>
          {v.reviewedAt && <p>Revisada: {date(v.reviewedAt)}</p>}
          <h3>Documentos privados</h3>
          {v.documents.length ? (
            v.documents.map((d, i) => (
              <a
                key={d.id}
                href={`/api/admin/documents/${d.id}`}
                target="_blank"
                rel="noreferrer"
              >
                {d.description || `Documento ${i + 1}`} · abrir descarga privada
              </a>
            ))
          ) : (
            <p>No hay documentos cargados.</p>
          )}
          {v.internalNote && <p>Nota interna: {v.internalNote}</p>}
          {v.publicFeedback && (
            <p>Mensaje para el guía o anfitrión: {v.publicFeedback}</p>
          )}
        </section>
        <section className="panel stack">
          <h2>Decisión de revisión</h2>
          <Badge status={v.status}>{statuses[v.status]}</Badge>
          {v.status === "PENDING" &&
          v.documents.length > 0 &&
          v.provider.userId !== viewer.id ? (
            <VerificationReview id={v.id} />
          ) : (
            <p>
              {v.provider.userId === viewer.id
                ? "Otro administrador debe revisar tus documentos."
                : "Esta solicitud no admite una decisión en su estado actual."}
            </p>
          )}
        </section>
        <div className={styles.detailActivity}>
          <AdminActivity targets={[v.id, ...v.documents.map((d) => d.id)]} />
        </div>
      </div>
    );
  } else if (section === "verifications") {
    const status =
      filter === "APPROVED" || filter === "REJECTED" || filter === "ALL"
        ? filter
        : "PENDING";
    const rows = await db().providerVerification.findMany({
      where: status === "ALL" ? {} : { status },
      include: {
        provider: { include: { user: true } },
        _count: { select: { documents: true } },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 51,
      skip,
    });
    hasNext = rows.length > 50;
    content = (
      <>
        <nav className={styles.nav} aria-label="Filtrar verificaciones">
          {[
            ["PENDING", "Pendientes"],
            ["APPROVED", "Aprobadas"],
            ["REJECTED", "Rechazadas"],
            ["ALL", "Todas"],
          ].map(([value, label]) => (
            <Link
              key={value}
              href={href(section, value)}
              aria-current={status === value ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className={styles.list}>
          {rows.slice(0, 50).map((v) => (
            <article className={styles.verificationRow} key={v.id}>
              <div>
                <Person user={v.provider.user} name={v.provider.displayName} />
                <p>{v.provider.user.email}</p>
              </div>
              <div>
                <span>{type(v.provider.type)}</span>
                <p>{kind(v.kind)}</p>
              </div>
              <Badge status={v.status}>{statuses[v.status]}</Badge>
              <div>
                <time>{date(v.createdAt)}</time>
                <p>{v._count.documents} documentos</p>
              </div>
              <Link
                href={`/admin?section=verifications&id=${encodeURIComponent(v.id)}`}
              >
                Revisar <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </article>
          ))}
          {!rows.length && (
            <p className={styles.empty}>
              {status === "PENDING"
                ? "No hay verificaciones pendientes."
                : "No hay verificaciones en este filtro."}
            </p>
          )}
        </div>
      </>
    );
  } else if (section === "providers") {
    const selected = ["LOCAL_HOST", "PROFESSIONAL_GUIDE", "PENDING"].includes(
      filter,
    )
      ? filter
      : "ALL";
    const rows = await db().providerProfile.findMany({
      where: {
        ...(id ? { id } : {}),
        ...(selected === "PENDING"
          ? { verifications: { some: { status: "PENDING" as const } } }
          : selected === "LOCAL_HOST" || selected === "PROFESSIONAL_GUIDE"
            ? { type: selected }
            : {}),
      },
      include: {
        user: true,
        verifications: true,
        _count: { select: { tours: true } },
      },
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      take: 51,
      skip: id ? 0 : skip,
    });
    hasNext = rows.length > 50;
    content = (
      <>
        {id ? (
          <Link href={href("providers")}>← Guías y anfitriones</Link>
        ) : (
          <nav className={styles.nav} aria-label="Filtrar guías y anfitriones">
            {[
              ["ALL", "Todos"],
              ["LOCAL_HOST", "Anfitriones"],
              ["PROFESSIONAL_GUIDE", "Guías"],
              ["PENDING", "Pendientes"],
            ].map(([value, label]) => (
              <Link
                key={value}
                href={href(section, value)}
                aria-current={selected === value ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <div className={styles.list}>
          <div
            className={`${styles.providerRow} ${styles.columnLabels}`}
            aria-hidden="true"
          >
            <span>Persona</span>
            <span>Tipo / ciudad</span>
            <span>Identidad</span>
            <span>Profesional</span>
            <span>Planes</span>
            <span>Acciones</span>
          </div>
          {rows.slice(0, 50).map((p) => (
            <article className={styles.providerRow} key={p.id}>
              <Link
                href={`/admin?section=providers&id=${encodeURIComponent(p.id)}`}
              >
                <Person user={p.user} name={p.displayName} />
              </Link>
              <div>
                {type(p.type)}
                <p>{p.city}</p>
              </div>
              {["IDENTITY", "PROFESSIONAL"].map((k) => {
                const v = p.verifications.find((v) => v.kind === k);
                return (
                  <div key={k}>
                    {k === "PROFESSIONAL" && p.type === "LOCAL_HOST" ? (
                      "No aplica"
                    ) : v ? (
                      <Link
                        aria-label={`Revisar ${kind(k)} de ${p.displayName}`}
                        href={`/admin?section=verifications&id=${encodeURIComponent(v.id)}`}
                      >
                        <Badge status={v.status}>{statuses[v.status]}</Badge>
                      </Link>
                    ) : (
                      <Badge status="NOT_STARTED">Sin iniciar</Badge>
                    )}
                  </div>
                );
              })}
              <span>{p._count.tours}</span>
              <AdminActionMenu label={p.displayName}>
                <Link
                  href={`/admin?section=users&id=${encodeURIComponent(p.userId)}`}
                >
                  Ver usuario
                </Link>
                <Link href={`/hosts/${p.id}`} target="_blank" rel="noreferrer">
                  Ver perfil público ↗
                </Link>
              </AdminActionMenu>
            </article>
          ))}
          {!rows.length && (
            <p className={styles.empty}>
              No hay guías ni anfitriones en este filtro.
            </p>
          )}
        </div>
        {id && rows[0] && (
          <>
            <section className="panel stack">
              <h2>{rows[0].displayName}</h2>
              <p>{rows[0].user.email}</p>
              <p>{rows[0].bio || "Sin biografía."}</p>
            </section>
            <AdminStatePanel userId={rows[0].userId} />
            <AdminActivity
              targets={[
                rows[0].userId,
                ...rows[0].verifications.map((v) => v.id),
              ]}
            />
          </>
        )}
      </>
    );
  } else if (section === "plans") {
    const rows = await db().tour.findMany({
      where: id ? { id } : {},
      include: {
        provider: { select: { displayName: true, id: true, userId: true } },
        category: true,
        images: { orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 51,
      skip: id ? 0 : skip,
    });
    hasNext = rows.length > 50;
    content = (
      <>
        {id && <Link href={href("plans")}>← Todos los planes</Link>}
        <div className={styles.list}>
          {rows.slice(0, 50).map((p) => (
            <article className={styles.planRow} key={p.id}>
              <Photo
                className={styles.thumbnail}
                src={tourPhoto(p)}
                alt={p.images[0]?.alt || p.name}
              />
              <div>
                <h2>{p.name}</h2>
                <p>{p.provider.displayName}</p>
                <p>
                  {p.city} · {categoryLabel(p.category.id, p.category.name)}
                </p>
                <p>{p.priceCop.toLocaleString("es-CO")} COP / persona</p>
              </div>
              <div className={styles.actions}>
                <Badge status={p.status}>
                  {p.status === "PUBLISHED"
                    ? "Publicado"
                    : p.status === "DRAFT"
                      ? "En borrador"
                      : "Pausado"}
                </Badge>
                <Link
                  href={`/admin?section=plans&id=${encodeURIComponent(p.id)}`}
                >
                  Ver plan
                </Link>
                <AdminActionMenu label={p.name} compact>
                  {p.status === "PUBLISHED" && !p.moderationBlockedAt && (
                    <Link
                      href={`/experiences/${p.citySlug}/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={15} aria-hidden="true" />
                      Ver publicación
                    </Link>
                  )}
                  <Link
                    href={`/admin?section=providers&id=${encodeURIComponent(p.provider.id)}`}
                  >
                    <UserRound size={15} aria-hidden="true" />
                    Ver creador
                  </Link>
                  {p.status === "PUBLISHED" && !p.moderationBlockedAt && (
                    <AdminPlanModeration id={p.id} action="PAUSE" />
                  )}
                  {p.moderationBlockedAt && (
                    <AdminPlanModeration id={p.id} action="REPUBLISH" />
                  )}
                  <AdminDeletePlan id={p.id} name={p.name} />
                </AdminActionMenu>
              </div>
            </article>
          ))}
          {!rows.length && (
            <p className={styles.empty}>
              Todavía no hay planes con este filtro.
            </p>
          )}
        </div>
        {id && rows[0] && (
          <>
            <section className="panel stack">
              <h2>Contexto del plan</h2>
              <p>{rows[0].description}</p>
              <p>Última actualización: {date(rows[0].updatedAt)}</p>
            </section>
            <AdminActivity targets={[rows[0].id]} />
          </>
        )}
      </>
    );
  } else {
    const rows = await db().user.findMany({
      where: id ? { id } : {},
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        avatarMode: true,
        avatarPresetId: true,
        photoKey: true,
        suspendedAt: true,
        roles: true,
        sessions: {
          select: { updatedAt: true },
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
        provider: {
          select: {
            id: true,
            type: true,
            city: true,
            _count: { select: { tours: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 51,
      skip: id ? 0 : skip,
    });
    hasNext = rows.length > 50;
    content = (
      <>
        {id && <Link href={href("users")}>← Todos los usuarios</Link>}
        <div className={styles.list}>
          <div
            className={`${styles.userRow} ${styles.columnLabels}`}
            aria-hidden="true"
          >
            <span>Persona</span>
            <span>Roles / planes</span>
            <span>Registro / actividad</span>
            <span>Estado</span>
            <span>Acciones</span>
          </div>
          {rows.slice(0, 50).map((u) => (
            <article className={styles.userRow} key={u.id}>
              <div>
                <Person user={u} name={u.name} />
                <p>{u.email}</p>
              </div>
              <div>
                {u.roles
                  .map(
                    (r) =>
                      ({
                        ADMIN: "Administrador",
                        PROVIDER: "Creador de planes",
                        USER: "Viajero",
                      })[r.role],
                  )
                  .join(" · ") || "Usuario"}
                <p>
                  {u.provider
                    ? `${u.provider._count.tours} planes · ${type(u.provider.type)}`
                    : "Sin perfil de creador"}
                </p>
              </div>
              <div>
                <time>{date(u.createdAt)}</time>
                <p>
                  Sesión:{" "}
                  {u.sessions[0]
                    ? date(u.sessions[0].updatedAt)
                    : "Sin actividad disponible"}
                </p>
              </div>
              <Badge status={u.suspendedAt ? "REJECTED" : "APPROVED"}>
                {u.suspendedAt ? "Suspendido" : "Activo"}
              </Badge>
              <AdminActionMenu label={u.name}>
                <Link
                  href={`/admin?section=users&id=${encodeURIComponent(u.id)}`}
                >
                  Ver usuario
                </Link>
                {u.provider && (
                  <Link
                    href={`/hosts/${u.provider.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver perfil público ↗
                  </Link>
                )}
                {u.id !== viewer.id &&
                  !u.roles.some((r) => r.role === "ADMIN") && (
                    <AdminModeration
                      target="users"
                      id={u.id}
                      action={u.suspendedAt ? "REACTIVATE" : "SUSPEND"}
                    />
                  )}
              </AdminActionMenu>
            </article>
          ))}
          {!rows.length && (
            <p className={styles.empty}>No encontramos usuarios.</p>
          )}
        </div>
        {id && rows[0] && (
          <>
            <section className="panel stack">
              <h2>Contexto de la cuenta</h2>
              <p>
                {rows[0].provider
                  ? `${type(rows[0].provider.type)} · ${rows[0].provider.city}`
                  : "Cuenta de viajero"}
              </p>
              <p>
                {rows[0].suspendedAt
                  ? `Suspensión indefinida desde ${date(rows[0].suspendedAt)}`
                  : "Cuenta activa"}
              </p>
              <p>
                La actividad mostrada corresponde a la última actualización de
                una sesión disponible.
              </p>
            </section>
            <AdminStatePanel userId={rows[0].id} />
            <AdminActivity targets={[rows[0].id]} />
          </>
        )}
      </>
    );
  }
  return (
    <AdminShell
      section={section}
      title={
        q && section !== "bookings" && section !== "reports"
          ? "Resultados de búsqueda"
          : sections[section]
      }
      query={section === "bookings" || section === "reports" ? "" : q}
      profile={<Person user={viewer} name={viewer.name} />}
    >
      {content}
      {!q &&
        section !== "summary" &&
        section !== "content" &&
        section !== "settings" &&
        section !== "reviews" &&
        section !== "reports" &&
        section !== "bookings" &&
        !id && (
          <nav className={styles.nav} aria-label="Paginación">
            {page > 1 && (
              <Link href={href(section, filter, Math.floor(page) - 1)}>
                Anterior
              </Link>
            )}
            <span>Página {Math.floor(page)}</span>
            {hasNext && (
              <Link href={href(section, filter, Math.floor(page) + 1)}>
                Siguiente
              </Link>
            )}
          </nav>
        )}
    </AdminShell>
  );
}
