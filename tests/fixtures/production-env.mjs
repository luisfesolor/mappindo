// Synthetic values exclusively for offline validation. Never provision these credentials.
export function infrastructureFixture() {
  const production = {
    APP_ENV_FILE: "/srv/mappindo-production/.env", NODE_ENV: "production", APP_DOMAIN: "mappindo.com",
    APP_ORIGIN: "https://mappindo.com", BETTER_AUTH_URL: "https://mappindo.com", MAPPINDO_NOINDEX: "0",
    BOOKING_COMMISSION_BPS: "0", POSTGRES_PASSWORD: "synthetic-production-db-" + "1".repeat(40),
    MAPPINDO_APP_DB_PASSWORD: "synthetic-production-app-db-" + "8".repeat(40),
    BETTER_AUTH_SECRET: "synthetic-production-auth-" + "2".repeat(40),
    MAPPINDO_PROXY_SECRET: "synthetic-production-proxy-" + "3".repeat(40),
    MAPPINDO_APP_IMAGE: "ghcr.io/luisfesolor/mappindo:sha-" + "a".repeat(40),
    MAPPINDO_MIGRATE_IMAGE: "ghcr.io/luisfesolor/mappindo-migrate:sha-" + "a".repeat(40),
    SMTP_HOST: "live.smtp.mailtrap.io", SMTP_PORT: "587", SMTP_SECURE: "false",
    SMTP_USER: "synthetic-smtp-user", SMTP_PASSWORD: "synthetic-smtp-password-" + "4".repeat(40),
    EMAIL_FROM: "Mappindo <no-reply@mappindo.com>", LOG_LEVEL: "info",
    NEXT_PUBLIC_MAP_STYLE_URL: "https://api.maptiler.com/maps/basic/style.json?key=synthetic-public-map-key",
    MAPTILER_GEOCODING_KEY: "synthetic-geocoding-key", OPENROUTESERVICE_API_KEY: "synthetic-routing-key",
    S3_ENDPOINT: `https://${"a".repeat(32)}.r2.cloudflarestorage.com`, S3_REGION: "auto",
    S3_PUBLIC_BUCKET: "synthetic-production-public", S3_PRIVATE_BUCKET: "synthetic-production-private",
    S3_PUBLIC_ORIGIN: "https://images.mappindo.com", S3_PUBLIC_ACCESS_KEY_ID: "synthetic-public-access",
    S3_PUBLIC_SECRET_ACCESS_KEY: "synthetic-public-secret", S3_PRIVATE_ACCESS_KEY_ID: "synthetic-private-access",
    S3_PRIVATE_SECRET_ACCESS_KEY: "synthetic-private-secret",
  };
  production.DATABASE_URL = `postgresql://mappindo_app:${production.MAPPINDO_APP_DB_PASSWORD}@db:5432/mappindo_production`;
  production.DATABASE_MIGRATION_URL = `postgresql://mappindo_owner:${production.POSTGRES_PASSWORD}@db:5432/mappindo_production`;
  const staging = {
    APP_DOMAIN: "staging.mappindo.com", APP_ORIGIN: "https://staging.mappindo.com",
    BETTER_AUTH_URL: "https://staging.mappindo.com", MAPPINDO_NOINDEX: "1",
    MAPPINDO_PROXY_SECRET: "synthetic-staging-proxy-" + "5".repeat(40),
    POSTGRES_PASSWORD: "synthetic-staging-db-" + "6".repeat(40),
    DATABASE_URL: "postgresql://mappindo:synthetic-only@db:5432/mappindo",
    BETTER_AUTH_SECRET: "synthetic-staging-auth-" + "7".repeat(40),
    S3_PUBLIC_BUCKET: "synthetic-staging-public", S3_PRIVATE_BUCKET: "synthetic-staging-private",
    S3_PUBLIC_ORIGIN: "https://staging-images.mappindo.com",
  };
  const edge = {
    // Documentation-only networks; network access is disabled for Caddy validation.
    CLOUDFLARE_TRUSTED_PROXIES: "192.0.2.0/24 2001:db8::/32",
    MAPPINDO_PRODUCTION_PROXY_SECRET: production.MAPPINDO_PROXY_SECRET,
    MAPPINDO_STAGING_PROXY_SECRET: staging.MAPPINDO_PROXY_SECRET,
    CADDY_DATA_VOLUME: "synthetic-existing-data", CADDY_CONFIG_VOLUME: "synthetic-existing-config",
    EDGE_CERT_DIR: "/srv/infra/caddy/certs", EDGE_LOG_DIR: "/srv/infra/caddy/logs",
  };
  return { production, staging, edge };
}
