import Link from "next/link";
import { paginationItems } from "@/lib/pagination";
export function Pagination({
  page,
  pages,
  href,
  label = "Páginas de resultados",
  className = "",
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  label?: string;
  className?: string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className={`catalog-pagination ${className}`.trim()} aria-label={label}>
      {page > 1 ? (
        <Link href={href(page - 1)}>Anterior</Link>
      ) : (
        <span aria-disabled="true">Anterior</span>
      )}
      {paginationItems(page, pages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={n}
            href={href(n)}
            aria-current={n === page ? "page" : undefined}
            aria-label={`Página ${n}`}
          >
            {n}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link href={href(page + 1)}>Siguiente</Link>
      ) : (
        <span aria-disabled="true">Siguiente</span>
      )}
    </nav>
  );
}
