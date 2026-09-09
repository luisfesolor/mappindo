"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
export function HeaderNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal">
      <Link
        href="/hosts"
        aria-current={
          pathname === "/hosts" || pathname.startsWith("/hosts/")
            ? "page"
            : undefined
        }
      >
        Guías locales
      </Link>
      <Link
        href="/saved"
        aria-current={pathname === "/saved" ? "page" : undefined}
      >
        <Heart size={18} />
        Guardados
      </Link>
    </nav>
  );
}
