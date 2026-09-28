import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { admin } from "@/modules/auth/authorization";
import { limitActor } from "@/lib/rate-limit";
import { categoryIds } from "@/modules/tours/categories";
import { slugify } from "@/modules/tours/schema";

export const operationInput = z.object({
  registrationsEnabled: z.boolean(),
  providerPublishingEnabled: z.boolean(),
  bookingsEnabled: z.boolean(),
  localHostOnboardingEnabled: z.boolean(),
  professionalGuideOnboardingEnabled: z.boolean(),
}).strict();
export type OperationSettings = z.infer<typeof operationInput>;
const defaults: OperationSettings = {
  registrationsEnabled: true,
  providerPublishingEnabled: true,
  bookingsEnabled: true,
  localHostOnboardingEnabled: true,
  professionalGuideOnboardingEnabled: true,
};
const operationKeys = ["registrationsEnabled", "providerPublishingEnabled", "bookingsEnabled"] as const;
const onboardingKeys = ["localHostOnboardingEnabled", "professionalGuideOnboardingEnabled"] as const;
const cityIds = ["bogota", "medellin", "cartagena", "cali", "santa-marta"] as const;
type Key = keyof OperationSettings;

export async function readOperationalSettings(tx: Prisma.TransactionClient | ReturnType<typeof db> = db()) {
  const row = await tx.platformSettings.findUnique({ where: { id: "platform" }, select: {
    registrationsEnabled: true, providerPublishingEnabled: true, bookingsEnabled: true,
    localHostOnboardingEnabled: true, professionalGuideOnboardingEnabled: true,
  } });
  return row ?? defaults;
}
export async function lockedOperationalSettings(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT id FROM "PlatformSettings" WHERE id = 'platform' FOR SHARE`;
  return readOperationalSettings(tx);
}
export function requireEnabled(enabled: boolean, message: string) {
  if (!enabled) throw new DomainError(message, 503);
}
export async function saveOperationalSettings(input: unknown) {
  const actor = await admin();
  await limitActor(actor.id, "admin-operations", 20);
  const { expected, next: data } = z.object({ expected: operationInput, next: operationInput }).strict().parse(input);
  return db().$transaction(async (tx) => {
    await tx.platformSettings.upsert({ where: { id: "platform" }, create: { id: "platform" }, update: {} });
    await tx.$queryRaw`SELECT id FROM "PlatformSettings" WHERE id = 'platform' FOR UPDATE`;
    const previous = await tx.platformSettings.findUniqueOrThrow({ where: { id: "platform" } });
    if ([...operationKeys, ...onboardingKeys].some((key) => previous[key] !== expected[key]))
      throw new DomainError("La configuración cambió. Actualiza la página antes de guardar.", 409);
    const changed = (keys: readonly Key[]) => keys.filter((key) => previous[key] !== data[key]);
    const operationChanges = changed(operationKeys);
    const onboardingChanges = changed(onboardingKeys);
    if (operationChanges.length || onboardingChanges.length) {
      await tx.platformSettings.update({ where: { id: "platform" }, data });
      for (const [keys, action] of [
        [operationChanges, "PLATFORM_OPERATION_UPDATED"],
        [onboardingChanges, "PROVIDER_ONBOARDING_UPDATED"],
      ] as const) {
        if (!keys.length) continue;
        await tx.adminAction.create({ data: {
          actorId: actor.id, action, targetId: "platform",
          note: keys.map((key) => `${key}: ${previous[key]} → ${data[key]}`).join("; "),
        } });
      }
    }
    return data;
  });
}

export async function catalog() {
  const [categories, cities] = await Promise.all([
    db().tourCategory.findMany({ where: { id: { in: [...categoryIds] } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db().operatingCity.findMany({ where: { id: { in: [...cityIds] } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  return { categories, cities };
}
const catalogInput = z.object({
  kind: z.enum(["category", "city"]),
  id: z.string().min(1).max(100),
  action: z.enum(["toggle", "up", "down"]),
}).strict();
export async function changeCatalog(input: unknown) {
  const actor = await admin();
  await limitActor(actor.id, "admin-catalog", 30);
  const data = catalogInput.parse(input);
  if (data.kind === "category" && !categoryIds.some((id) => id === data.id))
    throw new DomainError("Categoría no disponible.", 404);
  if (data.kind === "city" && !cityIds.some((id) => id === data.id))
    throw new DomainError("Ciudad no disponible.", 404);
  return db().$transaction(async (tx) => {
    // A table lock makes reorder and state changes deterministic under concurrent admins.
    if (data.kind === "category") await tx.$executeRaw`LOCK TABLE "TourCategory" IN SHARE ROW EXCLUSIVE MODE`;
    else await tx.$executeRaw`LOCK TABLE "OperatingCity" IN SHARE ROW EXCLUSIVE MODE`;
    const rows = data.kind === "category"
      ? await tx.tourCategory.findMany({ where: { id: { in: [...categoryIds] } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] })
      : await tx.operatingCity.findMany({ where: { id: { in: [...cityIds] } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
    const index = rows.findIndex((row) => row.id === data.id);
    if (index < 0) throw new DomainError("Elemento de catálogo no encontrado.", 404);
    const item = rows[index];
    if (data.action === "toggle") {
      const next = !item.active;
      if (data.kind === "category") await tx.tourCategory.update({ where: { id: item.id }, data: { active: next } });
      else await tx.operatingCity.update({ where: { id: item.id }, data: { active: next } });
      await tx.adminAction.create({ data: { actorId: actor.id,
        action: data.kind === "category" ? "CATEGORY_STATE_UPDATED" : "CITY_STATE_UPDATED",
        targetId: item.id, note: `active: ${item.active} → ${next}` } });
    } else {
      const nextIndex = index + (data.action === "up" ? -1 : 1);
      if (nextIndex < 0 || nextIndex >= rows.length) return { changed: false };
      const other = rows[nextIndex];
      if (data.kind === "category") {
        await tx.tourCategory.update({ where: { id: item.id }, data: { sortOrder: other.sortOrder } });
        await tx.tourCategory.update({ where: { id: other.id }, data: { sortOrder: item.sortOrder } });
      } else {
        await tx.operatingCity.update({ where: { id: item.id }, data: { sortOrder: other.sortOrder } });
        await tx.operatingCity.update({ where: { id: other.id }, data: { sortOrder: item.sortOrder } });
      }
      await tx.adminAction.create({ data: { actorId: actor.id,
        action: data.kind === "category" ? "CATEGORY_ORDER_UPDATED" : "CITY_ORDER_UPDATED",
        targetId: item.id, note: `sortOrder: ${item.sortOrder} → ${other.sortOrder}` } });
    }
    return { changed: true };
  });
}

export async function assertTourCatalogChoice(tx: Prisma.TransactionClient, data: { categoryId: string; city: string }, existing?: { categoryId: string; city: string }) {
  if (!existing || existing.categoryId !== data.categoryId) {
    await tx.$queryRaw`SELECT id FROM "TourCategory" WHERE id = ${data.categoryId} FOR SHARE`;
    const category = await tx.tourCategory.findUnique({ where: { id: data.categoryId } });
    if (!category?.active) throw new DomainError("Esta categoría no está disponible para nuevos planes.", 409);
  }
  if (!existing || slugify(existing.city) !== slugify(data.city)) {
    const slug = slugify(data.city);
    await tx.$queryRaw`SELECT id FROM "OperatingCity" WHERE slug = ${slug} FOR SHARE`;
    const city = await tx.operatingCity.findUnique({ where: { slug } });
    if (!city?.active) throw new DomainError("Esta ciudad no está disponible para nuevos planes.", 409);
  }
}
