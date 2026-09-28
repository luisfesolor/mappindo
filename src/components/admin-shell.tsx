import { cookies } from "next/headers";
import { AdminTheme, AdminThemeToggle } from "./admin-theme";
import { adminTheme } from "@/modules/admin/theme";
import { FilePenLine } from "lucide-react";
import { AdminSearch } from "./admin-search";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarCheck,
  Settings,
  Star,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Map,
  UserRound,
  Scale,
  Flag,
} from "lucide-react";
import styles from "@/app/admin/admin.module.css";
const entries = [
  ["summary", "Dashboard", LayoutDashboard],
  ["verifications", "Verificaciones", ShieldCheck],
  ["providers", "Guías y anfitriones", Users],
  ["plans", "Planes", Map],
  ["reports", "Reportes", Flag],
  ["users", "Usuarios", UserRound],
  ["content", "CMS & Ads", FilePenLine],
  ["legal", "Legales", Scale],
  ["reviews", "Reseñas", Star],
  ["bookings", "Reservas", CalendarCheck],
  ["settings", "Configuración", Settings],
] as const;
export async function AdminShell({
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
  const theme = adminTheme(
    (await cookies()).get("mappindo-admin-theme")?.value,
  );
  return (
    <AdminTheme initial={theme}>
      <aside className={styles.sidebar}>
        <Link
          className={styles.logo}
          href="/"
          aria-label="Mappindo · volver al sitio"
        >
          <Image
            className={styles.logoDark}
            src="/brand/logo-admin.svg"
            width={160}
            height={48}
            alt="Mappindo"
          />
          <Image
            className={styles.logoLight}
            src="/brand/mappindo-logo-primary.svg"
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
          <AdminThemeToggle />
          <Link href="/profile" aria-label="Mi perfil de administrador">
            {profile}
          </Link>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </AdminTheme>
  );
}
