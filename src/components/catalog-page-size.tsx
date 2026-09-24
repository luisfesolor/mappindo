"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
/** Resolve only an initial visit. Explicit URLs and subsequent resizes keep their page size. */
export function CatalogPageSize({ pending = true }: { pending?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("pageSize")) return;
    url.searchParams.set(
      "pageSize",
      window.matchMedia("(min-width: 1051px)").matches ? "9" : "6",
    );
    router.replace(url.pathname + url.search + url.hash, { scroll: false });
  }, [router]);
  return pending ? <p role="status">Preparando planes…</p> : null;
}
