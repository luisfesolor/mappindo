import { quote } from "../src/modules/payments/domain";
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
export const homePaginationPlans = [
  {
    key: "sabores-chapinero",
    name: "Sabores de Chapinero [DEMO]",
    categoryId: "food",
    area: "Chapinero",
    priceCop: 79000,
    cover: "cafe-mercados",
    host: "ana",
    stops: [[4.6465, -74.0625], [4.6492, -74.0611]],
  },
  {
    key: "miradores-bogota",
    name: "Miradores de Bogotá [DEMO]",
    categoryId: "nature",
    area: "Cerros Orientales",
    priceCop: 68000,
    cover: "candelaria",
    host: "martin",
    stops: [[4.6058, -74.063], [4.6078, -74.0615]],
  },
  {
    key: "arte-san-felipe",
    name: "Arte urbano en San Felipe [DEMO]",
    categoryId: "art",
    area: "San Felipe",
    priceCop: 72000,
    cover: "despues-seis",
    host: "ana",
    stops: [[4.6635, -74.0715], [4.666, -74.07]],
  },
  {
    key: "cafe-usaquen",
    name: "Café de especialidad en Usaquén [DEMO]",
    categoryId: "coffee",
    area: "Usaquén",
    priceCop: 85000,
    cover: "cafe-mercados",
    host: "ana",
    stops: [[4.6947, -74.0308], [4.6965, -74.0291]],
  },
  {
    key: "cerros-caminata",
    name: "Caminata por los cerros [DEMO]",
    categoryId: "nature",
    area: "Cerros Orientales",
    priceCop: 65000,
    cover: "candelaria",
    host: "martin",
    stops: [[4.646, -74.055], [4.6485, -74.0535]],
  },
  {
    key: "mercados-cocina",
    name: "Mercados y cocina local [DEMO]",
    categoryId: "culture",
    area: "La Candelaria",
    priceCop: 76000,
    cover: "birras",
    host: "martin",
    stops: [[4.5988, -74.0695], [4.5969, -74.0706]],
  },
] as const;

export async function seedHomePagination(db: PrismaClient) {
  assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL!);
  const providers = await db.providerProfile.findMany({
    where: {
      id: { in: ["dev-seed-provider-ana", "dev-seed-provider-martin"] },
    },
    select: { id: true },
  });
  if (providers.length !== 2)
    throw new Error(
      "Run the existing development demo seed before Home pagination fixtures.",
    );
  await db.$transaction(async (tx) => {
    for (const plan of homePaginationPlans) {
      const id = `dev-seed-home-20260923-${plan.key}`;
      await tx.tour.upsert({
        where: { id },
        update: {},
        create: {
          id,
          slug: id,
          providerId: `dev-seed-provider-${plan.host}`,
          categoryId: plan.categoryId,
          city: "Bogotá",
          citySlug: "bogota",
          area: plan.area,
          name: plan.name,
          coverPhotoUrl: `/demo/plans/${plan.cover}-photo.webp`,
          description: `Plan ficticio de desarrollo para comprobar el catálogo. Un recorrido en ${plan.area} con paradas breves y tiempo para conversar.`,
          durationMinutes: 150,
          priceCop: plan.priceCop,
          minGuests: 1,
          maxGuests: 8,
          languages: ["es"],
          includes: "Acompañamiento durante el recorrido.",
          excludes: "Consumos y transporte.",
          recommendations: "Lleva zapatos cómodos y agua.",
          cancellationPolicy: "Plan ficticio de desarrollo. Sin cobros online.",
          status: "PUBLISHED",
          publishedAt: new Date("2026-09-22T12:00:00Z"),
        },
      });
      for (const [position, name] of [
        `Encuentro en ${plan.area}`,
        `Recorrido por ${plan.area}`,
      ].entries()) {
        const [latitude, longitude] = plan.stops[position];
        await tx.tourStop.upsert({
          where: { tourId_position: { tourId: id, position } },
          update: { latitude, longitude },
          create: {
            id: `${id}-stop-${position}`,
            tourId: id,
            position,
            name,
            description: "Parada ficticia para pruebas de desarrollo.",
            durationMinutes: 45,
            latitude,
            longitude,
          },
        });
      }
    }
  });
  console.log(
    "Home pagination demo ready: 6 published plans, 12 stops, no bookings or reviews.",
  );
}
export async function seedDevelopment(db: PrismaClient) {
  assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL!);
  const password = await hashPassword("MappindoDemo2026!");
  await db.$transaction(
    async (tx) => {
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
              "Plan ficticio de desarrollo. Reservas de prueba, sin cobros online.",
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

      // Demo bookings share the real relation graph and seat accounting. No mail/payment calls.
      const travelers = ["Lucía Demo", "Diego Demo", "Sofía Demo"];
      for (const [i, name] of travelers.entries()) {
        await tx.user.upsert({
          where: { id: "dev-seed-traveler-" + i },
          update: {},
          create: {
            id: "dev-seed-traveler-" + i,
            name,
            email: "traveler" + i + "@example.test",
            emailVerified: true,
          },
        });
        await tx.userRole.upsert({
          where: {
            userId_role: { userId: "dev-seed-traveler-" + i, role: "USER" },
          },
          update: {},
          create: { userId: "dev-seed-traveler-" + i, role: "USER" },
        });
        if (i === 1)
          await tx.account.upsert({
            where: { id: "dev-seed-account-traveler-1" },
            update: {},
            create: {
              id: "dev-seed-account-traveler-1",
              userId: "dev-seed-traveler-1",
              accountId: "dev-seed-traveler-1",
              providerId: "credential",
              password,
            },
          });
      }
      for (const [key, ratings] of [
        ["candelaria", [5, 4, 5]],
        ["birras", [4, 5]],
      ] as const) {
        const tourId = "dev-seed-plan-" + key;
        await tx.$queryRaw`SELECT id FROM "Tour" WHERE id = ${tourId} FOR UPDATE`;
        const tour = await tx.tour.findUniqueOrThrow({ where: { id: tourId } });
        const departureId = tourId + "-demo-past";
        await tx.tourDeparture.upsert({
          where: { id: departureId },
          update: {},
          create: {
            id: departureId,
            tourId,
            startsAt: new Date("2026-09-09T15:00:00Z"),
            capacity: tour.maxGuests,
          },
        });
        for (const [i, rating] of ratings.entries()) {
          const id = departureId + "-booking-" + i;
          const existing = await tx.booking.findUnique({ where: { id } });
          if (!existing) {
            const d = await tx.tourDeparture.findUniqueOrThrow({
              where: { id: departureId },
            });
            if (d.reservedSeats + 1 > d.capacity)
              throw new Error("Demo departure capacity exceeded");
            await tx.booking.create({
              data: {
                id,
                tourId,
                departureId,
                userId: "dev-seed-traveler-" + i,
                status: "COMPLETED",
                completedAt: new Date("2026-09-09T19:00:00Z"),
                createdAt: new Date("2026-09-08T12:00:00Z"),
                policySnapshot:
                  "Reserva ficticia de desarrollo. Sin cobro online.",
                ...quote(tour.priceCop, 1, 0),
              },
            });
            await tx.tourDeparture.update({
              where: { id: departureId },
              data: { reservedSeats: { increment: 1 } },
            });
          }
          const booking = await tx.booking.findUniqueOrThrow({ where: { id } });
          if (booking.status !== "COMPLETED" || !booking.completedAt)
            throw new Error("Demo review requires a completed booking");
          await tx.review.upsert({
            where: { bookingId: id },
            update: {},
            create: {
              id: id + "-review",
              bookingId: id,
              rating,
              status: "VISIBLE",
              body: [
                "Reseña ficticia de desarrollo: recorrido agradable y buenas historias.",
                "Reseña ficticia de desarrollo: buenas paradas y tiempo para conversar.",
                "Reseña ficticia de desarrollo: una forma cercana de conocer el centro.",
              ][i],
              createdAt: new Date("2026-09-10T12:00:00Z"),
            },
          });
        }
      }
      const tour = await tx.tour.findUniqueOrThrow({
        where: { id: "dev-seed-plan-candelaria" },
      });
      const futureId = tour.id + "-demo-future";
      const startsAt = new Date();
      startsAt.setUTCDate(startsAt.getUTCDate() + 7);
      startsAt.setUTCHours(15, 0, 0, 0);
      // First run fixes the date; subsequent runs never move an existing booking.
      const departure = await tx.tourDeparture.upsert({
        where: { id: futureId },
        update: {},
        create: {
          id: futureId,
          tourId: tour.id,
          startsAt,
          capacity: tour.maxGuests,
        },
      });
      const id = futureId + "-booking";
      if (!(await tx.booking.findUnique({ where: { id } }))) {
        if (
          tour.status !== "PUBLISHED" ||
          departure.blocked ||
          departure.startsAt <= new Date() ||
          departure.capacity - departure.reservedSeats < 1
        )
          throw new Error("Demo booking requires an available departure");
        await tx.booking.create({
          data: {
            id,
            tourId: tour.id,
            departureId: futureId,
            userId: "dev-seed-traveler-0",
            status: "CONFIRMED",
            ...quote(tour.priceCop, 1, 0),
            policySnapshot: "Reserva ficticia de desarrollo. Sin cobro online.",
          },
        });
        await tx.tourDeparture.update({
          where: { id: futureId },
          data: { reservedSeats: { increment: 1 } },
        });
      }
    },
    { timeout: 30000 },
  );
  console.log(
    "Demo seed ready: 2 profiles, 4 plans, 12 stops, 3 travelers, 5 completed bookings/reviews, 1 future booking. No payments or emails.",
  );
}
