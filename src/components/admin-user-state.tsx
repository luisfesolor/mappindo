"use client";
import { Action } from "@/components/action";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert } from "./admin-alert";
import styles from "@/app/admin/admin.module.css";
type Props = {
  id: string;
  self: boolean;
  suspended: boolean;
  roles: string[];
  provider?: {
    type: string;
    verifications: { kind: string; status: string }[];
  } | null;
};
type Change = {
  title: string;
  consequence: string;
  payload: Record<string, unknown>;
  account?: boolean;
  reasonRequired?: boolean;
  critical?: boolean;
  confirmLabel?: string;
};
const labels: Record<string, string> = {
  NOT_STARTED: "Sin iniciar",
  PENDING: "Pendiente",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
};
export function AdminUserState({
  id,
  self,
  suspended,
  roles,
  provider,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const heading = useId();
  const router = useRouter();
  const [change, setChange] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (change && !dialog.current?.open) dialog.current?.showModal();
  }, [change]);
  const ask = (event: React.SyntheticEvent<HTMLElement>, value: Change) => {
    trigger.current = event.currentTarget;
    setError("");
    setMessage("");
    setChange(value);
  };
  const isAdmin = roles.includes("ADMIN");
  return (
    <section className="panel stack">
      <h2>Estado y permisos</h2>
      <div className={styles.stateRow}>
        <label htmlFor={`${heading}-account`}>Estado de cuenta</label>
        <select
          id={`${heading}-account`}
          value={suspended ? "SUSPEND" : "REACTIVATE"}
          disabled={self || isAdmin}
          onChange={(e) =>
            ask(e, {
              title:
                e.target.value === "SUSPEND"
                  ? "¿Suspender esta cuenta?"
                  : "¿Reactivar esta cuenta?",
              consequence:
                "La suspensión es indefinida y cierra las sesiones. Los roles y datos se conservan.",
              account: true,
              reasonRequired: true,
              payload: { action: e.target.value },
            })
          }
        >
          <option value="REACTIVATE">Activa</option>
          <option value="SUSPEND">Suspendida</option>
        </select>
      </div>
      <div className={styles.stateRow}>
        <span>Viajero</span>
        <span className={styles.badge}>
          {roles.includes("USER") ? "Asignado · se conserva" : "No asignado"}
        </span>
      </div>
      {["PROVIDER"].map((role) => (
        <div className={styles.stateRow} key={role}>
          <label htmlFor={`${heading}-${role}`}>
            {role === "ADMIN" ? "Administrador" : "Creador de planes"}
          </label>
          <select
            id={`${heading}-${role}`}
            value={String(roles.includes(role))}
            disabled={self && role === "ADMIN"}
            onChange={(e) =>
              ask(e, {
                title: `¿${e.target.value === "true" ? "Asignar" : "Quitar"} el rol de ${role === "ADMIN" ? "administrador" : "creador de planes"}?`,
                consequence:
                  role === "ADMIN"
                    ? "Este rol permite gestionar cuentas, verificaciones y planes desde Administración."
                    : "Quitar el rol pausa sus planes publicados. El perfil y los documentos se conservan.",
                reasonRequired: e.target.value === "false",
                payload: {
                  operation: "ROLE",
                  role,
                  enabled: e.target.value === "true",
                  expected: String(roles.includes(role)),
                },
              })
            }
          >
            <option value="false">No asignado</option>
            <option value="true" disabled={role === "PROVIDER" && !provider}>
              Asignado
            </option>
          </select>
        </div>
      ))}
      <div className={styles.adminPermission}>
        <div>
          <strong>Administrador</strong>
          {isAdmin && <span className={styles.adminWarning}>NO MODIFICAR</span>}
          <p>{isAdmin ? "Administrador asignado" : "No asignado"}</p>
        </div>
        <button
          type="button"
          className={styles.adminPermissionAction}
          disabled={self && isAdmin}
          onClick={(event) =>
            ask(event, {
              title: isAdmin
                ? "Modificar permisos de administrador"
                : "Dar acceso de administrador",
              consequence: isAdmin
                ? "Esta persona podría perder acceso al panel de administración."
                : "Esta persona podrá gestionar usuarios, verificaciones, planes y otras funciones administrativas de Mappindo.",
              critical: true,
              confirmLabel: isAdmin
                ? "Quitar acceso de administrador"
                : "Sí, asignar administrador",
              reasonRequired: isAdmin,
              payload: {
                operation: "ROLE",
                role: "ADMIN",
                enabled: !isAdmin,
                expected: String(isAdmin),
              },
            })
          }
        >
          {isAdmin
            ? "Cambiar permisos de administrador"
            : "Asignar como administrador"}
        </button>
        {self && isAdmin && <small>No puedes quitarte tu propio ADMIN.</small>}
      </div>
      {!provider && (
        <small>
          Para asignar Creador de planes primero debe completar su perfil.
        </small>
      )}
      {provider && (
        <>
          <div className={styles.stateRow}>
            <label htmlFor={`${heading}-type`}>Tipo de creador</label>
            <select
              id={`${heading}-type`}
              value={provider.type}
              onChange={(e) =>
                ask(e, {
                  title: `¿Cambiar a ${e.target.value === "LOCAL_HOST" ? "Anfitrión local" : "Guía profesional"}?`,
                  consequence:
                    "Se conservan historial y planes publicados. Sin credencial profesional aprobada se presenta públicamente como Anfitrión local; la identidad sigue siendo obligatoria.",
                  payload: {
                    operation: "TYPE",
                    type: e.target.value,
                    expected: provider.type,
                  },
                })
              }
            >
              <option value="LOCAL_HOST">Anfitrión local</option>
              <option value="PROFESSIONAL_GUIDE">Guía profesional</option>
            </select>
          </div>
          <h3>Verificaciones</h3>
          {["IDENTITY", "PROFESSIONAL"].map((kind) => {
            const status =
              provider.verifications.find((v) => v.kind === kind)?.status ||
              "NOT_STARTED";
            return (
              <div className={styles.stateRow} key={kind}>
                <label htmlFor={`${heading}-${kind}`}>
                  {kind === "IDENTITY" ? "Identidad" : "Credencial profesional"}
                </label>
                {kind === "PROFESSIONAL" && provider.type === "LOCAL_HOST" ? (
                  <span className={styles.badge}>No aplica</span>
                ) : (
                  <select
                    id={`${heading}-${kind}`}
                    value={status}
                    disabled={self}
                    onChange={(e) =>
                      ask(e, {
                        title: `¿Marcar ${kind === "IDENTITY" ? "identidad" : "credencial profesional"} como ${labels[e.target.value].toLowerCase()}?`,
                        consequence:
                          kind === "IDENTITY"
                            ? "Los documentos se conservan. Quitar la aprobación de identidad pausa los planes publicados; aprobar no los republica automáticamente."
                            : "Los documentos y planes publicados se conservan. Sin aprobación profesional se presenta públicamente como Anfitrión local.",
                        reasonRequired: e.target.value === "REJECTED",
                        payload: {
                          operation: "VERIFICATION",
                          kind,
                          status: e.target.value,
                          expected: status,
                        },
                      })
                    }
                  >
                    {Object.entries(labels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
          {self && (
            <small>Otro administrador debe revisar tus verificaciones.</small>
          )}
        </>
      )}
      {message && <AdminAlert tone="success">{message}</AdminAlert>}
      <dialog
        ref={dialog}
        className={styles.stateDialog}
        aria-labelledby={heading}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setChange(null);
          trigger.current?.focus();
        }}
      >
        {change && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const form = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                const response = await fetch(
                  `/api/admin/users/${encodeURIComponent(id)}${change.account ? "" : "/state"}`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...change.payload,
                      reason: form.get("reason"),
                    }),
                  },
                );
                const result = await response.json();
                if (!response.ok)
                  throw new Error(result.error || "No se pudo guardar.");
                dialog.current?.close();
                setMessage("Cambio guardado y auditado.");
                router.refresh();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "No se pudo guardar.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2 id={heading}>{change.title}</h2>
            {change.critical ? (
              <AdminAlert tone="critical">{change.consequence}</AdminAlert>
            ) : (
              <p>{change.consequence}</p>
            )}
            <label>
              Razón{change.reasonRequired ? " · obligatoria" : " · opcional"}
              <textarea
                name="reason"
                required={change.reasonRequired}
                minLength={change.reasonRequired ? 5 : undefined}
                maxLength={2000}
              />
            </label>
            {error && <AdminAlert tone="critical">{error}</AdminAlert>}
            <div className={styles.row}>
              <Action variant="text"
                type="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                Cancelar
              </Action>
              <Action
                disabled={busy}
                variant={change.critical ? "destructive" : "primary"}
              >
                {busy
                  ? "Guardando…"
                  : change.confirmLabel || "Confirmar cambio"}
              </Action>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
