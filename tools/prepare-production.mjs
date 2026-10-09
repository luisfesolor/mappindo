// Technical seed for a NEW, migrated production DB. Never starts the application.
import { readFile } from 'node:fs/promises';
import { applyRequested, assertNoOperationalData, isMain, runProductionTool } from './production-database.mjs';

export const legalKeys = ['USER_TERMS', 'PRIVACY_POLICY', 'PROVIDER_TERMS', 'RISK_ACKNOWLEDGEMENT'];
const categories = [
  ['culture', 'Cultura e historia', 10], ['food', 'Gastronomía', 20],
  ['nightlife', 'Cerveza y noche', 30], ['nature', 'Naturaleza', 40],
  ['art', 'Arte y creatividad', 50], ['coffee', 'Café', 60],
];
const cities = [
  ['bogota', 'Bogotá', 10], ['medellin', 'Medellín', 20],
  ['cartagena', 'Cartagena', 30], ['cali', 'Cali', 40], ['santa-marta', 'Santa Marta', 50],
];

export async function prepareProduction(client, { apply = false } = {}) {
  await client.query(apply ? 'BEGIN ISOLATION LEVEL SERIALIZABLE' : 'BEGIN READ ONLY');
  try {
    if (apply) {
      await client.query(`SELECT pg_advisory_xact_lock(hashtext('mappindo-production-bootstrap'))`);
      await client.query('LOCK TABLE "User", "ProviderProfile", "Tour", "Booking", "LegalDocumentVersion", "PlatformSettings", "OperatingCity" IN SHARE ROW EXCLUSIVE MODE');
    }
    await assertNoOperationalData(client);
    const { rows: settings } = await client.query('SELECT * FROM "PlatformSettings"');
    const gates = ['registrationsEnabled', 'providerPublishingEnabled', 'bookingsEnabled', 'localHostOnboardingEnabled', 'professionalGuideOnboardingEnabled'];
    if (settings.some(row => row.id !== 'platform' || row.onlinePaymentsEnabled || !(gates.every(key => row[key] === true) || gates.every(key => row[key] === false)))) {
      throw new Error('Refused: operational settings differ from pristine migration defaults or a previously closed preparation.');
    }
    const { rows: activeCities } = await client.query('SELECT slug FROM "OperatingCity" WHERE active=true');
    if (activeCities.some(row => !cities.some(([slug]) => slug === row.slug))) {
      throw new Error('Refused: unexpected cities exist outside the initial migration catalog.');
    }
    if (apply) {
      await client.query(`INSERT INTO "PlatformSettings" (id,"onlinePaymentsEnabled","registrationsEnabled","providerPublishingEnabled","bookingsEnabled","localHostOnboardingEnabled","professionalGuideOnboardingEnabled","updatedAt")
        VALUES ('platform',false,false,false,false,false,false,now()) ON CONFLICT (id) DO NOTHING`);
      // Migrations create all operation gates open. Close only their pristine
      // defaults in this proven-empty DB; existing users/data were refused above.
      await client.query(`UPDATE "PlatformSettings" SET "registrationsEnabled"=false,"providerPublishingEnabled"=false,"bookingsEnabled"=false,"localHostOnboardingEnabled"=false,"professionalGuideOnboardingEnabled"=false,"updatedAt"=now()
        WHERE id='platform' AND ("registrationsEnabled" OR "providerPublishingEnabled" OR "bookingsEnabled" OR "localHostOnboardingEnabled" OR "professionalGuideOnboardingEnabled")`);
      for (const [id, name, order] of categories) await client.query(
        'INSERT INTO "TourCategory" (id,name,active,"sortOrder") VALUES ($1,$2,true,$3) ON CONFLICT (id) DO NOTHING', [id, name, order]);
      for (const [id, name, order] of cities) await client.query(
        'INSERT INTO "OperatingCity" (id,slug,name,active,"sortOrder","updatedAt") VALUES ($1,$1,$2,$3,$4,now()) ON CONFLICT (id) DO NOTHING', [id, name, id === 'bogota', order]);
      await client.query(`UPDATE "OperatingCity" SET active=(slug='bogota'),"updatedAt"=now()
        WHERE slug=ANY($1::text[]) AND active IS DISTINCT FROM (slug='bogota')`, [cities.map(([id]) => id)]);
      for (const key of legalKeys) {
        const body = await readFile(new URL(`../prisma/legal-r02/${key}.md`, import.meta.url), 'utf8');
        await client.query(`INSERT INTO "LegalDocumentVersion" (id,"documentKey",title,"revisionLabel",body,status)
          VALUES ($1,$2::"LegalDocumentKey",$3,'R02',$4,'DRAFT') ON CONFLICT (id) DO NOTHING`,
        [`legal-r02-${key.toLowerCase()}`, key, body.split('\n')[0].replace(/^# /, ''), body]);
      }
    }
    await client.query(apply ? 'COMMIT' : 'ROLLBACK');
    return { applied: apply, eligibleNewDatabase: true, plan: 'Six categories; Bogotá active; four other cities disabled; all operations and online payments closed; four legal drafts only. No accounts or demo plans.' };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

if (isMain(import.meta.url)) await runProductionTool(async client => {
  console.log(JSON.stringify(await prepareProduction(client, { apply: applyRequested() }), null, 2));
});
