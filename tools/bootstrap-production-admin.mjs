// One-time offline invitation. Email ownership is verified by Better Auth,
// never by this tool. No password, verification token or address is printed.
import { randomBytes, randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { applyRequested, assertNoOperationalData, isMain, runProductionTool } from './production-database.mjs';

export async function bootstrapProductionAdmin(client, { email, name, apply = false }) {
  if (!z.email().max(254).safeParse(email).success) {
    throw new Error('Supply the actual operator mailbox in MAPPINDO_BOOTSTRAP_ADMIN_EMAIL.');
  }
  if (typeof name !== 'string' || !name.trim() || name.length > 100 || /[\r\n]/.test(name)) {
    throw new Error('Supply the operator display name in MAPPINDO_BOOTSTRAP_ADMIN_NAME.');
  }
  await client.query(apply ? 'BEGIN ISOLATION LEVEL SERIALIZABLE' : 'BEGIN READ ONLY');
  try {
    if (apply) {
      await client.query(`SELECT pg_advisory_xact_lock(hashtext('mappindo-production-bootstrap'))`);
      await client.query('LOCK TABLE "User", "ProviderProfile", "Tour", "Booking", "LegalDocumentVersion", "PlatformSettings" IN SHARE ROW EXCLUSIVE MODE');
    }
    await assertNoOperationalData(client);
    const { rows: [settings] } = await client.query(`SELECT * FROM "PlatformSettings" WHERE id='platform'`);
    if (!settings || settings.onlinePaymentsEnabled || settings.registrationsEnabled || settings.providerPublishingEnabled || settings.bookingsEnabled || settings.localHostOnboardingEnabled || settings.professionalGuideOnboardingEnabled) {
      throw new Error('Prepare the new database with all operation gates closed before bootstrap.');
    }
    if (apply) {
      const userId = randomUUID();
      // Official Better Auth scrypt implementation and credential schema. The
      // random value is discarded; the operator must set a password by recovery.
      const password = await hashPassword(randomBytes(32).toString('base64url'));
      await client.query('INSERT INTO "User" (id,name,email,"emailVerified","updatedAt") VALUES ($1,$2,$3,false,now())', [userId, name.trim(), email.toLowerCase()]);
      await client.query('INSERT INTO "Account" (id,"accountId","providerId","userId",password,"updatedAt") VALUES ($1,$2,\'credential\',$2,$3,now())', [randomUUID(), userId, password]);
      await client.query('INSERT INTO "UserRole" ("userId",role) VALUES ($1,\'ADMIN\')', [userId]);
      await client.query(`INSERT INTO "AdminAction" (id,"actorId",action,"targetId",note)
        VALUES ($1,$2,'PRODUCTION_ADMIN_BOOTSTRAP',$2,'Offline first-admin invitation; mailbox verification and password recovery remain required; operations stay closed.')`, [randomUUID(), userId]);
    }
    await client.query(apply ? 'COMMIT' : 'ROLLBACK');
    return { applied: apply, emailVerified: false, sessionsCreated: 0, operationsOpened: false,
      next: 'Request the existing verification email, consume it in the operator mailbox, then use password recovery. Remove bootstrap environment variables. Do not expose admin until MFA/origin protection is validated.' };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
}

if (isMain(import.meta.url)) await runProductionTool(async client => {
  console.log(JSON.stringify(await bootstrapProductionAdmin(client, {
    email: process.env.MAPPINDO_BOOTSTRAP_ADMIN_EMAIL,
    name: process.env.MAPPINDO_BOOTSTRAP_ADMIN_NAME,
    apply: applyRequested(),
  }), null, 2));
});
