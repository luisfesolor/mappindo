import { PublicChrome } from "@/components/public-chrome";
import { InputModality } from "@/components/input-modality";
import { RouteScroll } from "@/components/route-scroll";
import { siteMetadata } from "@/lib/site-metadata";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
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
            <small>© {new Date().getFullYear()} Mappindo</small>
          </footer>
        </PublicChrome>
      </body>
    </html>
  );
}
