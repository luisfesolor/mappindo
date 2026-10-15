import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ensurePublishedLegal } from "./helpers/legal-db";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  admin: vi.fn(),
  providerActor: vi.fn(),
  db: vi.fn(),
  limitActor: vi.fn(),
  notifyBooking: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({
  actor: mocks.actor,
  admin: mocks.admin,
  providerActor: mocks.providerActor,
}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: mocks.limitActor }));
vi.mock("@/modules/bookings/email", () => ({ notifyBooking: mocks.notifyBooking }));

import { POST as saveProvider } from "@/app/api/provider/route";
import { POST as reviewVerification } from "@/app/api/admin/verifications/[id]/route";
import { changeUserState } from "@/modules/admin/user-state";
import { moderate } from "@/modules/admin/moderation";
import { changeStatus, saveTour } from "@/modules/tours/service";
import { reserve as reserveBooking } from "@/modules/bookings/service";

const profile = {
  displayName: "Guía de seguridad sintética",
  city: "Bogotá",
  bio: "Perfil de prueba aislado",
  type: "PROFESSIONAL_GUIDE" as const,
  languages: ["es"],
};
const plan = {
  name: "Recorrido sintético de seguridad",
  city: "Bogotá",
  area: "Centro",
  categoryId: "culture" as const,
  description: "Plan de prueba aislado",
  durationMinutes: 90,
  priceCop: 60000,
  minGuests: 1,
  maxGuests: 6,
  languages: ["es" as const],
  includes: "Acompañamiento",
  excludes: "Transporte",
  recommendations: "",
  cancellationPolicy: "Cancelación de prueba",
  stops: [{
    name: "Plaza central",
    description: "Punto de encuentro",
    durationMinutes: 15,
    address: "Plaza de prueba",
    latitude: 4.6,
    longitude: -74.1,
  }],
};
const providerRequest = () =>
  new Request("http://localhost:3000/api/provider", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
    },
    body: JSON.stringify(profile),
  });

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "A-01/A-02/A-03 on isolated PostgreSQL",
  () => {
    let client: PrismaClient;
    let adminId: string;
    let ownerId: string;
    let travelerId: string;
    let otherTravelerId: string;
    let providerId: string;
    let tourId: string;
    let departureId: string;
    let riskVersionId: string;
    const reserve = (input: { departureId: string; guests: number }) => reserveBooking({ ...input, riskDocumentVersionId: riskVersionId, acceptRiskAcknowledgement: true });

    beforeAll(async () => {
      expect(process.env.NODE_ENV).toBe("test");
      expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(
        /^\/mappindo_e1b_test_[a-f0-9]{12}$/,
      );
      client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 }),
      });
      mocks.db.mockImplementation(() => client);
      await client.tourCategory.upsert({
        where: { id: "culture" },
        update: {},
        create: { id: "culture", name: "Cultura" },
      });
    });

    beforeEach(async () => {
      vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
      mocks.db.mockImplementation(() => client);
      mocks.actor.mockReset();
      mocks.admin.mockReset();
      mocks.providerActor.mockReset();
      mocks.notifyBooking.mockReset().mockResolvedValue(undefined);
      const nonce = crypto.randomUUID();
      const users = await Promise.all(
        ["admin", "owner", "traveler", "other"].map((name) =>
          client.user.create({
            data: {
              id: `security-${name}-${nonce}`,
              email: `security-${name}-${nonce}@example.test`,
              name,
              emailVerified: true,
              roles: { create: { role: name === "admin" ? "ADMIN" : "USER" } },
            },
          }),
        ),
      );
      [adminId, ownerId, travelerId, otherTravelerId] = users.map((user) => user.id);
      const providerTerms = await ensurePublishedLegal(client, "PROVIDER_TERMS");
      riskVersionId = (await ensurePublishedLegal(client, "RISK_ACKNOWLEDGEMENT")).id;
      await client.legalAcceptance.create({ data: { userId: ownerId, legalDocumentVersionId: providerTerms.id, context: "PROVIDER_PUBLISH" } });
      mocks.admin.mockResolvedValue({ id: adminId });
      providerId = "";
      tourId = "";
      departureId = "";
      // An old session snapshot is deliberately retained for the owner.
      mocks.actor.mockResolvedValue({
        id: ownerId,
        provider: { id: "stale-provider", type: profile.type },
        roles: [{ role: "PROVIDER" }],
      });
    });

    afterAll(async () => {
      if (client) await client.$disconnect();
      vi.unstubAllEnvs();
    });

    async function publishedPlan() {
      await client.userRole.create({ data: { userId: ownerId, role: "PROVIDER" } });
      const provider = await client.providerProfile.create({
        data: {
          ...profile,
          userId: ownerId,
          verifications: {
            create: [
              { kind: "IDENTITY", status: "APPROVED" },
              {
                kind: "PROFESSIONAL",
                status: "APPROVED",
                documents: {
                  create: {
                    objectKey: `verification/security-${crypto.randomUUID()}.pdf`,
                    mimeType: "application/pdf",
                    sizeBytes: 100,
                    description: "Documento sintético",
                  },
                },
              },
            ],
          },
        },
      });
      providerId = provider.id;
      mocks.providerActor.mockResolvedValue({ id: ownerId, provider: { id: providerId } });
      const tour = await client.tour.create({
        data: {
          ...plan,
          providerId,
          slug: `security-${crypto.randomUUID()}`,
          citySlug: "bogota",
          coverPhotoUrl: "https://example.test/synthetic-cover.webp",
          status: "PUBLISHED",
          stops: { create: plan.stops.map((stop, position) => ({ ...stop, position })) },
        },
      });
      tourId = tour.id;
      const departure = await client.tourDeparture.create({
        data: {
          tourId,
          startsAt: new Date(Date.now() + 7 * 86400000),
          capacity: 6,
        },
      });
      departureId = departure.id;
    }

    function barrier() {
      let release!: () => void;
      const promise = new Promise<void>((resolve) => { release = resolve; });
      return { promise, release };
    }

    // Hold one real PostgreSQL row lock until the competing operation has
    // issued its own lock/update. The tests therefore exercise both orders.
    function controlledOrder(
      holdAfter: "user-lock" | "tour-lock" | "tour-update",
      secondAt: "user-lock" | "tour-lock" | "tour-update",
    ) {
      const held = barrier();
      const secondIssued = barrier();
      const proceed = barrier();
      let first = true;
      let second = true;
      async function stage<T>(kind: typeof holdAfter, execute: () => Promise<T>) {
        if (first && kind === holdAfter) {
          first = false;
          const result = await execute();
          held.release();
          await proceed.promise;
          return result;
        }
        if (!first && second && kind === secondAt) {
          second = false;
          const pending = execute();
          secondIssued.release();
          return pending;
        }
        return execute();
      }
      mocks.db.mockImplementation(() => ({
        $transaction: (
          work: (tx: Prisma.TransactionClient) => Promise<unknown>,
          options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
        ) =>
          client.$transaction(async (tx) => work(new Proxy(tx, {
            get(target, property) {
              if (property === "$queryRaw")
                return (...args: Parameters<typeof tx.$queryRaw>) => {
                  const sql = String(args[0]);
                  const kind = sql.includes('"User"') ? "user-lock" : "tour-lock";
                  return stage(kind, () => tx.$queryRaw(...args));
                };
              if (property === "tour")
                return new Proxy(tx.tour, {
                  get(tour, method) {
                    if (method === "updateMany")
                      return (input: Prisma.TourUpdateManyArgs) =>
                        stage("tour-update", () => tour.updateMany(input));
                    return Reflect.get(tour, method);
                  },
                });
              return Reflect.get(target, property);
            },
          })), options),
      }));
      return { held: held.promise, secondIssued: secondIssued.promise, proceed: proceed.release };
    }

    it.each(["edit-first", "revoke-first"] as const)(
      "A-01 serializes %s without restoring the role or leaving a partial edit",
      async (order) => {
        await publishedPlan();
        const gate = controlledOrder("user-lock", "user-lock");
        const editedName = "Perfil sintético editado";
        const edit = () => saveProvider(new Request("http://localhost:3000/api/provider", {
          method: "POST",
          headers: { origin: "http://localhost:3000", "content-type": "application/json" },
          body: JSON.stringify({ ...profile, displayName: editedName, city: "Medellín" }),
        }));
        const revoke = () => changeUserState(adminId, ownerId, {
          operation: "ROLE", role: "PROVIDER", enabled: false,
          expected: "true", reason: "Revocación ordenada",
        });
        const first = order === "edit-first" ? edit() : revoke();
        await gate.held;
        const second = order === "edit-first" ? revoke() : edit();
        await gate.secondIssued;
        gate.proceed();
        const [a, b] = await Promise.all([first, second]);
        const editResponse = order === "edit-first" ? a : b;
        expect(editResponse).toMatchObject({ status: order === "edit-first" ? 200 : 403 });
        if (order === "revoke-first")
          expect(await (editResponse as Response).json()).toMatchObject({
            error: expect.stringContaining("revisión administrativa"),
          });
        expect(await client.userRole.count({ where: { userId: ownerId, role: "PROVIDER" } })).toBe(0);
        expect((await client.providerProfile.findUniqueOrThrow({ where: { id: providerId } })).displayName)
          .toBe(profile.displayName);
        expect((await client.providerProfile.findUniqueOrThrow({ where: { id: providerId } })).city)
          .toBe(order === "edit-first" ? "Medellín" : profile.city);
        mocks.db.mockImplementation(() => client);
        expect((await edit()).status).toBe(403);
      },
      20_000,
    );

    it.each(["reserve-first", "revoke-first"] as const)(
      "A-03 serializes %s and preserves the exact booking outcome",
      async (order) => {
        await publishedPlan();
        mocks.actor.mockResolvedValue({ id: travelerId });
        const gate = controlledOrder(
          order === "reserve-first" ? "tour-lock" : "tour-update",
          order === "reserve-first" ? "tour-update" : "tour-lock",
        );
        const book = () => reserve({ departureId, guests: 1 });
        const revoke = () => changeUserState(adminId, ownerId, {
          operation: "VERIFICATION", kind: "IDENTITY", status: "REJECTED",
          expected: "APPROVED", reason: "Acreditación retirada",
        });
        const first = order === "reserve-first" ? book() : revoke();
        await gate.held;
        const second = order === "reserve-first" ? revoke() : book();
        await gate.secondIssued;
        gate.proceed();
        const outcomes = await Promise.allSettled([first, second]);
        const bookingOutcome = order === "reserve-first" ? outcomes[0] : outcomes[1];
        expect(bookingOutcome.status).toBe(order === "reserve-first" ? "fulfilled" : "rejected");
        if (bookingOutcome.status === "rejected")
          expect(bookingOutcome.reason).toMatchObject({
            status: 409, message: "Este plan no está disponible para reservar.",
          });
        expect(await client.booking.count({ where: { tourId } })).toBe(order === "reserve-first" ? 1 : 0);
        expect((await client.tourDeparture.findUniqueOrThrow({ where: { id: departureId } })).reservedSeats)
          .toBe(order === "reserve-first" ? 1 : 0);
        expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
      },
      20_000,
    );

    it("A-01 permits first enrollment, blocks stale-session retries after revocation, and honors admin restoration", async () => {
      expect((await saveProvider(providerRequest())).status).toBe(200);
      expect((await saveProvider(providerRequest())).status).toBe(200);
      expect(await client.userRole.count({ where: { userId: ownerId, role: "PROVIDER" } })).toBe(1);
      await changeUserState(adminId, ownerId, {
        operation: "ROLE", role: "PROVIDER", enabled: false,
        expected: "true", reason: "Revocación de prueba",
      });
      expect((await saveProvider(providerRequest())).status).toBe(403);
      expect((await saveProvider(providerRequest())).status).toBe(403);
      expect(await client.userRole.count({ where: { userId: ownerId, role: "PROVIDER" } })).toBe(0);
      await changeUserState(adminId, ownerId, {
        operation: "ROLE", role: "PROVIDER", enabled: true,
        expected: "false", reason: "Restitución de prueba",
      });
      expect((await saveProvider(providerRequest())).status).toBe(200);
      expect(await client.providerVerification.count({ where: { provider: { userId: ownerId } } })).toBe(2);
    });

    it("A-01 serializes a profile edit against an administrative role revocation", async () => {
      await publishedPlan();
      const outcomes = await Promise.allSettled([
        saveProvider(providerRequest()),
        changeUserState(adminId, ownerId, {
          operation: "ROLE", role: "PROVIDER", enabled: false,
          expected: "true", reason: "Revocación concurrente",
        }),
      ]);
      expect(outcomes[1].status).toBe("fulfilled");
      expect(await client.userRole.count({ where: { userId: ownerId, role: "PROVIDER" } })).toBe(0);
      expect((await saveProvider(providerRequest())).status).toBe(403);
    });

    it("A-01 rejects publication from a stale provider session after role revocation", async () => {
      await publishedPlan();
      await changeStatus(tourId, "PAUSED");
      await client.userRole.delete({
        where: { userId_role: { userId: ownerId, role: "PROVIDER" } },
      });
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ status: 403 });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
    });

    it("A-01 Admin restores only PROVIDER, leaving verification and publication unchanged", async () => {
      await publishedPlan();
      await changeUserState(adminId, ownerId, {
        operation: "ROLE", role: "PROVIDER", enabled: false,
        expected: "true", reason: "Revocación sintética",
      });
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "PROFESSIONAL", status: "REJECTED",
        expected: "APPROVED", reason: "Acreditación retirada",
      });
      await changeUserState(adminId, ownerId, {
        operation: "ROLE", role: "PROVIDER", enabled: true,
        expected: "false", reason: "Restitución sintética",
      });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
      expect((await client.providerVerification.findUniqueOrThrow({
        where: { providerId_kind: { providerId, kind: "PROFESSIONAL" } },
      })).status).toBe("REJECTED");
      expect((await changeStatus(tourId, "PUBLISHED")).status).toBe("PUBLISHED");
    });

    it("A-02 preserves voluntary resumption, blocks owner publication through edit, and lets Admin unblock without publishing", async () => {
      await publishedPlan();
      await changeStatus(tourId, "PAUSED");
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).moderationBlockedAt).toBeNull();
      await changeStatus(tourId, "PUBLISHED");
      await moderate(adminId, "plans", tourId, { action: "PAUSE", reason: "Moderación de prueba" });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).moderationBlockedAt).not.toBeNull();
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ status: 403 });
      await saveTour(plan, tourId);
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("DRAFT");
      await expect(saveTour({ ...plan, moderationBlockedAt: null }, tourId)).rejects.toThrow();
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ status: 403 });
      await moderate(adminId, "plans", tourId, { action: "REPUBLISH", reason: "Revisión completada" });
      expect(await client.tour.findUniqueOrThrow({ where: { id: tourId } })).toMatchObject({
        status: "DRAFT", moderationBlockedAt: null,
      });
      await changeStatus(tourId, "PUBLISHED");
      const actions = await client.adminAction.findMany({ where: { targetId: tourId } });
      expect(actions.map((action) => action.action)).toEqual(["PLAN_PAUSED", "PLAN_UNBLOCKED"]);
    });

    it("A-02 unblock preserves the separate provider approval requirement", async () => {
      await publishedPlan();
      await moderate(adminId, "plans", tourId, { action: "PAUSE", reason: "Contenido bajo revisión" });
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "IDENTITY", status: "REJECTED",
        expected: "APPROVED", reason: "Acreditación retirada",
      });
      await moderate(adminId, "plans", tourId, { action: "REPUBLISH", reason: "Bloqueo de contenido levantado" });
      expect(await client.tour.findUniqueOrThrow({ where: { id: tourId } })).toMatchObject({
        status: "PAUSED", moderationBlockedAt: null,
      });
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toThrow(/identidad/);
      // A stale editorial status still cannot bypass the current booking policy.
      await client.tour.update({ where: { id: tourId }, data: { status: "PUBLISHED" } });
      mocks.actor.mockResolvedValue({ id: travelerId });
      await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({ status: 409 });
      expect(await client.booking.count({ where: { tourId } })).toBe(0);
    });

    it("A-03 preserves prior bookings but rejects new ones after identity revocation", async () => {
      await publishedPlan();
      mocks.actor.mockResolvedValue({ id: travelerId });
      const existing = await reserve({ departureId, guests: 1 });
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "IDENTITY", status: "REJECTED",
        expected: "APPROVED", reason: "Credencial retirada",
      });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
      mocks.actor.mockResolvedValue({ id: otherTravelerId });
      await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({ status: 409 });
      expect(await client.booking.findUniqueOrThrow({ where: { id: existing.id } })).toMatchObject({
        status: "CONFIRMED", userId: travelerId,
      });
      expect((await client.tourDeparture.findUniqueOrThrow({ where: { id: departureId } })).reservedSeats).toBe(1);
    });

    it("A-03 permits a local host without professional approval and still enforces identity", async () => {
      await publishedPlan();
      await changeUserState(adminId, ownerId, {
        operation: "TYPE", type: "LOCAL_HOST", expected: "PROFESSIONAL_GUIDE",
        reason: "Tipo de prueba",
      });
      await client.providerVerification.update({
        where: { providerId_kind: { providerId, kind: "PROFESSIONAL" } },
        data: { status: "REJECTED" },
      });
      mocks.actor.mockResolvedValue({ id: travelerId });
      expect((await reserve({ departureId, guests: 1 })).status).toBe("CONFIRMED");
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "IDENTITY", status: "REJECTED",
        expected: "APPROVED", reason: "Identidad retirada",
      });
      mocks.actor.mockResolvedValue({ id: otherTravelerId });
      await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({ status: 409 });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
    });

    it("A-03 professional review retains published plans and booking eligibility", async () => {
      await publishedPlan();
      const verification = await client.providerVerification.update({
        where: { providerId_kind: { providerId, kind: "PROFESSIONAL" } },
        data: { status: "PENDING" },
      });
      const response = await reviewVerification(
        new Request(`http://localhost:3000/api/admin/verifications/${verification.id}`, {
          method: "POST",
          headers: { origin: "http://localhost:3000", "content-type": "application/json" },
          body: JSON.stringify({
            status: "REJECTED", note: "Revisión sintética", feedback: "Documento insuficiente",
          }),
        }),
        { params: Promise.resolve({ id: verification.id }) },
      );
      expect(response.status).toBe(200);
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PUBLISHED");
      mocks.actor.mockResolvedValue({ id: travelerId });
      expect((await reserve({ departureId, guests: 1 })).status).toBe("CONFIRMED");
    });

    it("A-03 serializes a new reservation against concurrent identity revocation", async () => {
      await publishedPlan();
      mocks.actor.mockResolvedValue({ id: travelerId });
      const outcomes = await Promise.allSettled([
        reserve({ departureId, guests: 1 }),
        changeUserState(adminId, ownerId, {
          operation: "VERIFICATION", kind: "IDENTITY", status: "REJECTED",
          expected: "APPROVED", reason: "Revocación concurrente",
        }),
      ]);
      expect(outcomes[1].status).toBe("fulfilled");
      const accepted = outcomes[0].status === "fulfilled" ? 1 : 0;
      expect(await client.booking.count({ where: { tourId } })).toBe(accepted);
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("PAUSED");
      mocks.actor.mockResolvedValue({ id: otherTravelerId });
      await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({ status: 409 });
    });

    it("A-03 rejects stale published status, while restored approval never clears moderation", async () => {
      await publishedPlan();
      await moderate(adminId, "plans", tourId, { action: "PAUSE", reason: "Contenido bajo revisión" });
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "PROFESSIONAL", status: "REJECTED",
        expected: "APPROVED", reason: "Credencial retirada",
      });
      await changeUserState(adminId, ownerId, {
        operation: "VERIFICATION", kind: "PROFESSIONAL", status: "APPROVED",
        expected: "REJECTED", reason: "Credencial restituida",
      });
      expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).moderationBlockedAt).not.toBeNull();
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ status: 403 });
      await client.tour.update({ where: { id: tourId }, data: { status: "PUBLISHED" } });
      mocks.actor.mockResolvedValue({ id: travelerId });
      await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({ status: 409 });
      expect(await client.booking.count({ where: { tourId } })).toBe(0);
    });
  },
);
