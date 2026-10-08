import styles from "./legal-article.module.css";

export type LegalArticleVersion = {
  title: string;
  body: string;
  publicVersion: string | null;
  effectiveAt: Date | string | null;
};
export function LegalArticle({ version, title, preview = false, publicView = false }: { version: LegalArticleVersion | null; title?: string; preview?: boolean; publicView?: boolean }) {
  // Resolve only publication metadata from the actual version, never invent legal facts.
  const body = publicView && version
    ? version.body.replaceAll("[VERSIÓN PUBLICABLE]", version.publicVersion || "versión pendiente")
      .replaceAll("[FECHA DE VIGENCIA]", version.effectiveAt ? new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" }).format(new Date(version.effectiveAt)) : "fecha pendiente")
    : version?.body;
  const parts = body?.trim().split(/\n\s*\n/) ?? [];
  if (version && parts[0] === `# ${version.title}`) parts.shift();
  return <article className={`${styles.article} ${publicView ? styles.publicView : ""}`}>
    {preview && <p className={styles.preview}>Vista previa · Borrador no publicado</p>}
    <header className={styles.header}>
      {publicView && <p className={styles.eyebrow}>Información legal</p>}
      <h1>{version?.title ?? title}</h1>
      {version && <p className={styles.metadata}>Versión {version.publicVersion || "pendiente"} · Vigente desde {version.effectiveAt ? new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" }).format(new Date(version.effectiveAt)) : "fecha pendiente"}</p>}
    </header>
    {version ? <div className={styles.body}>
      {parts.map((part, index) => {
        if (part.startsWith("# ")) return <h2 key={index}>{part.slice(2)}</h2>;
        if (part.startsWith("## ")) return <h2 key={index}>{part.slice(3)}</h2>;
        if (part.startsWith("### ")) return <h3 key={index}>{part.slice(4)}</h3>;
        const lines = part.split(/\r?\n/);
        if (lines.every((line) => /^[-*] /.test(line))) return <ul key={index}>{lines.map((line, item) => <li key={item}>{line.slice(2)}</li>)}</ul>;
        if (lines.every((line) => /^\d+\. /.test(line))) return <ol key={index}>{lines.map((line, item) => <li key={item}>{line.replace(/^\d+\. /, "")}</li>)}</ol>;
        return <p key={index}>{part}</p>;
      })}
    </div> : <p className={styles.empty}>Este documento aún no está disponible.</p>}
  </article>;
}
