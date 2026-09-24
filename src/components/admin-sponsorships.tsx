"use client";
import { Action } from "@/components/action";
import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert } from "./admin-alert";
import {
  placements,
  placementLabels,
  statuses,
  statusLabels,
} from "@/modules/sponsorships/schema";
import type { adminSponsorships } from "@/modules/sponsorships/service";
import styles from "@/app/admin/admin.module.css";
type Data = Awaited<ReturnType<typeof adminSponsorships>>;
type Creative = {
  placement: (typeof placements)[number];
  assetId: string;
  altText: string;
  targetUrl?: string;
  url?: string;
};
type Plan = { id: string; name: string; city: string };
const blankSponsor = {
  id: undefined as string | undefined,
  name: "",
  logoAssetId: "",
  logoUrl: "",
  altText: "",
  websiteUrl: "",
  isActive: true,
};
const blankCampaign = () => ({
  id: undefined as string | undefined,
  internalName: "",
  sponsorId: "",
  status: "DRAFT" as (typeof statuses)[number],
  startsAt: "",
  endsAt: "",
  clickUrl: "",
  notes: "",
  creatives: [] as Creative[],
  tourIds: [] as string[],
});
const localDate = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
function apiError(data: {
  error?: string;
  fields?: { fieldErrors?: Record<string, string[]> };
}) {
  return (
    Object.values(data.fields?.fieldErrors ?? {})
      .flat()
      .join(" ") ||
    data.error ||
    "No se pudo guardar."
  );
}
function AssetUpload({
  purpose,
  altText,
  url,
  onUploaded,
  onBusy,
  disabled,
}: {
  purpose: string;
  altText: string;
  url?: string;
  onUploaded: (asset: { id: string; url: string }) => void;
  onBusy: (busy: boolean) => void;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className={styles.assetUpload}>
      {url && (
        <Image src={url} alt={altText} width={160} height={100} unoptimized />
      )}
      <label>
        Imagen · JPG, PNG o WebP · máximo 4 MB
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled || busy || !altText.trim()}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 4 * 1024 * 1024) {
              setError("La imagen debe pesar como máximo 4 MB.");
              return;
            }
            setBusy(true);
            onBusy(true);
            setError("");
            try {
              const body = new FormData();
              body.set("file", file);
              body.set("purpose", purpose);
              body.set("altText", altText);
              const response = await fetch("/api/admin/sponsorships/assets", {
                method: "POST",
                body,
              });
              const data = await response.json();
              if (!response.ok) throw Error(apiError(data));
              onUploaded(data);
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "No se pudo subir.",
              );
            } finally {
              setBusy(false);
              onBusy(false);
            }
          }}
        />
      </label>
      <small>
        {busy
          ? "Subiendo imagen…"
          : !altText.trim()
            ? "Escribe primero la descripción de la imagen."
            : "La imagen se guarda en el almacenamiento público de Mappindo."}
      </small>
      {error && <AdminAlert tone="critical">{error}</AdminAlert>}
    </div>
  );
}
export function AdminSponsorships({
  data,
  options,
}: {
  data: Data;
  options: Plan[];
}) {
  const router = useRouter();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [sponsor, setSponsor] = useState(blankSponsor),
    [campaign, setCampaign] = useState(blankCampaign),
    [editing, setEditing] = useState(false);
  const [plans, setPlans] = useState(options),
    [search, setSearch] = useState(""),
    [searching, setSearching] = useState(false);
  const [dirty, setDirty] = useState(false);
  const disabled = busy || uploading;
  function change(patch: Partial<ReturnType<typeof blankCampaign>>) {
    setCampaign((c) => ({ ...c, ...patch }));
    setDirty(true);
    setMessage("");
  }
  async function save(payload: unknown) {
    if (submitting.current || uploading) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/sponsorships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw Error(apiError(result));
      setMessage("Guardado y registrado en la actividad administrativa.");
      router.refresh();
      return result.id as string;
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function setCampaignStatus(id: string, status: "PAUSED" | "ENDED") {
    const saved = await save({ kind: "state", id, status });
    if (saved && campaign.id === id)
      setCampaign((current) => ({ ...current, status }));
  }
  function edit(c: Data["campaigns"][number]) {
    setCampaign({
      id: c.id,
      internalName: c.internalName,
      sponsorId: c.sponsorId,
      status: c.status,
      startsAt: localDate(c.startsAt),
      endsAt: localDate(c.endsAt),
      clickUrl: c.clickUrl,
      notes: c.notes,
      creatives: c.creatives.map((a) => ({
        placement: a.placement,
        assetId: a.assetId,
        altText: a.altText,
        targetUrl: a.targetUrl ?? undefined,
        url: a.url,
      })),
      tourIds: c.tourIds,
    });
    setPlans((old) => [
      ...new Map(
        [...old, ...c.tours.map((t) => t.tour)].map((p) => [p.id, p]),
      ).values(),
    ]);
    setEditing(true);
    setDirty(false);
    setError("");
    setMessage("");
  }
  return (
    <div className={styles.cms}>
      <section className="panel stack">
        <h2>Campañas</h2>
        <p>
          Una reserva por ubicación y periodo. Las campañas activas o
          programadas solo aparecen dentro de su vigencia y con la marca activa.
        </p>
        <Action variant="primary"
          type="button"
          disabled={disabled}
          onClick={() => {
            setCampaign(blankCampaign());
            setEditing(true);
            setDirty(false);
            setMessage("");
          }}
        >
          Crear campaña
        </Action>
        {!data.campaigns.length && (
          <p>
            Aún no hay campañas. Crea una marca y prepara su primera campaña.
          </p>
        )}
        <ul className={styles.campaignList}>
          {data.campaigns.map((c) => (
            <li key={c.id}>
              <div>
                <strong>{c.internalName}</strong>
                <p>
                  {c.sponsor.name} · {statusLabels[c.status]}
                  {!c.sponsor.isActive ? " · Marca inactiva" : ""}
                </p>
                <small>
                  {new Date(c.startsAt).toLocaleString("es-CO", {
                    timeZone: "America/Bogota",
                  })}{" "}
                  →{" "}
                  {new Date(c.endsAt).toLocaleString("es-CO", {
                    timeZone: "America/Bogota",
                  })}{" "}
                  · Bogotá
                </small>
                <p>
                  {c.creatives
                    .map((a) => placementLabels[a.placement].split(" · ")[0])
                    .join(" · ") || "Solo planes"}{" "}
                  · {c.tourIds.length} planes
                </p>
              </div>
              <div className={styles.cmsActions}>
                <button
                  className="secondary"
                  disabled={disabled}
                  onClick={() => edit(c)}
                >
                  Editar
                </button>
                <button
                  className="secondary"
                  disabled={
                    disabled || c.status === "PAUSED" || c.status === "ENDED"
                  }
                  onClick={() => void setCampaignStatus(c.id, "PAUSED")}
                >
                  Pausar
                </button>
                <Action variant="destructive"
                  disabled={disabled || c.status === "ENDED"}
                  onClick={() => void setCampaignStatus(c.id, "ENDED")}
                >
                  Finalizar
                </Action>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <details className="panel" open={!data.sponsors.length}>
        <summary>Marcas y logos</summary>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const {
              id: sponsorId,
              name,
              logoAssetId,
              altText,
              websiteUrl,
              isActive,
            } = sponsor;
            const fields = {
              id: sponsorId,
              name,
              logoAssetId,
              altText,
              websiteUrl,
              isActive,
            };
            const id = await save({ kind: "sponsor", ...fields });
            if (id) setSponsor({ ...sponsor, id });
          }}
        >
          <label>
            Editar una marca
            <select
              value={sponsor.id ?? ""}
              onChange={(e) => {
                const s = data.sponsors.find((s) => s.id === e.target.value);
                setSponsor(
                  s
                    ? {
                        id: s.id,
                        name: s.name,
                        logoAssetId: s.logoAssetId,
                        logoUrl: s.logoUrl,
                        altText: s.altText,
                        websiteUrl: s.websiteUrl,
                        isActive: s.isActive,
                      }
                    : blankSponsor,
                );
              }}
            >
              <option value="">Nueva marca</option>
              {data.sponsors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset disabled={disabled} className={styles.cmsFields}>
            <label>
              Nombre de la marca
              <input
                required
                maxLength={100}
                value={sponsor.name}
                onChange={(e) =>
                  setSponsor({ ...sponsor, name: e.target.value })
                }
              />
            </label>
            <label>
              Descripción del logo
              <input
                required
                maxLength={180}
                value={sponsor.altText}
                onChange={(e) =>
                  setSponsor({ ...sponsor, altText: e.target.value })
                }
              />
            </label>
            <label>
              Sitio web HTTPS
              <input
                type="url"
                required
                value={sponsor.websiteUrl}
                onChange={(e) =>
                  setSponsor({ ...sponsor, websiteUrl: e.target.value })
                }
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={sponsor.isActive}
                onChange={(e) =>
                  setSponsor({ ...sponsor, isActive: e.target.checked })
                }
              />{" "}
              Marca activa
            </label>
          </fieldset>
          <AssetUpload
            purpose="LOGO"
            altText={sponsor.altText}
            url={sponsor.logoUrl}
            disabled={disabled}
            onBusy={setUploading}
            onUploaded={(a) =>
              setSponsor({ ...sponsor, logoAssetId: a.id, logoUrl: a.url })
            }
          />
          <Action variant="primary" disabled={disabled || !sponsor.logoAssetId}>
            {busy ? "Guardando…" : "Guardar marca"}
          </Action>
        </form>
      </details>
      {editing && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!campaign.startsAt || !campaign.endsAt) return;
            const id = await save({
              ...campaign,
              kind: "campaign",
              startsAt: new Date(campaign.startsAt).toISOString(),
              endsAt: new Date(campaign.endsAt).toISOString(),
              creatives: campaign.creatives.map(
                ({ placement, assetId, altText, targetUrl }) => ({
                  placement,
                  assetId,
                  altText,
                  targetUrl: targetUrl || undefined,
                }),
              ),
            });
            if (id) {
              setCampaign({ ...campaign, id });
              setDirty(false);
            }
          }}
        >
          <h2>{campaign.id ? "Editar campaña" : "Nueva campaña"}</h2>
          <p>
            Horarios en la zona local de este navegador. Fin exclusivo: la
            campaña deja de mostrarse al llegar a esa hora.
          </p>
          <fieldset disabled={disabled} className={styles.cmsFields}>
            <label>
              Nombre interno
              <input
                required
                maxLength={120}
                value={campaign.internalName}
                onChange={(e) => change({ internalName: e.target.value })}
              />
            </label>
            <label>
              Marca
              <select
                required
                value={campaign.sponsorId}
                onChange={(e) => change({ sponsorId: e.target.value })}
              >
                <option value="">Elige una marca</option>
                {data.sponsors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {!s.isActive ? " · Inactiva" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Estado
              <select
                value={campaign.status}
                onChange={(e) =>
                  change({ status: e.target.value as typeof campaign.status })
                }
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {statusLabels[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Inicio
              <input
                required
                type="datetime-local"
                value={campaign.startsAt}
                onChange={(e) => change({ startsAt: e.target.value })}
              />
            </label>
            <label>
              Fin
              <input
                required
                type="datetime-local"
                value={campaign.endsAt}
                onChange={(e) => change({ endsAt: e.target.value })}
              />
            </label>
            <label>
              Destino de la campaña · HTTPS
              <input
                required
                type="url"
                value={campaign.clickUrl}
                onChange={(e) => change({ clickUrl: e.target.value })}
              />
            </label>
            <label>
              Notas internas
              <textarea
                maxLength={1000}
                value={campaign.notes}
                onChange={(e) => change({ notes: e.target.value })}
              />
            </label>
          </fieldset>
          <h3>Ubicaciones y creativos</h3>
          <p>
            Los laterales se muestran desde 1600 px de ancho y 600 px de alto.
            En pantallas pequeñas solo se usa el banner móvil y la franja, si
            están configurados.
          </p>
          {placements.map((placement) => {
            const a = campaign.creatives.find((a) => a.placement === placement);
            function update(patch: Partial<Creative>) {
              change({
                creatives: campaign.creatives.map((c) =>
                  c.placement === placement ? { ...c, ...patch } : c,
                ),
              });
            }
            return (
              <section key={placement} className={styles.creativeEditor}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!a}
                    disabled={disabled}
                    onChange={(e) =>
                      change({
                        creatives: e.target.checked
                          ? [
                              ...campaign.creatives,
                              { placement, assetId: "", altText: "" },
                            ]
                          : campaign.creatives.filter(
                              (c) => c.placement !== placement,
                            ),
                      })
                    }
                  />
                  {placementLabels[placement]}
                </label>
                {a && (
                  <>
                    <label>
                      Descripción de la imagen
                      <input
                        required
                        maxLength={180}
                        disabled={disabled}
                        value={a.altText}
                        onChange={(e) => update({ altText: e.target.value })}
                      />
                    </label>
                    <label>
                      Destino específico · opcional
                      <input
                        type="url"
                        disabled={disabled}
                        value={a.targetUrl ?? ""}
                        onChange={(e) => update({ targetUrl: e.target.value })}
                      />
                    </label>
                    <AssetUpload
                      purpose={placement}
                      altText={a.altText}
                      url={a.url}
                      disabled={disabled}
                      onBusy={setUploading}
                      onUploaded={(asset) =>
                        update({ assetId: asset.id, url: asset.url })
                      }
                    />
                    {placement === "HOME_SPONSOR_STRIP" && (
                      <Action variant="secondary"
                        type="button"
                        disabled={disabled || !campaign.sponsorId}
                        onClick={() => {
                          const s = data.sponsors.find(
                            (s) => s.id === campaign.sponsorId,
                          );
                          if (s)
                            update({
                              assetId: s.logoAssetId,
                              url: s.logoUrl,
                              altText: s.altText,
                            });
                        }}
                      >
                        Usar logo de la marca
                      </Action>
                    )}
                  </>
                )}
              </section>
            );
          })}
          <h3>Planes asociados · opcional</h3>
          <p>
            Vincula planes publicados a esta campaña. Esta primera versión
            registra la asociación; no altera su orden ni su diseño público.
          </p>
          <div className={styles.cmsSearch}>
            <label>
              Buscar plan
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={100}
              />
            </label>
            <Action variant="primary"
              type="button"
              disabled={searching || disabled}
              onClick={async () => {
                setSearching(true);
                setError("");
                try {
                  const r = await fetch(
                    `/api/admin/content?q=${encodeURIComponent(search)}`,
                  );
                  const d = await r.json();
                  if (!r.ok) throw Error(apiError(d));
                  setPlans((old) => [
                    ...old.filter((p) => campaign.tourIds.includes(p.id)),
                    ...d.plans.filter(
                      (p: Plan) => !campaign.tourIds.includes(p.id),
                    ),
                  ]);
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "No se pudo buscar.",
                  );
                } finally {
                  setSearching(false);
                }
              }}
            >
              {searching ? "Buscando…" : "Buscar"}
            </Action>
          </div>
          <div className={styles.planChoices}>
            {plans.map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={campaign.tourIds.includes(p.id)}
                  onChange={(e) =>
                    change({
                      tourIds: e.target.checked
                        ? [...campaign.tourIds, p.id]
                        : campaign.tourIds.filter((id) => id !== p.id),
                    })
                  }
                />
                {p.name} · {p.city}
              </label>
            ))}
          </div>
          <p role="status">
            {busy
              ? "Guardando…"
              : dirty
                ? "Cambios sin guardar"
                : "Sin cambios pendientes"}
          </p>
          <Action variant="primary"
            disabled={disabled || campaign.creatives.some((a) => !a.assetId)}
          >
            {busy ? "Guardando…" : "Guardar campaña"}
          </Action>
        </form>
      )}
      {error && <AdminAlert tone="critical">{error}</AdminAlert>}
      {message && <AdminAlert tone="success">{message}</AdminAlert>}
    </div>
  );
}
