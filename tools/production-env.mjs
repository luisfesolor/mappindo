import { readFile } from "node:fs/promises";
import { isIP } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const placeholder = /REPLACE|CHANGE_ME|YOUR_|EXAMPLE|URL_ENCODED_PASSWORD/i;
const secretKeys = [
  "POSTGRES_PASSWORD", "MAPPINDO_APP_DB_PASSWORD", "BETTER_AUTH_SECRET", "MAPPINDO_PROXY_SECRET",
  "SMTP_PASSWORD", "S3_PUBLIC_ACCESS_KEY_ID", "S3_PUBLIC_SECRET_ACCESS_KEY",
  "S3_PRIVATE_ACCESS_KEY_ID", "S3_PRIVATE_SECRET_ACCESS_KEY",
  "MAPTILER_GEOCODING_KEY", "OPENROUTESERVICE_API_KEY",
];

function publicHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash &&
      !isIP(url.hostname.replace(/^\[|\]$/g, "")) &&
      !/(^|\.)(localhost|local|test|invalid)$|(^|\.)staging\./i.test(url.hostname);
  } catch { return false; }
}

export function validCloudflareRanges(value) {
  const ranges = (value || "").trim().split(/\s+/);
  return ranges.length >= 2 && ranges.every((range) => {
    const [address, prefix, extra] = range.split("/");
    const version = isIP(address);
    return !extra && version && /^\d+$/.test(prefix || "") && Number(prefix) > 0 &&
      Number(prefix) <= (version === 4 ? 32 : 128);
  }) && ranges.some((range) => range.includes(":")) && ranges.some((range) => !range.includes(":"));
}

// Only field names and fixed explanations leave this module; never return values.
export function validateProductionEnvironment(production, staging, edge) {
  const errors = [];
  const fail = (scope, key, message) => errors.push(`${scope}.${key}: ${message}`);
  const required = (scope, env, key) => {
    if (!env[key]?.trim() || placeholder.test(env[key])) fail(scope, key, "missing or placeholder");
  };
  for (const key of [...secretKeys, "DATABASE_URL", "DATABASE_MIGRATION_URL", "SMTP_HOST", "SMTP_USER", "EMAIL_FROM",
    "S3_ENDPOINT", "S3_REGION", "S3_PUBLIC_BUCKET", "S3_PRIVATE_BUCKET", "S3_PUBLIC_ORIGIN",
    "NEXT_PUBLIC_MAP_STYLE_URL", "MAPPINDO_APP_IMAGE", "MAPPINDO_MIGRATE_IMAGE", "APP_ENV_FILE"]) {
    required("production", production, key);
  }
  for (const [key, expected] of Object.entries({ NODE_ENV: "production", APP_DOMAIN: "mappindo.com",
    APP_ORIGIN: "https://mappindo.com", BETTER_AUTH_URL: "https://mappindo.com",
    MAPPINDO_NOINDEX: "0", BOOKING_COMMISSION_BPS: "0" })) {
    if (production[key] !== expected) fail("production", key, "incorrect production setting");
  }
  for (const [key, expected] of Object.entries({ APP_ORIGIN: "https://staging.mappindo.com",
    BETTER_AUTH_URL: "https://staging.mappindo.com", MAPPINDO_NOINDEX: "1" })) {
    if (staging[key] !== expected) fail("staging", key, "incorrect staging setting");
  }
  if (production.APP_ENV_FILE !== "/srv/mappindo-production/.env") {
    fail("production", "APP_ENV_FILE", "must reference the separate production env file");
  }
  for (const key of ["POSTGRES_PASSWORD", "MAPPINDO_APP_DB_PASSWORD", "BETTER_AUTH_SECRET", "MAPPINDO_PROXY_SECRET"]) {
    if ((production[key]?.length || 0) < 32) fail("production", key, "must contain at least 32 random characters");
  }
  const stagingSecrets = Object.entries(staging).filter(([key]) =>
    /SECRET|PASSWORD|ACCESS_KEY|API_KEY|GEOCODING_KEY/.test(key)).map(([, value]) => value).filter(Boolean);
  const productionSecrets = new Map();
  for (const key of secretKeys) {
    const value = production[key];
    if (value && stagingSecrets.includes(value)) fail("production", key, "reused staging credential");
    if (value && productionSecrets.has(value)) fail("production", key, "credential reused by another production service");
    if (value) productionSecrets.set(value, key);
  }
  for (const [key, username, passwordKey] of [["DATABASE_URL", "mappindo_app", "MAPPINDO_APP_DB_PASSWORD"], ["DATABASE_MIGRATION_URL", "mappindo_owner", "POSTGRES_PASSWORD"]]) try {
    const url = new URL(production[key]);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || url.hostname !== "db" ||
      (url.port && url.port !== "5432") || decodeURIComponent(url.username) !== username ||
      url.pathname !== "/mappindo_production" || url.hash || url.search ||
      decodeURIComponent(url.password) !== production[passwordKey]) {
      fail("production", key, "must target the isolated production db with its intended role and password");
    }
  } catch { fail("production", key, "invalid database URL"); }
  for (const key of ["S3_ENDPOINT", "S3_PUBLIC_ORIGIN", "NEXT_PUBLIC_MAP_STYLE_URL"]) {
    if (!publicHttps(production[key])) fail("production", key, "requires a public production HTTPS URL");
  }
  if (!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test((() => {
    try { const url = new URL(production.S3_ENDPOINT); return url.pathname === "/" && !url.search ? url.hostname : ""; } catch { return ""; }
  })())) fail("production", "S3_ENDPOINT", "requires the intended Cloudflare R2 endpoint");
  try {
    const origin = new URL(production.S3_PUBLIC_ORIGIN);
    if (origin.pathname !== "/" || origin.search || /\.(r2\.dev|r2\.cloudflarestorage\.com)$/.test(origin.hostname)) {
      fail("production", "S3_PUBLIC_ORIGIN", "requires a custom media origin without path or query");
    }
  } catch { /* Already reported by publicHttps. */ }
  if (production.S3_REGION !== "auto") fail("production", "S3_REGION", "R2 region must be auto");
  if (production.S3_PUBLIC_BUCKET === production.S3_PRIVATE_BUCKET) fail("production", "S3_PRIVATE_BUCKET", "buckets must differ");
  for (const key of ["S3_PUBLIC_BUCKET", "S3_PRIVATE_BUCKET", "S3_PUBLIC_ORIGIN"]) {
    if (production[key] && [staging.S3_PUBLIC_BUCKET, staging.S3_PRIVATE_BUCKET, staging.S3_PUBLIC_ORIGIN].includes(production[key])) {
      fail("production", key, "must be separate from staging media");
    }
  }
  if (production.SMTP_HOST !== "live.smtp.mailtrap.io") fail("production", "SMTP_HOST", "requires the production Mailtrap transactional SMTP host");
  if (!((production.SMTP_PORT === "587" && production.SMTP_SECURE === "false") ||
    (production.SMTP_PORT === "465" && production.SMTP_SECURE === "true"))) fail("production", "SMTP_PORT", "requires TLS on 587 or 465 with matching SMTP_SECURE");
  if (production.EMAIL_FROM !== "Mappindo <no-reply@mappindo.com>") fail("production", "EMAIL_FROM", "requires the approved transactional sender");
  for (const key of Object.keys(production)) {
    if (production[key] && (/^MAPPINDO_(SEED|DEV)_/.test(key) || /^BACKUP_|^AGE_/.test(key) ||
      ["S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "MAPPINDO_BOOTSTRAP_ADMIN_EMAIL", "MAPPINDO_BOOTSTRAP_ADMIN_NAME", "NODE_TLS_REJECT_UNAUTHORIZED", "BETTER_AUTH_TRUSTED_ORIGINS", "AUTH_TRUST_HOST"].includes(key))) fail("production", key, "not allowed in the production app environment");
  }
  for (const key of ["MAPPINDO_APP_IMAGE", "MAPPINDO_MIGRATE_IMAGE"]) {
    if (!/(@sha256:[a-f0-9]{64}|:(sha-)?[a-f0-9]{40})$/.test(production[key] || "")) fail("production", key, "requires a reviewed full Git SHA tag or image digest");
  }
  for (const key of ["CADDY_DATA_VOLUME", "CADDY_CONFIG_VOLUME", "EDGE_CERT_DIR", "EDGE_LOG_DIR",
    "MAPPINDO_PRODUCTION_PROXY_SECRET", "MAPPINDO_STAGING_PROXY_SECRET", "CLOUDFLARE_TRUSTED_PROXIES"]) required("edge", edge, key);
  if (edge.MAPPINDO_PRODUCTION_PROXY_SECRET !== production.MAPPINDO_PROXY_SECRET) fail("edge", "MAPPINDO_PRODUCTION_PROXY_SECRET", "must match production only");
  if (!staging.MAPPINDO_PROXY_SECRET || staging.MAPPINDO_PROXY_SECRET.length < 32 ||
    edge.MAPPINDO_STAGING_PROXY_SECRET !== staging.MAPPINDO_PROXY_SECRET) fail("edge", "MAPPINDO_STAGING_PROXY_SECRET", "must match the existing strong staging proxy secret");
  if (edge.CADDY_DATA_VOLUME === edge.CADDY_CONFIG_VOLUME) fail("edge", "CADDY_CONFIG_VOLUME", "persistent stores must differ");
  for (const key of ["EDGE_CERT_DIR", "EDGE_LOG_DIR"]) {
    if (!/^\/srv\/infra\/caddy\/[a-z0-9/_-]+$/i.test(edge[key] || "") || edge[key].includes("..")) fail("edge", key, "requires a dedicated absolute edge directory");
  }
  if (edge.EDGE_CERT_DIR === edge.EDGE_LOG_DIR) fail("edge", "EDGE_LOG_DIR", "logs and certificates must use separate directories");
  if (!validCloudflareRanges(edge.CLOUDFLARE_TRUSTED_PROXIES)) fail("edge", "CLOUDFLARE_TRUSTED_PROXIES", "requires valid explicit IPv4 and IPv6 CIDRs");
  return errors;
}

export async function verifyCurrentCloudflareRanges(configured, fetcher = fetch) {
  const responses = await Promise.all(["https://www.cloudflare.com/ips-v4", "https://www.cloudflare.com/ips-v6"].map(async (url) => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Official Cloudflare IP list unavailable");
    return response.text();
  }));
  const normalize = (value) => [...new Set(value.trim().split(/\s+/))].sort().join(" ");
  const official = responses.join(" ");
  return validCloudflareRanges(official) && normalize(configured) === normalize(official);
}

async function main() {
  const args = process.argv.slice(2);
  const offline = args.includes("--offline");
  const paths = args.filter((arg) => arg !== "--offline");
  if (paths.length !== 3) throw new Error("Usage: node tools/production-env.mjs <production-env> <staging-env> <edge-env> [--offline]");
  const [production, staging, edge] = await Promise.all(paths.map(async (path) => parseEnv(await readFile(path, "utf8"))));
  const errors = validateProductionEnvironment(production, staging, edge);
  if (!offline && !await verifyCurrentCloudflareRanges(edge.CLOUDFLARE_TRUSTED_PROXIES || "")) errors.push("edge.CLOUDFLARE_TRUSTED_PROXIES: differs from the current official lists");
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else console.log(`PASS: production/staging/edge separation; Cloudflare ranges ${offline ? "syntax only (offline)" : "match official lists"}. No remote resources were changed.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.error("Environment validation could not finish. Check the three file paths and official Cloudflare connectivity; no environment values were logged."); process.exitCode = 1; });
}
