import { FilePenLine } from "lucide-react";
import { AdminSearch } from "./admin-search";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard,
  ShieldCheck,
  Users,
  Map,
  UserRound,
} from "lucide-react";
import styles from "@/app/admin/admin.module.css";
const entries = [
  ["summary", "Resumen", LayoutDashboard],
  ["verifications", "Verificaciones", ShieldCheck],
  ["providers", "Guías y anfitriones", Users],
  ["plans", "Planes", Map],
  ["users", "Usuarios", UserRound],
  ["content", "Contenido", FilePenLine],
] as const;
export function AdminShell({
  section,
  title,
  profile,
  children,
  query = "",
}: {
  query?: string;
  section: string;
  title: string;
  profile: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link
          className={styles.logo}
          href="/"
          aria-label="Mappindo · volver al sitio"
        >
          <Image
            src="/brand/logo-admin.svg"
            width={160}
            height={48}
            alt="Mappindo"
          />
        </Link>
        <p className={styles.eyebrow}>ADMINISTRACIÓN</p>
        <nav aria-label="Administración">
          {entries.map(([key, label, Icon]) => (
            <Link
              key={key}
              href={`/admin?section=${key}`}
              aria-current={section === key ? "page" : undefined}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className={styles.workspace}>
        <div className={styles.topbar}>
          <div>
            <p className={styles.eyebrow}>ESPACIO DE ADMINISTRACIÓN</p>
            <h1>{title}</h1>
          </div>
          <AdminSearch initialQuery={query} key={query} />
          <Link href="/profile" aria-label="Mi perfil de administrador">
            {profile}
          </Link>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  );
}
