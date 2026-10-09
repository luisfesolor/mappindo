import { PublicChrome } from "@/components/public-chrome";
import type { Viewport } from "next";
import { InputModality } from "@/components/input-modality";
import { RouteScroll } from "@/components/route-scroll";
import { siteMetadata } from "@/lib/site-metadata";
import { SiteFooter } from "@/components/site-footer";
import { DecorativeMotion } from "@/components/decorative-motion";
import { SiteHeader } from "@/components/site-header";
import { PageAtmosphere } from "@/components/page-atmosphere";
import { CreatePlanEntryProvider } from "@/components/create-plan-entry";
import { jakartaFontVariables } from "@/lib/fonts";
import "./globals.css";
import "./ui-polish.css";
export const dynamic = "force-dynamic";
export const viewport: Viewport = {
  themeColor: "#f5fbfb",
  colorScheme: "light",
  viewportFit: "cover",
};
export function generateMetadata() {
  return siteMetadata();
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={jakartaFontVariables}>
      <body>
        <CreatePlanEntryProvider><DecorativeMotion>
        <InputModality />
        <RouteScroll />
        <a className="skip" href="#main">
          Saltar al contenido
        </a>
        <PublicChrome>
          <SiteHeader />
        </PublicChrome>
        <main id="main"><PageAtmosphere />{children}</main>
        <PublicChrome>
          <SiteFooter />
        </PublicChrome>
        </DecorativeMotion></CreatePlanEntryProvider>
      </body>
    </html>
  );
}
