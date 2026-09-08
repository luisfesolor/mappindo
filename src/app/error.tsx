"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap narrow">
      <h1>No pudimos cargar esta página.</h1>
      <p>Inténtalo de nuevo en unos momentos.</p>
      <button onClick={reset}>Reintentar</button>
    </section>
  );
}
