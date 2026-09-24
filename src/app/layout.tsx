import { PublicChrome } from "@/components/public-chrome";
import { InputModality } from "@/components/input-modality";
import { RouteScroll } from "@/components/route-scroll";
import { siteMetadata } from "@/lib/site-metadata";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { legalDocuments } from "@/modules/legal/constants";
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
            <Image
              src="/brand/mappindo-logo-primary.svg"
              alt="Mappindo"
              width={180}
              height={(180 * 242.61) / 1004.13}
            />
            <nav className="footer-legal-nav" aria-label="Documentos legales">
              <Link href={legalDocuments.USER_TERMS.path}>Términos de uso</Link>
              <Link href={legalDocuments.PRIVACY_POLICY.path}>Política de privacidad</Link>
              <Link href={legalDocuments.PROVIDER_TERMS.path}>Términos para guías y anfitriones</Link>
              <Link href={legalDocuments.RISK_ACKNOWLEDGEMENT.path}>Reconocimiento de riesgos y seguridad</Link>
            </nav>
            <small>© {new Date().getFullYear()} Mappindo</small>
          </footer>
        </PublicChrome>
      </body>
    </html>
  );
}
