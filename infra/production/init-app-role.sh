#!/usr/bin/env bash
# PostgreSQL image executes this ONLY when initializing a new empty production volume.
# An existing database is never reinitialized or silently granted new permissions.
set -euo pipefail
: "${MAPPINDO_APP_DB_PASSWORD:?Application database password is required}"
[ "$POSTGRES_DB" = mappindo_production ] && [ "$POSTGRES_USER" = mappindo_owner ]
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_password MAPPINDO_APP_DB_PASSWORD
CREATE ROLE mappindo_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'app_password';
REVOKE ALL ON DATABASE mappindo_production FROM PUBLIC;
GRANT CONNECT ON DATABASE mappindo_production TO mappindo_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO mappindo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mappindo_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO mappindo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE mappindo_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mappindo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE mappindo_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO mappindo_app;
SQL
