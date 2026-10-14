"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { ProviderForm } from "./provider-form";
import { CREATE_PLAN_PATH, loginPath, safeReturnTo } from "@/modules/auth/return-to";
import { onboardingPath } from "@/modules/auth/onboarding";
import { useDialogBackdrop } from "./dialog-backdrop";

type ProviderType = "LOCAL_HOST" | "PROFESSIONAL_GUIDE";
type EntryResponse = { state: "guest" | "verify" | "provider" | "onboarding" | "blocked"; availableTypes?: ProviderType[] };
type EntryContext = { open: (returnTo?: string, trigger?: HTMLElement) => Promise<void>; pending: boolean };
const Context = createContext<EntryContext | null>(null);

export function useCreatePlanEntry() {
  const context = useContext(Context);
  if (!context) throw new Error("CreatePlanEntryProvider is required");
  return context;
}

export function CreatePlanEntryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [dialogElement, setDialogElement] = useState<HTMLDialogElement | null>(null);
  const [availableTypes, setAvailableTypes] = useState<ProviderType[]>([]);
  const [returnTo, setReturnTo] = useState(CREATE_PLAN_PATH);
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleId = useId();
  const backdrop = useDialogBackdrop(saving, () => dialog.current?.close());
  useEffect(() => setDialogElement(dialog.current), []);
  const open = useCallback(async (requested = CREATE_PLAN_PATH, source?: HTMLElement) => {
    if (pending || dialog.current?.open) return;
    const destination = safeReturnTo(requested, CREATE_PLAN_PATH);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/create-plan-entry", { cache: "no-store" });
      if (!response.ok) throw new Error("No pudimos comprobar tu cuenta. Inténtalo de nuevo.");
      const entry = await response.json() as EntryResponse;
      if (entry.state === "guest") router.push(loginPath(destination));
      else if (entry.state === "verify") router.push(onboardingPath(destination));
      else if (entry.state === "provider") router.push(destination);
      else if (entry.state === "blocked") setError("Tu acceso de creador requiere revisión. Escríbenos si necesitas ayuda.");
      else {
        trigger.current = source ?? (document.activeElement as HTMLElement | null);
        setReturnTo(destination);
        setAvailableTypes(entry.availableTypes ?? []);
        dialog.current?.showModal();
        heading.current?.focus();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos comprobar tu cuenta.");
    } finally {
      setPending(false);
    }
  }, [pending, router]);
  useEffect(() => {
    if (pathname !== "/" || !new URLSearchParams(window.location.search).has("createPlan")) return;
    window.history.replaceState(window.history.state, "", "/");
    window.setTimeout(() => void open(CREATE_PLAN_PATH), 0);
  }, [pathname, open]);
  return <Context.Provider value={{ open, pending }}>
    {children}
    {error && <p className="create-plan-entry-error" role="alert">{error}</p>}
    <dialog {...backdrop} ref={dialog} className="polish-dialog provider-onboarding-dialog" aria-labelledby={titleId}
      onCancel={(event) => { if (saving) event.preventDefault(); }}
      onClose={() => trigger.current?.focus()}>
      <div className="provider-onboarding-dialog-heading">
        <div>
          <p className="eyebrow">COMPARTE TU CIUDAD</p>
          <h2 id={titleId} ref={heading} tabIndex={-1}>Crea tu perfil de guía o anfitrión.</h2>
          <p>Cuéntanos sobre ti y empieza a crear planes para compartir tu ciudad.</p>
        </div>
        <button type="button" className="provider-onboarding-close dialog-close" aria-label="Cerrar" disabled={saving} onClick={() => dialog.current?.close()}><X size={22} aria-hidden="true" /></button>
      </div>
      <div className="provider-onboarding-content">
        <p className="provider-onboarding-help">Para publicar planes, verificaremos tu identidad.</p>
        {availableTypes.length ? <ProviderForm returnTo={returnTo} availableTypes={availableTypes}
          selectPortalContainer={dialogElement} onBusyChange={setSaving}
          onSuccess={() => { dialog.current?.close(); router.push(returnTo); router.refresh(); }} />
          : <p role="status">Las nuevas altas de guías y anfitriones están temporalmente pausadas.</p>}
      </div>
    </dialog>
  </Context.Provider>;
}
