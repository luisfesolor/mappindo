import { LegalArticle } from "@/components/legal-article";
import { legalDocuments, legalKeys, type LegalKey } from "@/modules/legal/constants";
import { publishedLegal } from "@/modules/legal/service";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "./legal-public.module.css";
import { publicMetadata } from "@/lib/site-metadata";

export const dynamic = "force-dynamic";
const routes: Record<string, LegalKey> = {
  terminos: "USER_TERMS", privacidad: "PRIVACY_POLICY",
  proveedores: "PROVIDER_TERMS", riesgos: "RISK_ACKNOWLEDGEMENT",
};
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const key = routes[(await params).slug];
  if (!key) return { robots: { index: false, follow: false } };
  const version = await publishedLegal(key);
  return { ...publicMetadata(legalDocuments[key].label, `Consulta ${legalDocuments[key].label.toLowerCase()} de Mappindo y las condiciones aplicables a la plataforma.`, legalDocuments[key].path), ...(!version ? { robots: { index: false, follow: false } } : {}) };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const key = routes[slug];
  if (!key) notFound();
  const version = await publishedLegal(key);
  return <section className={styles.shell}>
    <aside className={styles.sidebar}>
      <nav className={styles.desktopNav} aria-label="Documentos legales">
        <p className={styles.navLabel}>Documentos legales</p>
        {legalKeys.map((item) => <Link key={item} href={legalDocuments[item].path} aria-current={item === key ? "page" : undefined}>{legalDocuments[item].label}</Link>)}
      </nav>
      <nav className={styles.mobileNav} aria-label="Documentos legales">
        <details>
          <summary><span><small>Documentos legales</small><strong>{legalDocuments[key].label}</strong></span><ChevronDown size={20} aria-hidden="true" /></summary>
          <div className={styles.mobileLinks}>
            {legalKeys.map((item) => <Link key={item} href={legalDocuments[item].path} aria-current={item === key ? "page" : undefined}>{legalDocuments[item].label}</Link>)}
          </div>
        </details>
      </nav>
    </aside>
    <div className={styles.content}>
      <LegalArticle version={version} title={legalDocuments[key].label} publicView />
    </div>
  </section>;
}
