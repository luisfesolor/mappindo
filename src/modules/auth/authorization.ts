import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { trustedAuthHeaders } from "@/lib/client-identity";
export async function actor() {
  const session = await auth().api.getSession({ headers: trustedAuthHeaders(await headers()) });
  if (!session) throw new DomainError("Inicia sesión para continuar.", 401);
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    include: { roles: true, provider: { include: { verifications: true } } },
  });
  if (!user || user.suspendedAt)
    throw new DomainError("Esta cuenta no está disponible.", 403);
  if (!user.emailVerified)
    throw new DomainError("Verifica tu correo para continuar.", 403);
  return user;
}
export async function admin() {
  const user = await actor();
  if (!user.roles.some((r) => r.role === "ADMIN"))
    throw new DomainError("No tienes permiso para acceder.", 403);
  return user;
}
export async function providerActor() {
  const user = await actor();
  if (!user.provider || !user.roles.some((role) => role.role === "PROVIDER"))
    throw new DomainError(
      "Primero completa tu perfil de guía o anfitrión.",
      403,
    );
  return { ...user, provider: user.provider };
}
