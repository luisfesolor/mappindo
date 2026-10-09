import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProductionEnvironment, verifyCurrentCloudflareRanges, validCloudflareRanges } from "../tools/production-env.mjs";
import { infrastructureFixture } from "./fixtures/production-env.mjs";

const errors = (fixture) => validateProductionEnvironment(fixture.production, fixture.staging, fixture.edge);

test("isolated synthetic production, staging and edge settings pass", () => {
  assert.deepEqual(errors(infrastructureFixture()), []);
});
for (const [name, alter, field] of [
  ["build indexing stays enabled in production", f => f.production.MAPPINDO_NOINDEX = "1", "production.MAPPINDO_NOINDEX"],
  ["staging indexing stays disabled", f => f.staging.MAPPINDO_NOINDEX = "0", "staging.MAPPINDO_NOINDEX"],
  ["staging secret reuse", f => f.production.BETTER_AUTH_SECRET = f.staging.BETTER_AUTH_SECRET, "production.BETTER_AUTH_SECRET"],
  ["remote database address", f => f.production.DATABASE_URL = f.production.DATABASE_URL.replace("@db:", "@remote.mappindo.com:"), "production.DATABASE_URL"],
  ["incorrect database password", f => f.production.MAPPINDO_APP_DB_PASSWORD = "different".repeat(8), "production.DATABASE_URL"],
  ["owner credentials in application", f => f.production.DATABASE_URL = f.production.DATABASE_MIGRATION_URL, "production.DATABASE_URL"],
  ["application credentials in migrations", f => f.production.DATABASE_MIGRATION_URL = f.production.DATABASE_URL, "production.DATABASE_MIGRATION_URL"],
  ["origin staging", f => f.production.APP_ORIGIN = f.staging.APP_ORIGIN, "production.APP_ORIGIN"],
  ["zero commission", f => f.production.BOOKING_COMMISSION_BPS = "100", "production.BOOKING_COMMISSION_BPS"],
  ["public/private R2 share keys", f => f.production.S3_PRIVATE_ACCESS_KEY_ID = f.production.S3_PUBLIC_ACCESS_KEY_ID, "production.S3_PRIVATE_ACCESS_KEY_ID"],
  ["private R2 shares bucket", f => f.production.S3_PRIVATE_BUCKET = f.production.S3_PUBLIC_BUCKET, "production.S3_PRIVATE_BUCKET"],
  ["legacy R2 credentials in production", f => f.production.S3_ACCESS_KEY_ID = "legacy", "production.S3_ACCESS_KEY_ID"],
  ["staging media bucket reuse", f => f.production.S3_PUBLIC_BUCKET = f.staging.S3_PUBLIC_BUCKET, "production.S3_PUBLIC_BUCKET"],
  ["SMTP insecure combination", f => f.production.SMTP_SECURE = "true", "production.SMTP_PORT"],
  ["Mailtrap sandbox host", f => f.production.SMTP_HOST = "sandbox.smtp.mailtrap.io", "production.SMTP_HOST"],
  ["Mailtrap legacy test host", f => f.production.SMTP_HOST = "smtp.mailtrap.io", "production.SMTP_HOST"],
  ["mutable image tag", f => f.production.MAPPINDO_APP_IMAGE = "mappindo:latest", "production.MAPPINDO_APP_IMAGE"],
  ["wrong edge secret", f => f.edge.MAPPINDO_PRODUCTION_PROXY_SECRET = f.staging.MAPPINDO_PROXY_SECRET, "edge.MAPPINDO_PRODUCTION_PROXY_SECRET"],
  ["public bucket placeholder", f => f.production.S3_PUBLIC_BUCKET = "REPLACE_WITH_BUCKET", "production.S3_PUBLIC_BUCKET"],
  ["demo flags even when false", f => f.production.MAPPINDO_SEED_DEMO = "false", "production.MAPPINDO_SEED_DEMO"],
  ["backup keys must not enter app", f => f.production.AGE_SECRET_KEY = "not-for-app", "production.AGE_SECRET_KEY"],
  ["local image origin", f => f.production.S3_PUBLIC_ORIGIN = "https://127.0.0.1", "production.S3_PUBLIC_ORIGIN"],
  ["CIDR trusts everyone", f => f.edge.CLOUDFLARE_TRUSTED_PROXIES = "0.0.0.0/0 ::/0", "edge.CLOUDFLARE_TRUSTED_PROXIES"],
]) {
  test(`rejects ${name} without exposing values`, () => {
    const fixture = infrastructureFixture(); alter(fixture);
    const result = errors(fixture);
    assert(result.some(message => message.startsWith(`${field}:`)));
    assert(!result.join("\n").includes("synthetic-"));
    assert(!result.join("\n").includes("postgresql://"));
  });
}
test("Cloudflare gate compares exact current official lists, including IPv6", async () => {
  const fetcher = async url => new Response(url.endsWith("v4") ? "192.0.2.0/24\n198.51.100.0/24\n" : "2001:db8::/32\n");
  assert(await verifyCurrentCloudflareRanges("2001:db8::/32 192.0.2.0/24 198.51.100.0/24", fetcher));
  assert(!await verifyCurrentCloudflareRanges("192.0.2.0/24 2001:db8::/32", fetcher));
  assert(!validCloudflareRanges("192.0.2.0/24"));
});
test("official range service failure never passes silently", async () => {
  await assert.rejects(verifyCurrentCloudflareRanges("", async () => new Response("", { status: 503 })));
});
