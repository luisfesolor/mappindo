"use client";
import { usePathname } from "next/navigation";
export function PublicChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path === "/admin" ||
    path.startsWith("/admin/") ||
    (path.startsWith("/provider/experiences/") && !path.endsWith("/departures"))
    ? null
    : children;
}
