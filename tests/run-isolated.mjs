import "dotenv/config";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { Client } from "pg";

const source = new URL(process.env.DATABASE_URL || "");
if (!["localhost", "127.0.0.1"].includes(source.hostname))
  throw new Error("Only local PostgreSQL is allowed");
const database = `mappindo_e1b_test_${randomBytes(6).toString("hex")}`;
if (!/^mappindo_e1b_test_[a-f0-9]{12}$/.test(database))
  throw new Error("Invalid generated fixture database");
const adminUrl = new URL(source);
adminUrl.pathname = "/postgres";
const testUrl = new URL(source);
testUrl.pathname = `/${database}`;
const admin = new Client({ connectionString: adminUrl.toString() });
const env = {
  ...process.env,
  DATABASE_URL: testUrl.toString(),
  NODE_ENV: "test",
  MAPPINDO_BOOKINGS_DB_TEST: "1",
  MAPPINDO_MAPS_DB_TEST: "1",
  MAPPINDO_CATALOG_DB_TEST: "1",
  MAPPINDO_STORAGE_DB_TEST: "1",
  MAPPINDO_RUN_SEED_TEST: "1",
  // Real R2 runs are explicit and separate from the deterministic complete suite.
  MAPPINDO_STORAGE_R2_TEST: process.argv.includes("--r2") ? "1" : "0",
  // URL-reference audits need an origin, but deterministic QA must not depend on a real bucket.
  S3_PUBLIC_ORIGIN: process.argv.includes("--r2") ? process.env.S3_PUBLIC_ORIGIN : "https://assets.example.test",
};
const tests = process.argv.slice(2).filter((arg) => arg !== "--r2");
const run = (args) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Validation process exited ${code}`)),
    );
  });
let created = false;
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${database}"`);
  created = true;
  console.log(`Created isolated validation database ${database}.`);
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  await run(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"]);
  // DB fixture files run serially: the seed test creates demo rows and must not race with aggregates.
  await run([
    "node_modules/vitest/vitest.mjs",
    "run",
    "--no-file-parallelism",
    ...tests,
  ]);
} finally {
  if (created) {
    await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    const result = await admin.query(
      "SELECT datname FROM pg_database WHERE datname = $1",
      [database],
    );
    if (result.rowCount !== 0)
      throw new Error("Isolated validation database was not removed");
    console.log(`Removed isolated validation database ${database}.`);
  }
  await admin.end();
}
