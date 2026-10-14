"use client";
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Camera, X } from "lucide-react";
import { Action } from "./action";
import { useDialogBackdrop } from "./dialog-backdrop";
const MediaDialogContext = createContext<{
  saved: () => void;
  busy: (value: boolean) => void;
  cancel: () => void;
} | null>(null);
export const useMediaDialog = () => useContext(MediaDialogContext);

export function ProfileMediaActions({
  children,
  busy = false,
}: {
  children?: ReactNode;
  busy?: boolean;
}) {
  const media = useMediaDialog();
  return (
    <div className="profile-media-actions">
      {children}
      {media && (
        <Action
          variant="text"
          type="button"
          disabled={busy}
          onClick={media.cancel}
        >
          Cancelar
        </Action>
      )}
    </div>
  );
}

export function ProfileMediaDialog({
  kind,
  children,
}: {
  kind: "cover" | "avatar";
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [mounted, setMounted] = useState(false);
  const backdrop = useDialogBackdrop(busy, () => dialog.current?.close());
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const title = kind === "cover" ? "Cambiar portada" : "Cambiar foto";
  function show(event: React.MouseEvent<HTMLButtonElement>) {
    lastTrigger.current = event.currentTarget;
    setFeedback("");
    dialog.current?.showModal();
    setOpen(true);
    setMounted(true);
  }
  return (
    <>
      <button
        type="button"
        className={`image-action profile-media-hit profile-media-hit-${kind}`}
        aria-label={
          kind === "cover"
            ? "Editar imagen de portada"
            : "Editar imagen de perfil"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      ><Camera size={24} aria-hidden="true" /></button>
      <button
        id={`profile-${kind}`}
        ref={trigger}
        type="button"
        className={`text-action profile-media-trigger profile-media-${kind}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <span>{title}</span>
      </button>
      <dialog
        {...backdrop}
        ref={dialog}
        className={`polish-dialog profile-media-dialog profile-media-dialog-${kind}`}
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          if (busy) event.preventDefault();
        }}
        onClose={(event) => {
          // React close events from the nested crop dialog reach this handler.
          // Keep the picker mounted to retain its unconfirmed selection.
          if (event.target !== event.currentTarget) return;
          setOpen(false);
          (lastTrigger.current ?? trigger.current)?.focus({
            preventScroll: true,
          });
        }}
      >
        <div className="profile-media-heading">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="secondary icon-button dialog-close"
            aria-label="Cerrar selector"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <MediaDialogContext.Provider
          value={{
            busy: setBusy,
            cancel: () => dialog.current?.close(),
            saved: () => {
              setFeedback(
                kind === "cover" ? "Portada guardada" : "Foto guardada",
              );
              dialog.current?.close();
            },
          }}
        >
          {mounted && children}
        </MediaDialogContext.Provider>
      </dialog>
      <span className="profile-media-feedback" role="status">
        {feedback}
      </span>
    </>
  );
}
