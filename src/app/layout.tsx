import { PublicChrome } from "@/components/public-chrome";
import type { Metadata } from "next";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "Mappindo · Descubre con quien conoce",
    template: "%s · Mappindo",
  },
  description:
    "Conoce planes y recorridos de la mano de guías profesionales y anfitriones locales.",
  robots: { index: true, follow: true },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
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
              src="/brand/logo.svg"
              alt="Mappindo"
              width={180}
              height={48}
            />
            <small>© {new Date().getFullYear()} Mappindo</small>
          </footer>
        </PublicChrome>
      </body>
    </html>
  );
}
