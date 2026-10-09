import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Client } from "pg";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { prepareProduction } from "../tools/prepare-production.mjs";
import { bootstrapProductionAdmin } from "../tools/bootstrap-production-admin.mjs";
import { collectSnapshot } from "../tools/production-readiness.mjs";

vi.mock("server-only", () => ({}));
const context = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => context.headers }));
const mail = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/mail", () => mail);
import { GET, POST } from "@/app/api/auth/[...all]/route";
import { admin as adminActor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")("new production database preparation and genuine bootstrap auth flow", () => {
  const database = `mappindo_e1b_test_${randomBytes(6).toString("hex")}`;
  let owner: Client;
  let client: Client;
  let created = false;
  const email = "bootstrap-operator@example.test";
  const proxy = "bootstrap-synthetic-proxy-secret-00000000000";
  const password = `Synthetic-${crypto.randomUUID()}-Only!`;
  let ip = 140;
  const request = (operation: string, body: unknown) => new Request(`http://localhost:3000/api/auth/${operation}`, {
    method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-real-ip": `192.0.2.${ip++}`, "x-mappindo-proxy-secret": proxy }, body: JSON.stringify(body),
  });

  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe("test");
    const source = new URL(process.env.DATABASE_URL!);
    expect(["localhost", "127.0.0.1"]).toContain(source.hostname);
    expect(source.pathname).toMatch(/^\/mappindo_e1b_test_[a-f0-9]{12}$/);
    // The complete suite has populated fixtures: create a separate fresh child
    // DB instead of clearing tables or touching that suite's data.
    const adminUrl = new URL(source); adminUrl.pathname = "/postgres";
    owner = new Client({ connectionString: adminUrl.toString() });
    await owner.connect();
    await owner.query(`CREATE DATABASE "${database}"`);
    created = true;
    source.pathname = `/${database}`;
    const migrated = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: source.toString() }, encoding: "utf8", windowsHide: true, timeout: 60000,
    });
    expect(migrated.status, "Fresh child database migration").toBe(0);
    vi.stubEnv("DATABASE_URL", source.toString());
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    vi.stubEnv("MAPPINDO_PROXY_SECRET", proxy);
    client = new Client({ connectionString: source.toString() });
    await client.connect();
  }, 60000);
  afterAll(async () => {
    await db().$disconnect();
    await client?.end();
    if (created) {
      expect(database).toMatch(/^mappindo_e1b_test_[a-f0-9]{12}$/);
      await owner.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    }
    await owner?.end();
    vi.unstubAllEnvs();
  });

  it("dry runs without writes, then seeds closed gates, only Bogotá and legal drafts idempotently", async () => {
    const initial = await collectSnapshot(client);
    expect((await prepareProduction(client)).applied).toBe(false);
    expect(await collectSnapshot(client)).toEqual(initial);
    await prepareProduction(client, { apply: true });
    const first = await collectSnapshot(client);
    expect(first.activeCities).toEqual(["bogota"]);
    expect(first.legal).toHaveLength(0);
    expect(first.settings).toMatchObject({ registrationsEnabled: false, providerPublishingEnabled: false, bookingsEnabled: false, onlinePaymentsEnabled: false });
    expect((await client.query('SELECT count(*)::int AS count FROM "LegalDocumentVersion" WHERE status=\'DRAFT\'')).rows[0].count).toBe(4);
    await prepareProduction(client, { apply: true });
    expect(await collectSnapshot(client)).toEqual(first);
  });

  it("invites once without faking email verification; consumes real verification/recovery and authorizes only then", async () => {
    const options = { email, name: "Synthetic Operator" };
    expect((await bootstrapProductionAdmin(client, options)).applied).toBe(false);
    expect((await client.query('SELECT count(*)::int AS count FROM "User"')).rows[0].count).toBe(0);
    const result = await bootstrapProductionAdmin(client, { ...options, apply: true });
    expect(result.emailVerified).toBe(false);
    expect(JSON.stringify(result)).not.toContain(email);
    const user = await db().user.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerified).toBe(false);
    expect(await db().legalAcceptance.count()).toBe(0);
    expect(await db().session.count()).toBe(0);
    expect(await db().adminAction.count({ where: { action: "PRODUCTION_ADMIN_BOOTSTRAP", actorId: user.id } })).toBe(1);
    await expect(bootstrapProductionAdmin(client, { ...options, apply: true })).rejects.toThrow("already contains");
    await expect(prepareProduction(client, { apply: true })).rejects.toThrow("already contains");

    // Registration remains closed and no legal version is published.
    expect((await POST(request("sign-up/email", { email: "another@example.test" }))).status).toBe(503);
    expect((await POST(request("send-verification-email", { email, callbackURL: "/email-verified?returnTo=%2Fprofile" }))).status).toBe(200);
    const verification = mail.sendMail.mock.calls.findLast(call => call[0] === email && call[1].type === "verification")![1];
    expect(verification.action.url).toContain("/api/auth/verify-email?token=");
    const verified = await GET(new Request(verification.action.url));
    expect([200, 302]).toContain(verified.status);
    expect(verified.headers.get("set-cookie")).toBeNull();
    expect((await db().user.findUniqueOrThrow({ where: { id: user.id } })).emailVerified).toBe(true);

    expect((await POST(request("request-password-reset", { email, redirectTo: "/reset-password" }))).status).toBe(200);
    const resetMail = mail.sendMail.mock.calls.findLast(call => call[0] === email && call[1].type === "password-reset")![1];
    const resetLink = await GET(new Request(resetMail.action.url));
    const token = new URL(resetLink.headers.get("location")!, "http://localhost:3000").searchParams.get("token");
    expect(token).toBeTruthy();
    expect((await POST(request("reset-password", { token, newPassword: password }))).status).toBe(200);
    expect((await POST(request("reset-password", { token, newPassword: password }))).status).toBeGreaterThanOrEqual(400);
    const login = await POST(request("sign-in/email", { email, password }));
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")?.match(/better-auth\.session_token=[^;]+/)?.[0];
    expect(cookie).toBeTruthy();
    context.headers = new Headers({ cookie: cookie! });
    expect((await adminActor()).id).toBe(user.id);
    // A valid session never overrides the current verified-email requirement.
    await db().user.update({ where: { id: user.id }, data: { emailVerified: false } });
    await expect(adminActor()).rejects.toThrow("Verifica tu correo");
    await db().user.update({ where: { id: user.id }, data: { emailVerified: true } });
    expect((await collectSnapshot(client)).settings?.registrationsEnabled).toBe(false);
    expect(await db().legalDocumentVersion.count({ where: { status: "PUBLISHED" } })).toBe(0);
  }, 30000);
});
