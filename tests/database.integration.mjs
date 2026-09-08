import assert from "node:assert/strict";
import { Client } from "pg";
if (process.env.MAPPINDO_TEST_DATABASE !== "1")
  throw Error(
    "Run only against an isolated test database with MAPPINDO_TEST_DATABASE=1",
  );
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let passed = 0;
async function rejected(sql, params) {
  await client.query("SAVEPOINT invalid_case");
  await assert.rejects(client.query(sql, params));
  await client.query("ROLLBACK TO SAVEPOINT invalid_case");
  passed++;
}
try {
  await client.query("BEGIN");
  const userId = crypto.randomUUID(),
    providerId = crypto.randomUUID(),
    tourId = crypto.randomUUID(),
    departureId = crypto.randomUUID();
  await client.query(
    'INSERT INTO "User" (id,name,email,"emailVerified","updatedAt") VALUES ($1,$2,$3,true,now())',
    [userId, "Integration only", `${userId}@example.test`],
  );
  await client.query(
    'INSERT INTO "UserRole" ("userId",role) VALUES ($1,\'USER\')',
    [userId],
  );
  await client.query(
    "INSERT INTO \"ProviderProfile\" (id,\"userId\",type,\"displayName\",city,bio,languages,\"updatedAt\") VALUES ($1,$2,'LOCAL_HOST','Test host','Bogotá','Integration only',ARRAY['es'],now())",
    [providerId, userId],
  );
  await client.query(
    "INSERT INTO \"Tour\" (id,\"providerId\",\"categoryId\",slug,city,\"citySlug\",name,description,\"durationMinutes\",\"priceCop\",\"minGuests\",\"maxGuests\",languages,includes,excludes,recommendations,\"cancellationPolicy\",\"updatedAt\") VALUES ($1,$2,'culture',$1,'Bogotá','bogota','Integration tour','Integration only',120,200000,1,8,ARRAY['es'],'Guide','Transport','Water','Test policy',now())",
    [tourId, providerId],
  );
  await rejected('UPDATE "Tour" SET "priceCop"=-1 WHERE id=$1', [tourId]);
  await rejected('UPDATE "Tour" SET "minGuests"=9 WHERE id=$1', [tourId]);
  await rejected(
    'INSERT INTO "TourStop" (id,"tourId",position,name,description,"durationMinutes",latitude,longitude) VALUES ($1,$2,0,\'Test\',\'Test\',15,91,0)',
    [crypto.randomUUID(), tourId],
  );
  await client.query(
    'INSERT INTO "TourDeparture" (id,"tourId","startsAt",capacity,"updatedAt") VALUES ($1,$2,now()+interval \'1 day\',1,now())',
    [departureId, tourId],
  );
  await rejected('UPDATE "TourDeparture" SET "reservedSeats"=2 WHERE id=$1', [
    departureId,
  ]);
  await rejected(
    'INSERT INTO "Booking" (id,"userId","tourId","departureId",guests,"unitPriceCop","totalCop","commissionBps","commissionCop","providerAmountCop","policySnapshot","updatedAt") VALUES ($1,$2,$3,$4,1,200000,200000,1500,30000,180000,\'Test\',now())',
    [crypto.randomUUID(), userId, tourId, departureId],
  );
  await rejected(
    'INSERT INTO "UserRole" ("userId",role) VALUES ($1,\'USER\')',
    [userId],
  );
  console.log(
    `${passed} database integrity checks passed; fixtures rolled back.`,
  );
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
