"use client";

import { useId, useRef, useState } from "react";
import { KeyRound, UserRound, X } from "lucide-react";
import { Action } from "./action";
import { AccountSettings } from "./account-settings";
import { useDialogBackdrop } from "./dialog-backdrop";

export function AccountSettingsDialog({
  name,
  hasPassword,
}: {
  name: string;
  hasPassword: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<"name" | "password">("name");
  const [nameDraft, setNameDraft] = useState(name);
  const backdrop = useDialogBackdrop(busy, () => dialog.current?.close());
  return (
    <>
      <Action
        variant="secondary"
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Editar cuenta
      </Action>
      <dialog
        {...backdrop}
        ref={dialog}
        className="polish-dialog account-settings-dialog"
        aria-labelledby={`${id}-title`}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        <div className="profile-media-heading">
          <h2 id={`${id}-title`}>Editar cuenta</h2>
          <button
            type="button"
            className="secondary icon-button dialog-close"
            aria-label="Cerrar edición de cuenta"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="account-dialog-tabs" aria-label="Datos de tu cuenta">
          <Action
            variant="secondary"
            type="button"
            aria-pressed={section === "name"}
            aria-controls={`${id}-content`}
            disabled={busy}
            onClick={() => setSection("name")}
          >
            <UserRound size={18} aria-hidden="true" />
            Nombre
          </Action>
          <Action
            variant="secondary"
            type="button"
            aria-pressed={section === "password"}
            aria-controls={`${id}-content`}
            disabled={busy}
            onClick={() => setSection("password")}
          >
            <KeyRound size={18} aria-hidden="true" />
            Contraseña
          </Action>
        </div>
        <div id={`${id}-content`}>
          {open && (
            <AccountSettings
              name={name}
              hasPassword={hasPassword}
              section={section}
              onBusyChange={setBusy}
              nameDraft={nameDraft}
              onNameDraftChange={setNameDraft}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
