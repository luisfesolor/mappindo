import { PublicChrome } from "@/components/public-chrome";
import { InputModality } from "@/components/input-modality";
import { RouteScroll } from "@/components/route-scroll";
import { siteMetadata } from "@/lib/site-metadata";
import Link from "next/link";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
import { legalDocuments } from "@/modules/legal/constants";
import { Mail } from "lucide-react";
import { siteContact } from "@/lib/site-contact";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
import "./ui-polish.css";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return siteMetadata();
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <InputModality />
        <RouteScroll />
        <a className="skip" href="#main">
          Saltar al contenido
        </a>
        <PublicChrome>
          <SiteHeader />
        </PublicChrome>
        <main id="main">{children}</main>
        <PublicChrome>
          <footer>
            <div className="footer-inner">
              <div className="footer-columns">
                <nav aria-label="Mappindo">
                  <h2 className="footer-brand"><Image src="/brand/logo-admin.svg" alt="Mappindo" width={176} height={43} /></h2>
                  <Link href="/hosts">Guías locales</Link>
                  <Link href="/saved">Guardados</Link>
                  <Link href="/contacto">Ayuda y contacto</Link>
                </nav>
                <nav aria-label="Documentos legales">
                  <h2>Legal</h2>
                  <Link href={legalDocuments.USER_TERMS.path}>Términos de uso</Link>
                  <Link href={legalDocuments.PRIVACY_POLICY.path}>Política de privacidad</Link>
                  <Link href={legalDocuments.PROVIDER_TERMS.path}>Términos para guías y anfitriones</Link>
                  <Link href={legalDocuments.RISK_ACKNOWLEDGEMENT.path}>Reconocimiento de riesgos y seguridad</Link>
                </nav>
                <div className="footer-contact">
                  <h2>Contacto</h2>
                  <span>Contacto general</span>
                  <a href={`mailto:${siteContact.general}`}><Mail size={15} aria-hidden="true" />{siteContact.general}</a>
                  <span>Soporte · Privacidad · PQR</span>
                  <a href={`mailto:${siteContact.support}`}><Mail size={15} aria-hidden="true" />{siteContact.support}</a>
                </div>
              </div>
              <div className="footer-secondary"><small>© {new Date().getFullYear()} Mappindo</small></div>
            </div>
          </footer>
        </PublicChrome>
      </body>
    </html>
  );
}
