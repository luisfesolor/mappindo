"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";
import { Action } from "./action";
import { PasswordField } from "./password-field";

export function AccountSettings({
  name,
  hasPassword,
  provider = false,
  section = "all",
  onBusyChange,
  nameDraft,
  onNameDraftChange,
}: {
  name: string;
  hasPassword: boolean;
  provider?: boolean;
  section?: "all" | "name" | "password";
  onBusyChange?: (busy: boolean) => void;
  nameDraft?: string;
  onNameDraftChange?: (name: string) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [nameMessage, setNameMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordInvalid, setPasswordInvalid] = useState(false);
  const [nameBusy, setNameBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const namePending = useRef(false);
  const passwordPending = useRef(false);
  const [revision, setRevision] = useState(0);
  return (
    <section
      id={provider ? "account" : undefined}
      className="profile-section account-settings"
      aria-labelledby={`${id}-heading`}
    >
      <div className={section === "all" ? "section-title" : "sr-only"}>
        <h2 id={`${id}-heading`}>Tu cuenta</h2>
        <p>Actualiza tu nombre y la seguridad de tu cuenta.</p>
      </div>
      {section !== "password" && (
        <form
          className="stack panel account-details-form"
          aria-label="Editar nombre de la cuenta"
          onSubmit={async (event) => {
            event.preventDefault();
            if (namePending.current) return;
            namePending.current = true;
            setNameBusy(true);
            onBusyChange?.(true);
            setNameMessage("");
            const data = new FormData(event.currentTarget);
            try {
              const response = await fetch("/api/profile/account", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: data.get("name") }),
              });
              const result = await response.json();
              if (!response.ok)
                throw Error(result.error || "No pudimos guardar tu nombre.");
              setNameMessage("Nombre guardado.");
              router.refresh();
            } catch (error) {
              setNameMessage(
                error instanceof Error
                  ? error.message
                  : "No pudimos guardar tu nombre. Inténtalo de nuevo.",
              );
            } finally {
              namePending.current = false;
              setNameBusy(false);
              onBusyChange?.(false);
            }
          }}
        >
          <h3>Tu nombre</h3>
          <label>
            {provider ? "Nombre de tu cuenta" : "Nombre público"}
            <input
              name="name"
              defaultValue={nameDraft ?? name}
              onChange={(event) => onNameDraftChange?.(event.target.value)}
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              aria-describedby={`${id}-name-help`}
            />
          </label>
          <small id={`${id}-name-help`}>
            {provider
              ? "Así aparecerá tu nombre en tu perfil y en tus planes de Mappindo."
              : "Escribe tu nombre. Así te verán otras personas en Mappindo."}
          </small>
          <Action variant="secondary" disabled={nameBusy}>
            {nameBusy ? "Guardando…" : "Guardar nombre"}
          </Action>
          <p role="status">{nameMessage}</p>
        </form>
      )}
      {section !== "name" && (
        <div className="account-password-section">
          {hasPassword ? (
            <form
              className="stack panel account-password-form"
              aria-label="Cambiar contraseña"
              onInput={() => setPasswordInvalid(false)}
              onSubmit={async (event) => {
                event.preventDefault();
                if (passwordPending.current) return;
                const data = new FormData(event.currentTarget);
                const next = String(data.get("newPassword") ?? "");
                if (next !== data.get("confirmPassword")) {
                  setPasswordInvalid(true);
                  setPasswordMessage("Las contraseñas no coinciden.");
                  return;
                }
                passwordPending.current = true;
                setPasswordBusy(true);
                onBusyChange?.(true);
                setPasswordMessage("");
                try {
                  const result = await authClient.changePassword({
                    currentPassword: String(data.get("currentPassword") ?? ""),
                    newPassword: next,
                    revokeOtherSessions: true,
                  });
                  if (result.error) {
                    setPasswordInvalid(true);
                    setPasswordMessage(
                      result.error.code === "INVALID_PASSWORD"
                        ? "La contraseña actual no es correcta."
                        : "No pudimos cambiar la contraseña. Revisa tus datos o vuelve a iniciar sesión.",
                    );
                  } else {
                    setRevision((value) => value + 1);
                    setPasswordMessage(
                      "Contraseña actualizada. Las otras sesiones se han cerrado.",
                    );
                  }
                } catch {
                  setPasswordMessage(
                    "No pudimos conectar. Inténtalo de nuevo.",
                  );
                } finally {
                  passwordPending.current = false;
                  setPasswordBusy(false);
                  onBusyChange?.(false);
                }
              }}
            >
              <h3>Cambiar contraseña</h3>
              <PasswordField
                key={`current-${revision}`}
                name="currentPassword"
                id={`${id}-current`}
                label="Contraseña actual"
                login
                invalid={passwordInvalid}
                feedbackId={`${id}-password-feedback`}
              />
              <PasswordField
                key={`new-${revision}`}
                name="newPassword"
                id={`${id}-new`}
                label="Nueva contraseña"
                invalid={passwordInvalid}
                feedbackId={`${id}-password-feedback`}
              />
              <small>Usa entre 8 y 128 caracteres.</small>
              <PasswordField
                key={`confirm-${revision}`}
                name="confirmPassword"
                id={`${id}-confirm`}
                label="Confirmar nueva contraseña"
                invalid={passwordInvalid}
                feedbackId={`${id}-password-feedback`}
              />
              <Action variant="secondary" disabled={passwordBusy}>
                {passwordBusy ? "Actualizando…" : "Cambiar contraseña"}
              </Action>
              <p id={`${id}-password-feedback`} role="status">
                {passwordMessage}
              </p>
            </form>
          ) : (
            <div className="stack panel account-password-form">
              <h3>Acceso a tu cuenta</h3>
              <p>
                Tu cuenta no tiene una contraseña local. Puedes solicitar un
                enlace seguro por correo para crearla.
              </p>
              <Action variant="secondary" href="/forgot-password">
                Solicitar enlace seguro
              </Action>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
