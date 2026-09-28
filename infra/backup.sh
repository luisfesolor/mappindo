#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
# Host service has read-only AWS credentials for the backup role configuration.
: "${BACKUP_BUCKET:?}" "${BACKUP_ENDPOINT:?}" "${AWS_ACCESS_KEY_ID:?}" "${AWS_SECRET_ACCESS_KEY:?}"
: "${MAPPINDO_DEPLOY_DIR:?}" "${MAPPINDO_COMPOSE_PROJECT:?}"
[[ "$MAPPINDO_COMPOSE_PROJECT" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || { echo "Invalid Compose project name" >&2; exit 1; }
cd "$MAPPINDO_DEPLOY_DIR"
exec 9>"/run/lock/${MAPPINDO_COMPOSE_PROJECT}-backup.lock"
flock -n 9 || exit 0
backup_dir=$(mktemp -d)
trap 'rm -rf -- "$backup_dir"' EXIT
backup_name="${MAPPINDO_COMPOSE_PROJECT}-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose -p "$MAPPINDO_COMPOSE_PROJECT" exec -T db pg_dump -U mappindo -d mappindo --format=custom --no-owner > "$backup_dir/$backup_name"
test -s "$backup_dir/$backup_name"
docker compose -p "$MAPPINDO_COMPOSE_PROJECT" exec -T db pg_restore --list < "$backup_dir/$backup_name" > /dev/null
sha256sum "$backup_dir/$backup_name" | awk '{print $1}' > "$backup_dir/$backup_name.sha256"
aws --endpoint-url "$BACKUP_ENDPOINT" s3 cp "$backup_dir/$backup_name" "s3://$BACKUP_BUCKET/daily/$backup_name" --only-show-errors
aws --endpoint-url "$BACKUP_ENDPOINT" s3 cp "$backup_dir/$backup_name.sha256" "s3://$BACKUP_BUCKET/daily/$backup_name.sha256" --only-show-errors
if [[ -n "${BACKUP_SUCCESS_URL:-}" ]]; then curl --fail --silent --show-error --max-time 20 "$BACKUP_SUCCESS_URL" > /dev/null; fi
echo "Remote database backup completed: $backup_name"
