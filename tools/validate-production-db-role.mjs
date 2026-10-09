// Synthetic PostgreSQL regression: new tmpfs only, no published ports or networks.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout } from "node:timers/promises";
import { infrastructureFixture } from "../tests/fixtures/production-env.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = await mkdtemp(join(tmpdir(), "mappindo-db-role-validation-"));
const { production } = infrastructureFixture();
let container;
const execute = (args, allowFailure = false) => {
  const result = spawnSync("docker", args, { cwd: root, encoding: "utf8", windowsHide: true, timeout: 30000 });
  if (!allowFailure && result.status !== 0) throw new Error(`Synthetic role regression failed: ${result.stderr || result.error?.message}`);
  return result;
};
try {
  const endpoint = execute(["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"] ).stdout.trim();
  assert(/^(unix|npipe):/.test(endpoint) && (!process.env.DOCKER_HOST || /^(unix|npipe):/.test(process.env.DOCKER_HOST)), "Local Docker only");
  const env = join(scratch, "postgres.env");
  await writeFile(env, `POSTGRES_USER=mappindo_owner\nPOSTGRES_DB=mappindo_production\nPOSTGRES_PASSWORD=${production.POSTGRES_PASSWORD}\nMAPPINDO_APP_DB_PASSWORD=${production.MAPPINDO_APP_DB_PASSWORD}\n`, { mode: 0o600 });
  container = execute(["run", "--detach", "--rm", "--network", "none", "--memory", "256m", "--pids-limit", "100",
    "--label", "mappindo.qa=production-db-role-regression", "--env-file", env,
    "--tmpfs", "/var/lib/postgresql/data:rw,size=134217728",
    "--mount", `type=bind,source=${join(root, "infra/production/init-app-role.sh")},target=/docker-entrypoint-initdb.d/10-app-role.sh,readonly`,
    "postgres:17.10-bookworm"]).stdout.trim();
  assert(/^[a-f0-9]{64}$/.test(container));
  const inspect = JSON.parse(execute(["inspect", container]).stdout)[0];
  assert.equal(inspect.HostConfig.NetworkMode, "none");
  assert(!inspect.HostConfig.PortBindings || Object.keys(inspect.HostConfig.PortBindings).length === 0);
  assert(!inspect.Mounts.some(mount => mount.Type === "volume"), "No persistent or anonymous volume allowed");
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (execute(["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "mappindo_owner", "-d", "mappindo_production"], true).status === 0) { ready = true; break; }
    await setTimeout(500);
  }
  assert(ready, "Synthetic PostgreSQL readiness timeout");
  const owner = sql => execute(["exec", container, "psql", "-XqAt", "-U", "mappindo_owner", "-d", "mappindo_production", "-v", "ON_ERROR_STOP=1", "-c", sql]).stdout.trim();
  assert.equal(owner("SELECT rolsuper::int||','||rolcreatedb::int||','||rolcreaterole::int||','||rolreplication::int||','||rolbypassrls::int FROM pg_roles WHERE rolname='mappindo_app'"), "0,0,0,0,0");
  owner("CREATE TABLE public.qa_role_grants (id bigserial PRIMARY KEY, value text NOT NULL)");
  const appEnv = join(scratch, "app-client.env");
  await writeFile(appEnv, `PGPASSWORD=${production.MAPPINDO_APP_DB_PASSWORD}\n`, { mode: 0o600 });
  const app = (sql, allowFailure = false) => execute(["exec", "--env-file", appEnv, container, "psql", "-XqAt", "-h", "127.0.0.1", "-U", "mappindo_app", "-d", "mappindo_production", "-v", "ON_ERROR_STOP=1", "-c", sql], allowFailure);
  assert.equal(app("INSERT INTO public.qa_role_grants(value) VALUES ('synthetic') RETURNING id").stdout.trim(), "1");
  assert.equal(app("UPDATE public.qa_role_grants SET value='updated' WHERE id=1; SELECT value FROM public.qa_role_grants WHERE id=1").stdout.trim(), "updated");
  app("DELETE FROM public.qa_role_grants WHERE id=1");
  assert.notEqual(app("CREATE TABLE public.forbidden_table(id int)", true).status, 0);
  assert.notEqual(app("CREATE ROLE forbidden_role", true).status, 0);
  assert.notEqual(app("ALTER ROLE mappindo_app SUPERUSER", true).status, 0);
  console.log("PASS: fresh PostgreSQL 17 init creates non-superuser application role; distinct TCP login, future table/sequence DML grants work; schema creation, role creation and superuser escalation denied. Synthetic tmpfs only; no existing database changed.");
} finally {
  if (container && /^[a-f0-9]{64}$/.test(container)) {
    const label = execute(["inspect", "--format", '{{index .Config.Labels "mappindo.qa"}}', container], true);
    if (label.status === 0 && label.stdout.trim() === "production-db-role-regression") execute(["rm", "--force", container]);
  }
  const resolved = resolve(scratch);
  assert(dirname(resolved) === resolve(tmpdir()) && resolved.includes("mappindo-db-role-validation-"));
  await rm(resolved, { recursive: true, force: true });
}
