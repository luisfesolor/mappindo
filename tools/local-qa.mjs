import { config } from "dotenv";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { Client } from "pg";

// Explicit local-only QA entrypoint. Never targets the database selected by .env.
config({ quiet: true });
const database = "mappindo_poststaging_qa_20260929_01";
const source = new URL(process.env.DATABASE_URL || "");
if (!["localhost", "127.0.0.1"].includes(source.hostname))
  throw new Error("QA requires an existing local PostgreSQL connection.");
const action = process.argv[2] || "dev";
const qaFile = new URL("../.env.qa.local", import.meta.url);
try {
  await readFile(qaFile);
} catch {
  if (action !== "setup")
    throw new Error("Run node tools/local-qa.mjs setup first.");
  await writeFile(
    qaFile,
    `BETTER_AUTH_SECRET=${randomBytes(32).toString("hex")}\nMAPPINDO_QA_PASSWORD=${randomBytes(18).toString("base64url")}\n`,
    { flag: "wx" },
  );
}
config({ path: qaFile, override: true, quiet: true });
source.pathname = `/${database}`;
Object.assign(process.env, {
  DATABASE_URL: source.toString(),
  APP_ORIGIN: "http://localhost:3000",
  BETTER_AUTH_URL: "http://localhost:3000",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "1025",
  SMTP_USER: "",
  SMTP_PASS: "",
  SMTP_PASSWORD: "",
  SMTP_SECURE: "false",
  EMAIL_FROM: "Mappindo QA <qa@example.test>",
  NODE_ENV:
    action === "exec" && process.env.NODE_ENV === "test"
      ? "test"
      : "development",
  MAPPINDO_SEED_DEMO: "",
  MAPPINDO_SEED_HOME_PAGINATION: "",
  // QA uses bundled fixtures. Remote storage cannot be written by this process.
  S3_ENDPOINT: "",
  S3_ACCESS_KEY_ID: "",
  S3_SECRET_ACCESS_KEY: "",
  S3_PUBLIC_ACCESS_KEY_ID: "",
  S3_PUBLIC_SECRET_ACCESS_KEY: "",
  S3_PRIVATE_ACCESS_KEY_ID: "",
  S3_PRIVATE_SECRET_ACCESS_KEY: "",
  S3_PUBLIC_BUCKET: "",
  S3_PRIVATE_BUCKET: "",
  S3_PUBLIC_ORIGIN: "",
});
const run = (args, timeoutMs = 0) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env: process.env,
      stdio: "inherit",
      windowsHide: true,
    });
    const timeout = timeoutMs
      ? setTimeout(() => {
          child.kill();
          reject(
            new Error(
              "QA setup step exceeded five minutes; inspect the local process before retrying.",
            ),
          );
        }, timeoutMs)
      : undefined;
    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on("exit", (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error(`QA process exited ${code}`));
    });
  });
if (action === "setup") {
  const adminUrl = new URL(source);
  adminUrl.pathname = "/postgres";
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const exists = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname=$1",
      [database],
    );
    if (!exists.rowCount) await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }
  const qa = new Client({ connectionString: source.toString() });
  await qa.connect();
  try {
    const table = await qa.query(
      "SELECT to_regclass('public._prisma_migrations') AS name",
    );
    if (table.rows[0].name) {
      const applied = await qa.query(
        "SELECT migration_name, checksum, finished_at, rolled_back_at FROM _prisma_migrations",
      );
      const folders = await readdir(
        new URL("../prisma/migrations/", import.meta.url),
      );
      for (const row of applied.rows) {
        if (
          !folders.includes(row.migration_name) ||
          !row.finished_at ||
          row.rolled_back_at
        )
          throw new Error(
            "QA migration history differs; use a new reviewed QA database.",
          );
        const sql = await readFile(
          new URL(
            `../prisma/migrations/${row.migration_name}/migration.sql`,
            import.meta.url,
          ),
        );
        if (createHash("sha256").update(sql).digest("hex") !== row.checksum)
          throw new Error("QA migration checksum mismatch.");
      }
    }
  } finally {
    await qa.end();
  }
  console.log(
    `Local QA only: ${database}; Mailpit 127.0.0.1:1025; remote storage disabled.`,
  );
  console.log("Checking and applying QA migrations (maximum five minutes).");
  await run(
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    300000,
  );
  console.log("Generating local Prisma client.");
  await run(["node_modules/prisma/build/index.js", "generate"], 300000);
  console.log("Preparing categories and separate synthetic QA fixtures.");
  await run(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], 300000);
  await run(
    ["node_modules/tsx/dist/cli.mjs", "tools/local-qa-fixtures.ts"],
    300000,
  );
} else if (action === "dev") {
  console.log(
    `Local QA ${database}: http://localhost:3000; Mailpit http://localhost:8025`,
  );
  await run([
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3000",
  ]);
} else if (action === "exec") {
  await run(process.argv.slice(3));
} else throw new Error("Supported actions: setup, dev, exec <node script>.");
