import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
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
    "Conoce experiencias y recorridos de la mano de guías profesionales y anfitriones locales.",
  robots: { index: true, follow: true },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <a className="skip" href="#main">
          Saltar al contenido
        </a>
        <header>
          <Link href="/" aria-label="Mappindo, inicio">
            <Image
              src="/brand/logo.svg"
              alt="Mappindo"
              width={180}
              height={48}
              priority
            />
          </Link>
          <nav aria-label="Principal">
            <Link href="/experiences">Explorar</Link>
            <Link href="/provider">Crear una experiencia</Link>
            <Link className="nav-login" href="/login">
              Entrar
            </Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          <Image src="/brand/logo.svg" alt="Mappindo" width={180} height={48} />
          <p>Personas que conocen. Lugares por descubrir.</p>
          <a href="https://mappindo.com/brand">Nuestra marca</a>
          <small>© {new Date().getFullYear()} Mappindo</small>
        </footer>
      </body>
    </html>
  );
}
