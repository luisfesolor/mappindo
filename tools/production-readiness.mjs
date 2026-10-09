// Read-only preparation/launch audit. Never publishes legal text or changes gates.
import { isMain, runProductionTool } from './production-database.mjs';
import { legalKeys } from './prepare-production.mjs';

export function configurationChecks(environment) {
  const check = (code, pass, detail) => ({ code, pass: Boolean(pass), detail });
  const publicKey = environment.S3_PUBLIC_ACCESS_KEY_ID;
  const privateKey = environment.S3_PRIVATE_ACCESS_KEY_ID;
  let publicOrigin = false;
  let storageEndpoint = false;
  try {
    const url = new URL(environment.S3_PUBLIC_ORIGIN);
    publicOrigin = url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/' &&
      !/(?:localhost|\.test|\.r2\.dev|\.r2\.cloudflarestorage\.com)$/.test(url.hostname);
    const endpoint = new URL(environment.S3_ENDPOINT);
    storageEndpoint = endpoint.protocol === 'https:' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash && endpoint.pathname === '/' &&
      /^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/.test(endpoint.hostname);
  } catch { /* Invalid/missing config is reported without printing values. */ }
  return [
    check('production-origin', environment.APP_ORIGIN === 'https://mappindo.com' && environment.BETTER_AUTH_URL === 'https://mappindo.com', 'Canonical and authentication origins must both be the public HTTPS origin.'),
    check('production-runtime', environment.NODE_ENV === 'production' && environment.MAPPINDO_NOINDEX === '0' && !environment.MAPPINDO_DEV_ORIGINS, 'Production runtime, explicit indexing and no extra development origins; build flag is checked separately.'),
    check('distinct-app-secrets', (environment.BETTER_AUTH_SECRET?.length ?? 0) >= 32 && (environment.MAPPINDO_PROXY_SECRET?.length ?? 0) >= 32 && environment.BETTER_AUTH_SECRET !== environment.MAPPINDO_PROXY_SECRET, 'Long, separate authentication/proxy secrets; entropy and secret ownership still require operator review.'),
    check('separate-storage-credentials', publicKey && privateKey && publicKey !== privateKey && environment.S3_PUBLIC_SECRET_ACCESS_KEY && environment.S3_PRIVATE_SECRET_ACCESS_KEY && environment.S3_PUBLIC_SECRET_ACCESS_KEY !== environment.S3_PRIVATE_SECRET_ACCESS_KEY && !environment.S3_ACCESS_KEY_ID && !environment.S3_SECRET_ACCESS_KEY, 'Independent public/private R2 credential pairs, with no legacy shared credentials in production.'),
    check('separate-storage-buckets', environment.S3_PUBLIC_BUCKET && environment.S3_PRIVATE_BUCKET && environment.S3_PUBLIC_BUCKET !== environment.S3_PRIVATE_BUCKET, 'Different public-photo and private-document buckets; actual permissions require a live check.'),
    check('public-image-origin', publicOrigin, 'Public photos use an HTTPS custom domain, not an R2 development/S3 URL.'),
    check('r2-endpoint', storageEndpoint && environment.S3_REGION === 'auto', 'Explicit account R2 S3 endpoint and auto region.'),
    check('no-demo-flags', environment.MAPPINDO_SEED_DEMO !== '1' && environment.MAPPINDO_SEED_HOME_PAGINATION !== '1', 'Development seed flags are disabled.'),
    check('no-online-commission', !environment.BOOKING_COMMISSION_BPS || environment.BOOKING_COMMISSION_BPS === '0', 'The pilot uses direct provider payments; no platform collection/commission configured.'),
  ];
}

export function assessSnapshot(snapshot, environment, phase) {
  if (!['prepared', 'launch'].includes(phase)) throw new Error('Specify --phase=prepared or --phase=launch.');
  const checks = configurationChecks(environment);
  const add = (code, pass, detail) => checks.push({ code, pass: Boolean(pass), detail });
  const settings = snapshot.settings;
  add('operational-settings-present', Boolean(settings), 'An explicit platform row must exist; implicit defaults are not a launch configuration.');
  add('online-payments-disabled', settings?.onlinePaymentsEnabled === false, 'Online payments remain disabled.');
  const gates = ['registrationsEnabled', 'providerPublishingEnabled', 'bookingsEnabled'];
  add('operation-gates', gates.every(key => settings?.[key] === (phase === 'launch')), phase === 'launch' ? 'Registrations, publication and reservations explicitly enabled for launch.' : 'Registrations, publication and reservations remain closed during preparation.');
  add('onboarding-gates', phase === 'launch'
    ? settings?.localHostOnboardingEnabled || settings?.professionalGuideOnboardingEnabled
    : settings?.localHostOnboardingEnabled === false && settings?.professionalGuideOnboardingEnabled === false,
  'Preparation keeps both provider entry points closed; launch requires at least one deliberate provider model.');
  add('bogota-pilot', snapshot.activeCities.length === 1 && snapshot.activeCities[0] === 'bogota', 'Only Bogotá is enabled for the initial pilot.');
  add('approved-categories', ['culture', 'food', 'nightlife', 'nature', 'art', 'coffee'].every(id => snapshot.activeCategories.includes(id)), 'The six approved catalog categories exist and are active.');
  add('verified-active-admin', snapshot.verifiedAdmins >= 1, 'At least one unsuspended administrator has completed real email verification.');
  add('no-demo-records', snapshot.demoRecords === 0, 'No known QA/demo identifiers, test mailboxes or demo plan images found; manual content review is still required.');
  add('legal-four-current', legalKeys.every(key => snapshot.legal.some(row => row.documentKey === key)), 'All four approved documents must be explicitly published by an administrator.');
  add('legal-no-placeholders', snapshot.legal.every(row => row.publicVersion?.trim() && row.effectiveAt && new Date(row.effectiveAt) <= new Date() && row.publishedById &&
    !/\[[^\]\n]{2,}\]/.test(row.body) && !/\b(?:STAGING|LOCAL[-_ ]?QA|TEST[-_ ]?ONLY)\b/i.test(`${row.publicVersion} ${row.revisionLabel} ${row.body}`)),
  'Published versions have an effective date, an accountable publisher and no placeholder/test labels. This does not certify legal approval.');
  if (phase === 'launch') add('real-public-inventory', snapshot.publicPlans > 0, 'At least one real published, unmoderated Bogotá plan from an unsuspended provider is available.');
  return {
    phase, readOnly: true, automatedChecksPassed: checks.every(check => check.pass), checks,
    externalValidationRequired: [
      'Legal approval of all four final documents and business details, recorded outside this automated audit.',
      'B-02: Cloudflare/Caddy origin protection and trusted client IP tests on the actual VPS.',
      'Admin MFA/Access plus origin bypass prevention, or an explicitly approved compensating control; native app MFA is not implemented.',
      'R2 private anonymous denial, scoped credential isolation, CORS and expiring links on production buckets.',
      'Mailtrap/Hostinger delivery and DNS authentication, backup restore rehearsal, monitoring and physical Safari checks.',
    ],
  };
}

export async function collectSnapshot(client) {
  await client.query('BEGIN READ ONLY');
  try {
    const settings = (await client.query(`SELECT * FROM "PlatformSettings" WHERE id='platform'`)).rows[0];
    const activeCities = (await client.query('SELECT slug FROM "OperatingCity" WHERE active=true ORDER BY slug')).rows.map(row => row.slug);
    const activeCategories = (await client.query('SELECT id FROM "TourCategory" WHERE active=true ORDER BY id')).rows.map(row => row.id);
    const verifiedAdmins = (await client.query(`SELECT count(*)::int AS count FROM "User" u JOIN "UserRole" r ON r."userId"=u.id WHERE r.role='ADMIN' AND u."emailVerified"=true AND u."suspendedAt" IS NULL`)).rows[0].count;
    const legal = (await client.query(`SELECT "documentKey","publicVersion","revisionLabel","effectiveAt","publishedById",body FROM "LegalDocumentVersion" WHERE status='PUBLISHED'`)).rows;
    const publicPlans = (await client.query(`SELECT count(*)::int AS count FROM "Tour" t JOIN "ProviderProfile" p ON p.id=t."providerId" JOIN "User" u ON u.id=p."userId" WHERE t.status='PUBLISHED' AND t."citySlug"='bogota' AND t."moderationBlockedAt" IS NULL AND u."suspendedAt" IS NULL`)).rows[0].count;
    const demoRecords = (await client.query(`SELECT ((SELECT count(*) FROM "User" WHERE id LIKE 'dev-seed-%' OR id LIKE 'local-qa-%' OR email ~* '@(example\\.test|example\\.com)$') +
      (SELECT count(*) FROM "Tour" WHERE id LIKE 'dev-seed-%' OR slug LIKE 'dev-seed-%' OR "coverPhotoUrl" LIKE '/demo/%' OR description LIKE 'Plan ficticio para pruebas%'))::int AS count`)).rows[0].count;
    await client.query('ROLLBACK');
    return { settings, activeCities, activeCategories, verifiedAdmins, legal, publicPlans, demoRecords };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
}

if (isMain(import.meta.url)) await runProductionTool(async client => {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !/^--phase=(prepared|launch)$/.test(args[0])) throw new Error('Use --phase=prepared or --phase=launch.');
  const result = assessSnapshot(await collectSnapshot(client), process.env, args[0].split('=')[1]);
  console.log(JSON.stringify(result, null, 2));
  if (!result.automatedChecksPassed) process.exitCode = 1;
});
