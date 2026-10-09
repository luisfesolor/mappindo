import { describe, expect, it } from "vitest";
import { applyRequested, productionDatabaseUrl } from "../tools/production-database.mjs";
import { assessSnapshot, configurationChecks } from "../tools/production-readiness.mjs";

const environment = {
  APP_ORIGIN: "https://mappindo.com", BETTER_AUTH_URL: "https://mappindo.com", NODE_ENV: "production", MAPPINDO_NOINDEX: "0",
  BETTER_AUTH_SECRET: "synthetic-auth-secret-only-for-tests-000", MAPPINDO_PROXY_SECRET: "synthetic-proxy-secret-only-for-tests-111",
  S3_ENDPOINT: `https://${"a".repeat(32)}.r2.cloudflarestorage.com`, S3_REGION: "auto", S3_PUBLIC_ORIGIN: "https://images.mappindo.com",
  S3_PUBLIC_BUCKET: "public-prod", S3_PRIVATE_BUCKET: "private-prod", S3_PUBLIC_ACCESS_KEY_ID: "public-key", S3_PRIVATE_ACCESS_KEY_ID: "private-key",
  S3_PUBLIC_SECRET_ACCESS_KEY: "public-secret-synthetic", S3_PRIVATE_SECRET_ACCESS_KEY: "private-secret-synthetic",
};
const legal = ["USER_TERMS", "PRIVACY_POLICY", "PROVIDER_TERMS", "RISK_ACKNOWLEDGEMENT"].map(documentKey => ({ documentKey, publicVersion: "1.0", revisionLabel: "Final", effectiveAt: "2026-01-01", publishedById: "operator", body: "Synthetic fixture content supplied by the test." }));
const snapshot = {
  settings: { onlinePaymentsEnabled: false, registrationsEnabled: false, providerPublishingEnabled: false, bookingsEnabled: false, localHostOnboardingEnabled: false, professionalGuideOnboardingEnabled: false },
  activeCities: ["bogota"], activeCategories: ["culture", "food", "nightlife", "nature", "art", "coffee"], verifiedAdmins: 1, legal, publicPlans: 0, demoRecords: 0,
};

describe("production preparation boundaries", () => {
  it("requires explicit apply and exact database confirmation", () => {
    expect(applyRequested([])).toBe(false);
    expect(() => applyRequested(["--apply"])).toThrow("confirm-database");
    expect(() => applyRequested(["--apply", "--confirm-database=mappindo_staging"])).toThrow("Unexpected");
    expect(applyRequested(["--apply", "--confirm-database=mappindo_production"])).toBe(true);
  });
  it.each([
    "postgresql://test:test@db/mappindo_staging", "postgresql://test:test@remote.example/mappindo_production",
    "postgresql://test:test@db/mappindo_production?options=-csearch_path=other", "https://db/mappindo_production",
  ])("refuses ambiguous or non-production database targets without revealing credentials", url => {
    expect(() => productionDatabaseUrl({ DATABASE_URL: url })).toThrow("Only the explicit");
  });
  it("allows only the named production database through Compose or explicit local access", () => {
    expect(productionDatabaseUrl({ DATABASE_URL: "postgresql://test:test@db:5432/mappindo_production" })).toContain("/mappindo_production");
  });
  it("never treats passing automated checks as external security/legal approval", () => {
    const result = assessSnapshot(snapshot, environment, "prepared");
    expect(result.readOnly).toBe(true);
    expect(result.automatedChecksPassed).toBe(true);
    expect(result.externalValidationRequired.join(" ")).toMatch(/MFA.*native app MFA is not implemented/);
  });
  it("requires deliberate operation gates and real inventory at launch", () => {
    const result = assessSnapshot(snapshot, environment, "launch");
    expect(result.automatedChecksPassed).toBe(false);
    expect(result.checks.filter(check => !check.pass).map(check => check.code)).toEqual(["operation-gates", "onboarding-gates", "real-public-inventory"]);
  });
  it("blocks shared R2 credentials, buckets and legacy fallback in production", () => {
    const checks = configurationChecks({ ...environment, S3_PRIVATE_ACCESS_KEY_ID: "public-key", S3_PRIVATE_BUCKET: "public-prod", S3_ACCESS_KEY_ID: "legacy" });
    expect(checks.filter(check => !check.pass).map(check => check.code)).toEqual(["separate-storage-credentials", "separate-storage-buckets"]);
    expect(JSON.stringify(checks)).not.toContain("public-secret-synthetic");
  });
  it.each([
    { ...legal[0], body: "Texto [VERSIÓN PENDIENTE]" },
    { ...legal[0], publicVersion: "STAGING-TEST-2026" },
    { ...legal[0], publishedById: null },
  ])("blocks placeholders/test labels or unaccountable legal publication", document => {
    const result = assessSnapshot({ ...snapshot, legal: [document, ...legal.slice(1)] }, environment, "prepared");
    expect(result.checks.find(check => check.code === "legal-no-placeholders")?.pass).toBe(false);
  });
  it("blocks incomplete legal inventory, demo data, missing admin, unsafe origin and extra pilot cities", () => {
    const result = assessSnapshot({ ...snapshot, legal: legal.slice(0, 2), demoRecords: 1, verifiedAdmins: 0, activeCities: ["bogota", "medellin"] }, { ...environment, APP_ORIGIN: "https://staging.mappindo.com" }, "prepared");
    expect(result.checks.filter(check => !check.pass).map(check => check.code)).toEqual(["production-origin", "bogota-pilot", "verified-active-admin", "no-demo-records", "legal-four-current"]);
  });
});
