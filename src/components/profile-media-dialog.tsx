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
const MediaDialogContext = createContext<{
  saved: () => void;
  busy: (value: boolean) => void;
} | null>(null);
export const useMediaDialog = () => useContext(MediaDialogContext);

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
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const title = kind === "cover" ? "Cambiar portada" : "Cambiar foto";
  function show(event: React.MouseEvent<HTMLButtonElement>) {
    lastTrigger.current = event.currentTarget;
    setFeedback("");
    dialog.current?.showModal();
    setOpen(true);
  }
  return (
    <>
      <button
        type="button"
        className={`secondary profile-media-hit profile-media-hit-${kind}`}
        aria-label={
          kind === "cover"
            ? "Editar imagen de portada"
            : "Editar imagen de perfil"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      />
      <button
        id={`profile-${kind}`}
        ref={trigger}
        type="button"
        className={`profile-media-trigger profile-media-${kind} secondary`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <Camera size={18} aria-hidden="true" />
        <span>{title}</span>
      </button>
      <dialog
        ref={dialog}
        className={`polish-dialog profile-media-dialog profile-media-dialog-${kind}`}
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onClose={() => {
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
            className="secondary icon-button"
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
            saved: () => {
              setFeedback(
                kind === "cover" ? "Portada guardada" : "Foto guardada",
              );
              dialog.current?.close();
            },
          }}
        >
          {open && children}
        </MediaDialogContext.Provider>
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          Cancelar
        </button>
      </dialog>
      <span className="profile-media-feedback" role="status">
        {feedback}
      </span>
    </>
  );
}
