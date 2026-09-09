import { hashPassword } from "better-auth/crypto";
import type { PrismaClient } from "../src/generated/prisma/client";
export function assertDevelopmentSeed(
  environment: string | undefined,
  connection: string,
) {
  const host = new URL(connection).hostname;
  if (
    !["development", "test"].includes(environment ?? "") ||
    !["localhost", "127.0.0.1", "[::1]"].includes(host)
  )
    throw new Error(
      "Demo seed requires development/test and a local database.",
    );
}
export async function seedDevelopment(db: PrismaClient) {
  assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL!);
  const password = await hashPassword("MappindoDemo2026!");
  await db.$transaction(async (tx) => {
    for (const person of [
      {
        key: "ana",
        name: "Ana Torres",
        type: "LOCAL_HOST" as const,
        avatar: "avatar_02",
        bio: "Perfil ficticio de desarrollo. Me gusta caminar por el centro y compartir lugares donde tomar café y conversar.",
      },
      {
        key: "martin",
        name: "Martín Díaz",
        type: "PROFESSIONAL_GUIDE" as const,
        avatar: "avatar_01",
        bio: "Perfil ficticio de desarrollo. Organizo recorridos a pie por Bogotá con paradas para conocer su historia y su vida nocturna.",
      },
    ]) {
      const id = "dev-seed-user-" + person.key;
      const providerId = "dev-seed-provider-" + person.key;
      const data = {
        name: person.name,
        email: person.key + "@example.test",
        emailVerified: true,
        avatarPresetId: person.avatar,
        avatarMode: "PRESET",
      };
      await tx.user.upsert({
        where: { id },
        update: {},
        create: { id, ...data },
      });
      await tx.account.upsert({
        where: { id: "dev-seed-account-" + person.key },
        update: {},
        create: {
          id: "dev-seed-account-" + person.key,
          userId: id,
          accountId: id,
          providerId: "credential",
          password,
        },
      });
      for (const role of ["USER", "PROVIDER"] as const)
        await tx.userRole.upsert({
          where: { userId_role: { userId: id, role } },
          update: {},
          create: { userId: id, role },
        });
      await tx.providerProfile.upsert({
        where: { id: providerId },
        update: {},
        create: {
          id: providerId,
          userId: id,
          type: person.type,
          displayName: person.name,
          city: "Bogotá",
          bio: person.bio,
          languages: ["es", "en"],
        },
      });
      for (const kind of (person.type === "PROFESSIONAL_GUIDE"
        ? ["IDENTITY", "PROFESSIONAL"]
        : ["IDENTITY"]) as ("IDENTITY" | "PROFESSIONAL")[]) {
        await tx.providerVerification.upsert({
          where: { providerId_kind: { providerId, kind } },
          update: {},
          create: {
            id: providerId + "-" + kind.toLowerCase(),
            providerId,
            kind,
            status: "APPROVED",
            internalNote:
              "SIMULACIÓN DEVELOPMENT: no representa una revisión real ni contiene documentos.",
            reviewedAt: new Date("2026-09-08T12:00:00Z"),
          },
        });
      }
    }
    const plans = [
      {
        key: "candelaria",
        host: "ana",
        name: "La Candelaria, entre calles y colores",
        categoryId: "culture",
        priceCop: 60000,
        durationMinutes: 150,
        maxGuests: 8,
        stops: ["Plaza de Bolívar", "Calle del Embudo", "Chorro de Quevedo"],
      },
      {
        key: "cafe-mercados",
        host: "ana",
        name: "Café, mercados y sabores de Bogotá",
        categoryId: "coffee",
        priceCop: 75000,
        durationMinutes: 180,
        maxGuests: 6,
        stops: [
          "Plaza de mercado La Concordia",
          "Calle del Embudo",
          "Parque de los Periodistas",
        ],
      },
      {
        key: "birras",
        host: "martin",
        name: "Birras e historias en el centro",
        categoryId: "nightlife",
        priceCop: 85000,
        durationMinutes: 180,
        maxGuests: 6,
        stops: [
          "Parque de los Periodistas",
          "Chorro de Quevedo",
          "Plaza de mercado La Concordia",
        ],
      },
      {
        key: "despues-seis",
        host: "martin",
        name: "Bogotá después de las seis",
        categoryId: "nightlife",
        priceCop: 95000,
        durationMinutes: 150,
        maxGuests: 8,
        stops: [
          "Plaza de Bolívar",
          "Parque de los Periodistas",
          "Chorro de Quevedo",
        ],
      },
    ];
    const coordinates: Record<string, [number, number]> = {
      "Plaza de Bolívar": [4.5981, -74.0758],
      "Calle del Embudo": [4.5969, -74.0706],
      "Chorro de Quevedo": [4.5967, -74.0705],
      "Plaza de mercado La Concordia": [4.5988, -74.0695],
      "Parque de los Periodistas": [4.6013, -74.0704],
    };
    for (const plan of plans) {
      const id = "dev-seed-plan-" + plan.key;
      await tx.tour.upsert({
        where: { id },
        update: {},
        create: {
          id,
          providerId: "dev-seed-provider-" + plan.host,
          categoryId: plan.categoryId,
          slug: id,
          city: "Bogotá",
          citySlug: "bogota",
          area: "La Candelaria",
          name: plan.name,
          coverPhotoUrl: `/demo/plans/${plan.key}-photo.webp`,
          description:
            "Plan ficticio para pruebas de desarrollo. Caminaremos en un grupo pequeño por el centro de Bogotá, con tiempo para conversar y conocer cada parada.",
          durationMinutes: plan.durationMinutes,
          priceCop: plan.priceCop,
          minGuests: 1,
          maxGuests: plan.maxGuests,
          languages: ["es", "en"],
          includes: "Acompañamiento durante el recorrido.",
          excludes: "Consumos y transporte.",
          recommendations:
            "Lleva zapatos cómodos y una chaqueta para la lluvia.",
          cancellationPolicy:
            "Dato de desarrollo. Este plan no admite reservas ni pagos.",
          status: "PUBLISHED",
          publishedAt: new Date("2026-09-08T12:00:00Z"),
        },
      });
      await tx.tour.updateMany({
        where: {
          id,
          coverPhotoUrl: { in: ["", `/demo/plans/${plan.key}.webp`] },
          images: { none: {} },
        },
        data: { coverPhotoUrl: `/demo/plans/${plan.key}-photo.webp` },
      });
      for (const [position, name] of plan.stops.entries())
        await tx.tourStop.upsert({
          where: { tourId_position: { tourId: id, position } },
          update: {},
          create: {
            id: id + "-stop-" + position,
            tourId: id,
            position,
            name,
            description: "Parada del recorrido ficticio de desarrollo.",
            durationMinutes: 30,
            latitude: coordinates[name][0],
            longitude: coordinates[name][1],
          },
        });
    }
  });
  console.log(
    "Demo seed ready: 2 profiles, 4 plans, 12 stops. No R2 uploads or identity documents.",
  );
}
