"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, UserRound, CalendarDays } from "lucide-react";
import { ProviderAvatar } from "./provider-avatar";
import { Logout } from "./logout";
export function AccountPanel({
  name,
  src,
  profileHref,
  presetId,
  profileType,
}: {
  name: string;
  src?: string;
  profileHref: string;
  presetId?: string;
  profileType?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  function close() {
    dialog.current?.close();
  }
  return (
    <>
      <button
        ref={trigger}
        className="account-trigger"
        aria-label="Abrir menú de cuenta"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <ProviderAvatar name={name} src={src} presetId={presetId} />
      </button>
      <dialog
        ref={dialog}
        className="account-panel"
        aria-labelledby="account-panel-title"
        onKeyDown={(e) => {
          if (e.key !== "Tab" || !dialog.current) return;
          const items = Array.from(
            dialog.current.querySelectorAll<HTMLElement>(
              "button:not([disabled]),a[href]",
            ),
          );
          const first = items[0],
            last = items.at(-1);
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target === dialog.current) {
            const rect = dialog.current.getBoundingClientRect();
            if (
              e.clientX < rect.left ||
              e.clientX > rect.right ||
              e.clientY < rect.top ||
              e.clientY > rect.bottom
            )
              close();
          }
        }}
      >
        <div className="account-panel-top">
          <h2 id="account-panel-title">Tu cuenta</h2>
          <button
            type="button"
            className="secondary dialog-close"
            aria-label="Cerrar menú de cuenta"
            onClick={close}
          >
            <X size={22} />
          </button>
        </div>
        <div className="account-content">
          <div className="account-identity">
            <ProviderAvatar name={name} src={src} presetId={presetId} large />
            <div>
              <strong>{name}</strong>
              {profileType && <p>{profileType}</p>}
            </div>
          </div>
          <div className="account-navigation">
            <Link
              className="button secondary"
              href={profileHref}
              aria-current={
                pathname === profileHref.split(/[?#]/)[0] ? "page" : undefined
              }
              onClick={close}
            >
              <UserRound size={18} aria-hidden="true" />
              Mi perfil
            </Link>
            <Link
              className="button secondary"
              href="/bookings"
              onClick={close}
              aria-current={pathname === "/bookings" ? "page" : undefined}
            >
              <CalendarDays size={18} aria-hidden="true" />
              Mis reservas
            </Link>
            <div className="account-exit">
              <Logout onSuccess={close} showIcon />
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
