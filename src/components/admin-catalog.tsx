"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert } from "./admin-alert";
import { Action } from "./action";

type Item = { id: string; name: string; active: boolean; sortOrder: number };
export function AdminCatalog({ categories, cities }: { categories: Item[]; cities: Item[] }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  async function change(kind: "category" | "city", id: string, action: "toggle" | "up" | "down") {
    setBusy(id);
    setError("");
    try {
      const response = await fetch("/api/admin/settings/catalog", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No pudimos actualizar el catálogo.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar el catálogo.");
    } finally { setBusy(""); }
  }
  const list = (title: string, kind: "category" | "city", items: Item[]) => (
    <section className="panel stack">
      <h2>{title}</h2>
      <p>El estado controla las opciones para nuevos planes. Los planes existentes siguen visibles.</p>
      <ul className="stack">{items.map((item, index) => (
        <li key={item.id} className="panel">
          <strong>{item.name}</strong> · {item.active ? "ACTIVA" : "PAUSADA"}
          <div>
            <Action type="button" variant="text" disabled={!!busy} onClick={() => void change(kind, item.id, "toggle")}>{item.active ? "Pausar" : "Activar"}</Action>{" "}
            <Action type="button" variant="text" disabled={!!busy || index === 0} onClick={() => void change(kind, item.id, "up")}>Subir</Action>{" "}
            <Action type="button" variant="text" disabled={!!busy || index === items.length - 1} onClick={() => void change(kind, item.id, "down")}>Bajar</Action>
          </div>
        </li>
      ))}</ul>
    </section>
  );
  return <div className="stack">{error && <AdminAlert tone="critical">{error}</AdminAlert>}{list("Categorías", "category", categories)}{list("Ciudades", "city", cities)}</div>;
}
