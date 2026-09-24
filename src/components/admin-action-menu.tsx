"use client";
import { useRef } from "react";
import { useDismissableMenu } from "./use-dismissable-menu";
import styles from "@/app/admin/admin.module.css";
export function AdminActionMenu({
  label,
  children,
  compact = false,
}: {
  label: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismissableMenu(ref);
  return (
    <details
      ref={ref}
      className={styles.actionMenu}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (ref.current) ref.current.open = false;
          ref.current?.querySelector("summary")?.focus();
        }
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          event.currentTarget.open = false;
      }}
    >
      <summary aria-label={`Acciones de ${label}`}>•••</summary>
      <div
        className={`${styles.menuBody} ${compact ? styles.compactMenu : ""}`}
      >
        {children}
      </div>
    </details>
  );
}
