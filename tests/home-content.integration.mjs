import "dotenv/config";
import assert from "node:assert/strict";
import pg from "pg";

if (!["development", "test"].includes(process.env.NODE_ENV ?? "")) {
  throw new Error("Esta comprobación requiere NODE_ENV=development o test.");
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let checks = 0;
try {
  await client.query("BEGIN");
  const copy = [
    "home",
    "CON QUIEN CONOCE",
    "Conoce la ciudad",
    "con alguien que sí la vive.",
    "Contenido temporal de validación",
    "Explorar planes",
    "#planes",
    "Planes para conocer la ciudad",
    "Precios en pesos colombianos",
  ];
  await client.query(
    `INSERT INTO "HomeContent" ("id","eyebrow","heading","headingAccent","subtitle","ctaLabel","ctaHref","plansHeading","plansSubtitle","updatedAt")
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) ON CONFLICT ("id") DO UPDATE SET "subtitle" = EXCLUDED."subtitle"`,
    copy,
  );
  assert.equal(
    (
      await client.query(
        'SELECT "subtitle" FROM "HomeContent" WHERE "id" = $1',
        ["home"],
      )
    ).rows[0].subtitle,
    copy[4],
  );
  checks++;
  const plans = (
    await client.query(
      `SELECT t."id" FROM "Tour" t JOIN "ProviderProfile" p ON p."id"=t."providerId" JOIN "User" u ON u."id"=p."userId" WHERE t."status"='PUBLISHED' AND u."suspendedAt" IS NULL ORDER BY t."id" LIMIT 2`,
    )
  ).rows;
  assert.ok(
    plans.length === 2,
    "Se necesitan dos planes publicados locales para esta prueba.",
  );
  await client.query('DELETE FROM "HomeFeaturedPlan"');
  for (const [index, plan] of [...plans].reverse().entries()) {
    await client.query(
      'INSERT INTO "HomeFeaturedPlan" ("position","tourId","updatedAt") VALUES ($1,$2,now())',
      [index + 1, plan.id],
    );
  }
  assert.deepEqual(
    (
      await client.query(
        'SELECT "tourId" FROM "HomeFeaturedPlan" ORDER BY "position"',
      )
    ).rows.map((row) => row.tourId),
    [...plans].reverse().map((row) => row.id),
  );
  checks++;
  for (const [position, id, code] of [
    [4, plans[0].id, "23514"],
    [3, plans[0].id, "23505"],
    [3, "cms-nonexistent-plan", "23503"],
  ]) {
    await client.query("SAVEPOINT invalid_slot");
    await assert.rejects(
      client.query(
        'INSERT INTO "HomeFeaturedPlan" ("position","tourId","updatedAt") VALUES ($1,$2,now())',
        [position, id],
      ),
      (error) => error.code === code,
    );
    await client.query("ROLLBACK TO SAVEPOINT invalid_slot");
    checks++;
  }
  await client.query('UPDATE "Tour" SET "status" = \'PAUSED\' WHERE "id"=$1', [
    plans[0].id,
  ]);
  assert.equal(
    (
      await client.query(
        `SELECT f."tourId" FROM "HomeFeaturedPlan" f JOIN "Tour" t ON t."id"=f."tourId" WHERE t."status"='PUBLISHED'`,
      )
    ).rowCount,
    1,
  );
  checks++;
  const actor = (
    await client.query(
      'SELECT "userId" FROM "UserRole" WHERE "role"=\'ADMIN\' LIMIT 1',
    )
  ).rows[0];
  assert.ok(
    actor,
    "Se necesita un administrador local para verificar auditoría.",
  );
  await client.query(
    'INSERT INTO "AdminAction" ("id","actorId","action","targetId","note") VALUES ($1,$2,$3,$4,$5)',
    [
      "cms-rollback-check-" + crypto.randomUUID(),
      actor.userId,
      "HOME_FEATURED_UPDATED",
      "home",
      "Validación transaccional; rollback obligatorio",
    ],
  );
  checks++;
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
console.log(
  `${checks} comprobaciones PostgreSQL aprobadas; todos los cambios revertidos mediante ROLLBACK.`,
);
