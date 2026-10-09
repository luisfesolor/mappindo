import { Client } from "pg";
import { pathToFileURL } from "node:url";

export function productionDatabaseUrl(environment = process.env) {
  let target;
  try { target = new URL(environment.DATABASE_URL || ""); }
  catch { throw new Error("DATABASE_URL is required; no dotenv files are loaded automatically."); }
  if (!['postgres:', 'postgresql:'].includes(target.protocol) ||
      !['db', 'localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      target.pathname !== '/mappindo_production' || target.hash || target.search) {
    throw new Error("Only the explicit local/Compose mappindo_production database is allowed; staging and remote hosts are refused.");
  }
  return target.toString();
}

export function applyRequested(args = process.argv.slice(2)) {
  const allowed = new Set(['--apply', '--confirm-database=mappindo_production']);
  if (args.some(arg => !allowed.has(arg))) throw new Error("Unexpected argument.");
  const apply = args.includes('--apply');
  if (apply && !args.includes('--confirm-database=mappindo_production')) {
    throw new Error("--apply requires --confirm-database=mappindo_production.");
  }
  return apply;
}

export function isMain(url) {
  return Boolean(process.argv[1] && pathToFileURL(process.argv[1]).href === url);
}

export async function runProductionTool(work) {
  let client;
  try {
    client = new Client({ connectionString: productionDatabaseUrl(), application_name: 'mappindo-production-preparation' });
    await client.connect();
    await work(client);
  } catch (error) {
    // PostgreSQL messages can contain row values or credentials. Do not log them.
    console.error(error?.code ? `Database operation failed (${error.code}); no database details logged.` : error.message);
    process.exitCode = 1;
  } finally {
    await client?.end();
  }
}

export async function assertNoOperationalData(client) {
  const { rows: [counts] } = await client.query(`SELECT
    (SELECT count(*) FROM "User")::int AS users,
    (SELECT count(*) FROM "ProviderProfile")::int AS providers,
    (SELECT count(*) FROM "Tour")::int AS tours,
    (SELECT count(*) FROM "Booking")::int AS bookings,
    (SELECT count(*) FROM "LegalDocumentVersion" WHERE status != 'DRAFT')::int AS legal`);
  if (Object.values(counts).some(count => count !== 0)) {
    throw new Error("Refused: this database already contains accounts, plans, bookings or published/archived legal documents. No existing data is changed.");
  }
}
