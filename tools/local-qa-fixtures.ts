import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { seedDevelopment } from "../prisma/seed-development";
import { quote } from "../src/modules/payments/domain";

const url = new URL(process.env.DATABASE_URL || "");
if (
  process.env.NODE_ENV !== "development" ||
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.pathname !== "/mappindo_poststaging_qa_20260929_01" ||
  !process.env.MAPPINDO_QA_PASSWORD
)
  throw new Error(
    "Dedicated local QA database and generated credential required.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url.toString() }),
});
try {
  await seedDevelopment(db);
  const password = await hashPassword(process.env.MAPPINDO_QA_PASSWORD);
  const people = [
    {
      id: "local-qa-admin",
      email: "admin@example.test",
      name: "Admin QA",
      verified: true,
    },
    {
      id: "local-qa-new",
      email: "new@example.test",
      name: "Viajera nueva QA",
      verified: true,
    },
    {
      id: "local-qa-pending",
      email: "pending@example.test",
      name: "Cuenta pendiente QA",
      verified: false,
    },
    {
      id: "local-qa-unavailable",
      email: "unavailable@example.test",
      name: "Viajero con guardados no disponibles QA",
      verified: true,
    },
  ];
  for (const p of people) {
    await db.user.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        name: p.name,
        email: p.email,
        emailVerified: p.verified,
      },
    });
    await db.userRole.upsert({
      where: {
        userId_role: {
          userId: p.id,
          role: p.id.endsWith("admin") ? "ADMIN" : "USER",
        },
      },
      update: {},
      create: { userId: p.id, role: p.id.endsWith("admin") ? "ADMIN" : "USER" },
    });
  }
  const fixtureIds = [
    ...people.map((person) => person.id),
    "dev-seed-user-ana",
    "dev-seed-user-martin",
    "dev-seed-traveler-0",
    "dev-seed-traveler-1",
    "dev-seed-traveler-2",
  ];
  for (const u of await db.user.findMany({
    where: { id: { in: fixtureIds } },
    select: { id: true },
  })) {
    const where = {
      providerId_accountId: { providerId: "credential", accountId: u.id },
    };
    const existing = await db.account.findUnique({ where });
    if (
      !existing?.password ||
      !(await verifyPassword({
        hash: existing.password,
        password: process.env.MAPPINDO_QA_PASSWORD,
      }))
    ) {
      await db.account.upsert({
        where,
        update: { password },
        create: {
          id: `local-qa-credential-${u.id}`,
          userId: u.id,
          accountId: u.id,
          providerId: "credential",
          password,
        },
      });
    }
  }
  // Synthetic publications belong only to this QA database; the product-safe seed stays unchanged.
  for (const documentKey of [
    "USER_TERMS",
    "PRIVACY_POLICY",
    "PROVIDER_TERMS",
    "RISK_ACKNOWLEDGEMENT",
  ] as const) {
    const id = `local-qa-legal-${documentKey}`;
    await db.legalDocumentVersion.upsert({
      where: { id },
      update: {},
      create: {
        id,
        documentKey,
        title: `Documento sintético QA: ${documentKey}`,
        revisionLabel: "LOCAL-QA",
        publicVersion: "QA-2026-09-29",
        body: "# Documento sintético local\n\nSolo para probar flujos y consentimientos en localhost. No es un documento jurídico publicado de Mappindo.",
        status: "PUBLISHED",
        effectiveAt: new Date("2026-09-29"),
        publishedAt: new Date(),
        publishedById: "local-qa-admin",
        createdById: "local-qa-admin",
      },
    });
  }
  for (const tourId of [
    "dev-seed-plan-candelaria",
    "dev-seed-plan-cafe-mercados",
  ])
    await db.savedPlan.upsert({
      where: { userId_tourId: { userId: "dev-seed-traveler-0", tourId } },
      update: {},
      create: { userId: "dev-seed-traveler-0", tourId },
    });
  const unavailablePlanId = "local-qa-plan-unavailable";
  await db.tour.upsert({
    where: { id: unavailablePlanId },
    update: {},
    create: {
      id: unavailablePlanId,
      providerId: "dev-seed-provider-ana",
      categoryId: "culture",
      slug: unavailablePlanId,
      city: "Bogotá",
      citySlug: "bogota",
      area: "Centro",
      name: "Plan pausado sintético QA",
      description:
        "Plan sintético local para revisar guardados que dejaron de estar disponibles.",
      durationMinutes: 90,
      priceCop: 60000,
      minGuests: 1,
      maxGuests: 6,
      languages: ["es"],
      includes: "Acompañamiento sintético.",
      excludes: "No incluye pagos.",
      recommendations: "Solo QA local.",
      cancellationPolicy: "Datos sintéticos sin cobro online.",
      status: "PAUSED",
      coverPhotoUrl: "/demo/plans/candelaria-photo.webp",
    },
  });
  for (const userId of ["dev-seed-traveler-0", "local-qa-unavailable"])
    await db.savedPlan.upsert({
      where: { userId_tourId: { userId, tourId: unavailablePlanId } },
      update: {},
      create: { userId, tourId: unavailablePlanId },
    });
  for (const fixture of [
    {
      key: "completed-unreviewed",
      status: "COMPLETED" as const,
      startsAt: new Date("2026-09-20T15:00:00Z"),
      reservedSeats: 2,
    },
    {
      key: "cancelled",
      status: "CANCELLED" as const,
      startsAt: new Date("2026-10-06T15:00:00Z"),
      reservedSeats: 0,
    },
  ]) {
    const departureId = `local-qa-departure-${fixture.key}`;
    await db.$transaction(async (tx) => {
      await tx.tourDeparture.upsert({
        where: { id: departureId },
        update: {},
        create: {
          id: departureId,
          tourId: "dev-seed-plan-cafe-mercados",
          startsAt: fixture.startsAt,
          timezone: "America/Bogota",
          capacity: 6,
          reservedSeats: fixture.reservedSeats,
        },
      });
      await tx.booking.upsert({
        where: { id: `local-qa-booking-${fixture.key}` },
        update: {},
        create: {
          id: `local-qa-booking-${fixture.key}`,
          userId: "dev-seed-traveler-0",
          tourId: "dev-seed-plan-cafe-mercados",
          departureId,
          status: fixture.status,
          completedAt:
            fixture.status === "COMPLETED"
              ? new Date("2026-09-20T18:00:00Z")
              : null,
          ...quote(75000, 2, 0),
          policySnapshot: "Reserva sintética local QA. Sin cobro online.",
        },
      });
    });
  }
  console.log(
    "QA fixtures ready: admin, two creators, travelers with/without activity, pending account, plans, departures, bookings, reviews and synthetic legal publications. Password stored only in ignored .env.qa.local.",
  );
} finally {
  await db.$disconnect();
}
