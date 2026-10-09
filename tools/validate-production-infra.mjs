// Local/CI only: synthetic environment, compose rendering and network-disabled Caddy validation.
// Never starts either application, database, live proxy, network or persistent volume.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { infrastructureFixture } from "../tests/fixtures/production-env.mjs";
import { validateProductionEnvironment } from "./production-env.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = await mkdtemp(join(tmpdir(), "mappindo-infra-validation-"));
const fixture = infrastructureFixture();
const processEnv = { ...process.env };
for (const key of new Set([...Object.keys(fixture.production), ...Object.keys(fixture.staging), ...Object.keys(fixture.edge), "COMPOSE_FILE", "COMPOSE_PROFILES", "COMPOSE_PROJECT_NAME", "COMPOSE_ENV_FILES"])) delete processEnv[key];
const run = (command, args, label) => {
  const result = spawnSync(command, args, { cwd: root, env: processEnv, encoding: "utf8", windowsHide: true, timeout: 90000, maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${label} failed: ${result.error?.message || result.stderr || result.stdout}`);
  return result.stdout;
};
const saveEnv = async (name, env) => {
  const path = join(scratch, `${name}.env`);
  await writeFile(path, Object.entries(env).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join("\n") + "\n", { mode: 0o600 });
  return path;
};
const config = (files, env, profile) => JSON.parse(run("docker", ["compose", "--env-file", env, ...(profile ? ["--profile", profile] : []), ...files.flatMap(file => ["-f", file]), "config", "--format", "json"], "Compose rendering"));
try {
  assert.deepEqual(validateProductionEnvironment(fixture.production, fixture.staging, fixture.edge), []);
  const endpoint = run("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], "Local Docker context check").trim();
  assert(/^(unix|npipe):/.test(endpoint), "Refusing a remote Docker endpoint");
  assert(!process.env.DOCKER_HOST || /^(unix|npipe):/.test(process.env.DOCKER_HOST), "Refusing a remote DOCKER_HOST");
  const prodAppEnv = await saveEnv("production-app", fixture.production);
  const prodEnv = await saveEnv("production-compose", { ...fixture.production, APP_ENV_FILE: prodAppEnv.replaceAll("\\", "/") });
  const stageAppEnv = await saveEnv("staging-app", fixture.staging);
  const stageEnv = await saveEnv("staging-compose", { ...fixture.staging, CLOUDFLARE_TRUSTED_PROXIES: fixture.edge.CLOUDFLARE_TRUSTED_PROXIES, APP_ENV_FILE: stageAppEnv.replaceAll("\\", "/") });
  const edgeEnv = await saveEnv("edge", fixture.edge);
  const prod = config(["infra/production/compose.yml"], prodEnv);
  assert.equal(prod.name, "mappindo-production");
  assert.equal(prod.networks.database.internal, true);
  assert.equal(prod.networks.edge.external, true);
  for (const service of Object.values(prod.services)) assert(!service.ports?.length, "Production services must not publish ports");
  assert.deepEqual(Object.keys(prod.services.db.networks), ["database"]);
  assert.equal(prod.services.db.environment.POSTGRES_USER, "mappindo_owner");
  assert.equal(new URL(prod.services.app.environment.DATABASE_URL).username, "mappindo_app");
  assert.equal(new URL(prod.services.migrate.environment.DATABASE_URL).username, "mappindo_owner");
  for (const key of ["POSTGRES_PASSWORD", "MAPPINDO_APP_DB_PASSWORD", "DATABASE_MIGRATION_URL", "APP_ENV_FILE"]) assert(!(key in prod.services.app.environment), `Application must not receive ${key}`);
  for (const name of ["app", "migrate"]) {
    assert.equal(prod.services[name].build.args.MAPPINDO_NOINDEX, "0");
    assert.equal(prod.services[name].environment.MAPPINDO_NOINDEX, "0");
    assert.equal(prod.services[name].environment.APP_ORIGIN, "https://mappindo.com");
  }
  const stage = config(["compose.yaml", "infra/edge/staging-overlay.yml"], stageEnv, "legacy-proxy");
  assert.deepEqual(Object.keys(stage.services.db.networks), ["default"]);
  assert.deepEqual(Object.keys(stage.services.app.networks).sort(), ["default", "staging_edge"]);
  assert.equal(stage.services.db.volumes[0].source, "db_data");
  assert.deepEqual(stage.services.caddy.profiles, ["legacy-proxy"]);
  for (const name of ["app", "migrate"]) {
    assert.equal(stage.services[name].build.args.MAPPINDO_NOINDEX, "1");
    assert.equal(stage.services[name].environment.MAPPINDO_NOINDEX, "1");
  }
  const edge = config(["infra/edge/compose.yml"], edgeEnv);
  assert.deepEqual(edge.services.caddy.ports.map(port => port.published).sort(), ["443", "80"]);
  assert.deepEqual(Object.keys(edge.services.caddy.networks).sort(), ["production", "staging"]);
  assert.equal(edge.volumes.data.external, true);
  assert.equal(edge.volumes.config.external, true);
  const certs = join(scratch, "certs"); await mkdir(certs);
  let openssl = process.env.OPENSSL_BIN || "openssl";
  if (process.platform === "win32" && !process.env.OPENSSL_BIN) {
    const gitOpenSSL = "C:/Program Files/Git/usr/bin/openssl.exe";
    try { await access(gitOpenSSL); openssl = gitOpenSSL; } catch { /* PATH fallback */ }
  }
  run(openssl, ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(certs, "mappindo.com.key"), "-out", join(certs, "mappindo.com.pem"), "-days", "1", "-subj", "/CN=mappindo.com", "-addext", "subjectAltName=DNS:mappindo.com,DNS:www.mappindo.com"], "Synthetic test certificate");
  const caddyArgs = ["run", "--rm", "--network", "none", "--env-file", edgeEnv,
    "--mount", `type=bind,source=${join(root, "infra/edge/Caddyfile")},target=/etc/caddy/Caddyfile,readonly`,
    "--mount", `type=bind,source=${certs},target=/etc/caddy/certs,readonly`,
    "--tmpfs", "/data", "--tmpfs", "/config", "--tmpfs", "/var/log/caddy", "caddy:2.11-alpine"];
  // Docker env-file keeps literal quotes, so write a separate plain synthetic env file.
  const dockerEnv = join(scratch, "caddy.env");
  await writeFile(dockerEnv, Object.entries(fixture.edge).map(([key, value]) => `${key}=${value}`).join("\n") + "\n", { mode: 0o600 });
  caddyArgs[caddyArgs.indexOf("--env-file") + 1] = dockerEnv;
  run("docker", [...caddyArgs, "caddy", "validate", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"], "Network-disabled Caddy validation");
  const adapted = JSON.parse(run("docker", [...caddyArgs, "caddy", "adapt", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"], "Caddy adaptation"));
  const rendered = JSON.stringify(adapted);
  assert(rendered.includes("production-access.json") && rendered.includes("staging-access.json"));
  assert(rendered.includes("mappindo-production-app:3000") && rendered.includes("mappindo-staging-app:3000"));
  assert(rendered.includes('"remote_ip"'), "Origin gate must test immediate peer");
  assert(rendered.includes('"status_code":308'), "Canonical redirect must be permanent");
  console.log("PASS: production isolation/no ports, staging DB preservation/noindex, shared edge/external TLS stores, separate sanitized logs, Caddy 2.11 validation (network none). Synthetic credentials only; no existing services changed.");
} finally {
  const resolved = resolve(scratch);
  assert(dirname(resolved) === resolve(tmpdir()) && resolved.includes("mappindo-infra-validation-"));
  await rm(resolved, { recursive: true, force: true });
}
