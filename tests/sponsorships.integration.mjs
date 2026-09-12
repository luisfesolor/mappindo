import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
if (!["development", "test"].includes(process.env.NODE_ENV ?? ""))
  throw Error("Solo development/test.");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let checks = 0;
try {
  await client.query("BEGIN");
  await client.query("SELECT 1 FROM pg_advisory_xact_lock(78231011)");
  const actor = (
    await client.query(
      `SELECT "userId" FROM "UserRole" WHERE "role"='ADMIN' LIMIT 1`,
    )
  ).rows[0];
  assert.ok(actor, "Se requiere un administrador local.");
  const id = "sponsor-rollback-" + randomUUID();
  await client.query(
    `INSERT INTO "SponsorshipAsset" (id,"objectKey",purpose,width,height,"createdById") VALUES ($1,$2,'LOGO',100,100,$3)`,
    [id, `test-not-uploaded/${id}.webp`, actor.userId],
  );
  await client.query(
    `INSERT INTO "Sponsor" (id,name,"logoAssetId","altText","websiteUrl","updatedAt") VALUES ($1,'Validación temporal',$1,'Logo temporal','https://example.com',now())`,
    [id],
  );
  await client.query(
    `INSERT INTO "SponsorshipCampaign" (id,"internalName","sponsorId",status,"startsAt","endsAt","clickUrl","updatedAt") VALUES ($1,'Validación temporal',$1,'ACTIVE',now()-interval '1 day',now()+interval '1 day','https://example.com',now())`,
    [id],
  );
  await client.query(
    `INSERT INTO "SponsorshipCreative" (id,"campaignId",placement,"assetId","altText","updatedAt") VALUES ($1,$1,'HOME_SPONSOR_STRIP',$1,'Logo temporal',now())`,
    [id],
  );
  const live = (
    await client.query(
      `SELECT c.id FROM "SponsorshipCampaign" c JOIN "Sponsor" s ON s.id=c."sponsorId" JOIN "SponsorshipCreative" a ON a."campaignId"=c.id WHERE c.id=$1 AND c.status IN ('ACTIVE','SCHEDULED') AND c."startsAt"<=now() AND c."endsAt">now() AND s."isActive"`,
      [id],
    )
  ).rows;
  assert.equal(live.length, 1);
  checks++;
  for (const [sql, code] of [
    [
      `UPDATE "SponsorshipCampaign" SET "endsAt"="startsAt" WHERE id=$1`,
      "23514",
    ],
    [
      `INSERT INTO "SponsorshipCreative" (id,"campaignId",placement,"assetId","altText","updatedAt") VALUES ($1||'-duplicate',$1,'HOME_SPONSOR_STRIP',$1,'Duplicado',now())`,
      "23505",
    ],
    [`DELETE FROM "SponsorshipAsset" WHERE id=$1`, "23503"],
  ]) {
    await client.query("SAVEPOINT invalid");
    await assert.rejects(client.query(sql, [id]), (e) => e.code === code);
    await client.query("ROLLBACK TO SAVEPOINT invalid");
    checks++;
  }
  await client.query(
    `INSERT INTO "AdminAction" (id,"actorId",action,"targetId",note) VALUES ($1,$2,'SPONSORSHIP_CREATED',$1,'Validación con rollback')`,
    [id, actor.userId],
  );
  assert.equal(
    (await client.query(`SELECT id FROM "AdminAction" WHERE id=$1`, [id]))
      .rowCount,
    1,
  );
  checks++;
  await client.query(`DELETE FROM "SponsorshipCampaign" WHERE id=$1`, [id]);
  assert.equal(
    (
      await client.query(
        `SELECT id FROM "SponsorshipCreative" WHERE "campaignId"=$1`,
        [id],
      )
    ).rowCount,
    0,
  );
  checks++;
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
console.log(
  `${checks} comprobaciones PostgreSQL aprobadas; rollback completo, sin objetos R2 creados.`,
);
