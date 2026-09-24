"use client";
import { Action } from "@/components/action";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap narrow">
      <h1>No pudimos cargar esta página.</h1>
      <p>Inténtalo de nuevo en unos momentos.</p>
      <Action variant="primary" onClick={reset}>Reintentar</Action>
    </section>
  );
}
