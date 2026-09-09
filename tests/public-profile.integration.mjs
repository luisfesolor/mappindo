import "dotenv/config";
import assert from "node:assert/strict";
import { Client } from "pg";
if (process.env.MAPPINDO_RUN_PUBLIC_PROFILE_TEST !== "1")
  throw Error("Opt in for local development checks.");
assert.equal(process.env.APP_ORIGIN, "http://localhost:3000");
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const origin = process.env.APP_ORIGIN;
const tourId = "dev-seed-plan-birras";
let wasSaved = false;
const req = (path, method = "GET", cookie, body) =>
  fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      Origin: origin,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const login = async (email) => {
  const r = await req("/api/auth/sign-in/email", "POST", undefined, {
    email,
    password: "MappindoDemo2026!",
  });
  assert.equal(r.status, 200);
  return r.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
};
try {
  wasSaved =
    (
      await db.query(
        'SELECT 1 FROM "SavedPlan" WHERE "userId"=$1 AND "tourId"=$2',
        ["dev-seed-user-ana", tourId],
      )
    ).rowCount > 0;
  const ana = await login("ana@example.test"),
    martin = await login("martin@example.test");
  assert.equal((await req("/api/saved/" + tourId, "PUT")).status, 401);
  for (let i = 0; i < 2; i++)
    assert.equal((await req("/api/saved/" + tourId, "PUT", ana)).status, 200);
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int AS n FROM "SavedPlan" WHERE "userId"=$1 AND "tourId"=$2',
        ["dev-seed-user-ana", tourId],
      )
    ).rows[0].n,
    1,
  );
  assert.ok(
    (await (await req("/saved", "GET", ana)).text()).includes(
      "Birras e historias en el centro",
    ),
  );
  const before = (
    await db.query(
      'SELECT count(*)::int AS n FROM "SavedPlan" WHERE "userId"=$1 AND "tourId"=$2',
      ["dev-seed-user-martin", tourId],
    )
  ).rows[0].n;
  assert.equal((await req("/api/saved/" + tourId, "DELETE", ana)).status, 200);
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int AS n FROM "SavedPlan" WHERE "userId"=$1 AND "tourId"=$2',
        ["dev-seed-user-martin", tourId],
      )
    ).rows[0].n,
    before,
  );
  assert.equal((await req("/api/saved/missing-plan", "PUT", ana)).status, 404);
  assert.equal(
    (
      await req("/api/tours/" + tourId + "/cover", "PUT", ana, {
        uploadId: "missing",
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await req("/api/tours/" + tourId + "/cover", "PUT", martin, {
        uploadId: "missing",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("/api/tours/" + tourId + "/cover", "PUT", martin, {
        uploadId: "missing",
        status: "PUBLISHED",
      })
    ).status,
    422,
  );
  console.log(
    "PASS saved plan persistence, idempotence, account isolation, unavailable plans and cover ownership/invalid upload guards.",
  );
} finally {
  if (wasSaved)
    await db.query(
      'INSERT INTO "SavedPlan" ("userId","tourId") VALUES ($1,$2) ON CONFLICT DO NOTHING',
      ["dev-seed-user-ana", tourId],
    );
  else
    await db.query(
      'DELETE FROM "SavedPlan" WHERE "userId"=$1 AND "tourId"=$2',
      ["dev-seed-user-ana", tourId],
    );
  await db.end();
}
