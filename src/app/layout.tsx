import { PublicChrome } from "@/components/public-chrome";
import type { Metadata } from "next";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
import "./ui-polish.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "Mappindo | Guías locales y planes por descubrir",
    template: "%s · Mappindo",
  },
  icons: { icon: "/brand/pin.svg" },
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
