"use client";

import { usePathname } from "next/navigation";

const scenes: Record<string, string> = {
  "/login": "login",
  "/register": "register",
  "/forgot-password": "forgot",
  "/reset-password": "reset",
  "/welcome": "welcome",
  "/email-verified": "verified",
  "/contacto": "contact",
};

/** Persists through soft navigation so the light can move between page states. */
export function PageAtmosphere() {
  const pathname = usePathname();
  const scene = scenes[pathname] ?? "none";
  return (
    <div className="page-atmosphere" data-scene={scene} aria-hidden="true">
      <span className="page-atmosphere-orb page-atmosphere-orb-a" />
      <span className="page-atmosphere-orb page-atmosphere-orb-b" />
      <span className="page-atmosphere-orb page-atmosphere-orb-c" />
    </div>
  );
}
