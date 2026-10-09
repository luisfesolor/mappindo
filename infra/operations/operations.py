#!/usr/bin/env python3
"""Explicit-environment operations. No live restore target, remote shell or deletion API."""
import argparse
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import select
import shutil
import socket
import ssl
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

PG_IMAGE = "postgres:17.10-bookworm"
REQUIRED_TABLES = {"public.User", "public.ProviderProfile", "public.Tour", "public._prisma_migrations"}
COUNT_SQL = r"""
SELECT format('SELECT json_build_object(''table'', %L, ''rows'', count(*)) FROM %I.%I;',
  schemaname || '.' || tablename, schemaname, tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
\gexec
SELECT json_build_object('migrations', count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),
  'unfinished', count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL),
  'migration_fingerprint', md5(coalesce(string_agg(migration_name || ':' || checksum, ',' ORDER BY migration_name)
    FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL), '')))
FROM public._prisma_migrations;
"""


class Failure(Exception):
    """Only fixed codes are logged, never exception text from external commands."""


def require(condition, code):
    if not condition:
        raise Failure(code)


def private_file(path):
    p = Path(path)
    require(p.is_absolute() and not p.is_symlink() and p.is_file(), "PRIVATE_FILE_INVALID")
    info = p.stat()
    require(info.st_uid in (0, os.getuid()) and stat.S_IMODE(info.st_mode) & 0o077 == 0, "PRIVATE_FILE_PERMISSIONS")
    return p


def webhook_url(config, setting):
    require(bool(config.get(setting)), "ALERT_CHANNEL_REQUIRED")
    url = private_file(config[setting]).read_text().strip()
    parsed = urllib.parse.urlsplit(url)
    require(parsed.scheme == "https" and parsed.hostname and not parsed.username and not parsed.password
            and not parsed.fragment and not any(char.isspace() for char in url), "WEBHOOK_INVALID")
    return url


def load_config(path, environment):
    require(environment in ("production", "staging"), "ENVIRONMENT_REQUIRED")
    values = {}
    for line in private_file(path).read_text().splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, sep, value = line.partition("=")
        require(sep and re.fullmatch(r"[A-Z][A-Z0-9_]*", key) and key not in values, "CONFIG_SYNTAX")
        require(not any(char in value for char in ("$", "`", "\x00")), "CONFIG_LITERAL_ONLY")
        values[key] = value
    require(values.get("ENVIRONMENT") == environment, "ENVIRONMENT_MISMATCH")
    require(values.get("COMPOSE_PROJECT") == "mappindo-" + environment, "PROJECT_MISMATCH")
    require(values.get("DATABASE_NAME") == ("mappindo_production" if environment == "production" else "mappindo"), "DATABASE_MISMATCH")
    require(values.get("BACKUP_ROLE") == "mappindo_backup", "BACKUP_ROLE_REQUIRED")
    require(re.fullmatch(r"mappindo-" + environment + r"-backups(?:-[a-z0-9-]+)?", values.get("BACKUP_BUCKET", "")), "DEDICATED_BUCKET_REQUIRED")
    require(re.fullmatch(r"https://[a-f0-9]{32}\.r2\.cloudflarestorage\.com", values.get("BACKUP_ENDPOINT", "")), "R2_ENDPOINT_INVALID")
    expected_origin = "https://mappindo.com" if environment == "production" else "https://staging.mappindo.com"
    require(values.get("PUBLIC_ORIGIN") == expected_origin, "PUBLIC_ORIGIN_MISMATCH")
    for setting in ("ALERT_WEBHOOK_FILE", "HEARTBEAT_WEBHOOK_FILE"):
        webhook_url(values, setting)  # Validate privately without sending a notification.
    # No implicit destinations and no environment-variable expansion.
    values["STATE_DIR"] = "/var/lib/mappindo-operations/" + environment
    return values


def command(argv, *, data=None, stdin=None, output=None, env=None, timeout=1800, code="COMMAND_FAILED"):
    try:
        result = subprocess.run(argv, input=data, stdin=stdin, stdout=output or subprocess.PIPE,
                                stderr=subprocess.DEVNULL, env=env, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired):
        raise Failure(code) from None
    require(result.returncode == 0, code)
    return result.stdout or b""


def docker(*args, **kwargs):
    # Refuse DOCKER_HOST/context overrides: only the local Unix socket is used.
    return command(["docker", "--host", "unix:///var/run/docker.sock", *args], **kwargs)


def container(config, service):
    ids = docker("ps", "--quiet", "--filter", "label=com.docker.compose.project=" + config["COMPOSE_PROJECT"],
                 "--filter", "label=com.docker.compose.service=" + service).decode().split()
    require(len(ids) == 1 and re.fullmatch(r"[a-f0-9]{12,64}", ids[0]), "CONTAINER_NOT_UNIQUE")
    return ids[0]


def pg_command(config, cid, executable, *args):
    return ["docker", "--host", "unix:///var/run/docker.sock", "exec", "-i", cid, "sh", "-ceu",
            'IFS= read -r PGPASSWORD; export PGPASSWORD; exec "$@"', "sh", executable,
            "--host=127.0.0.1", "--username=" + config["BACKUP_ROLE"], "--dbname=" + config["DATABASE_NAME"], *args]


def password_input(config):
    password = private_file(config["PG_PASSWORD_FILE"]).read_bytes().rstrip(b"\r\n")
    require(password and b"\n" not in password and b"\r" not in password, "PASSWORD_FILE_INVALID")
    return password + b"\n"


def inventory(output):
    rows = [json.loads(line) for line in output.decode().splitlines() if line.strip()]
    tables = {row["table"]: row["rows"] for row in rows if "table" in row}
    migrations = [row for row in rows if "migrations" in row]
    require(REQUIRED_TABLES.issubset(tables) and len(migrations) == 1, "SCHEMA_INCOMPLETE")
    require(migrations[0]["unfinished"] == 0 and migrations[0]["migrations"] > 0, "MIGRATIONS_INCOMPLETE")
    return {"tables": tables, **migrations[0]}


def digest(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def aws(config, *args):
    credentials = private_file(config["AWS_CREDENTIALS_FILE"])
    # Ignore inherited app credentials and AWS configuration/metadata credentials.
    env = {key: value for key, value in os.environ.items() if not key.startswith("AWS_")}
    env.update(AWS_SHARED_CREDENTIALS_FILE=str(credentials), AWS_CONFIG_FILE="/dev/null", AWS_PROFILE="backup",
               AWS_EC2_METADATA_DISABLED="true", AWS_DEFAULT_REGION="auto", AWS_PAGER="")
    return command(["aws", "--endpoint-url", config["BACKUP_ENDPOINT"], "s3api", *args], env=env, code="R2_OPERATION_FAILED")


def key_valid(key, environment):
    return bool(re.fullmatch(environment + r"/daily/\d{4}/\d{2}/\d{2}/\d{8}T\d{6}Z-[a-f0-9]{32}\.tar\.age", key))


def upload(config, source, key):
    # Conditional creation prevents replacing even a colliding UUID; no delete/list permission used.
    aws(config, "put-object", "--bucket", config["BACKUP_BUCKET"], "--key", key,
        "--body", str(source), "--if-none-match", "*", "--metadata", "sha256=" + digest(source))


def download(config, key, target):
    aws(config, "get-object", "--bucket", config["BACKUP_BUCKET"], "--key", key, str(target))


def emit(config, check, state):
    event = {"service": "mappindo-operations", "environment": config["ENVIRONMENT"], "check": check, "state": state}
    print(json.dumps(event), flush=True)
    return event


def webhook(config, setting, event):
    url = webhook_url(config, setting)
    request = urllib.request.Request(url, data=json.dumps(event).encode(), headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            require(200 <= response.status < 300, "WEBHOOK_FAILED")
    except (OSError, urllib.error.URLError):
        raise Failure("WEBHOOK_FAILED") from None


def state_dir(config):
    path = Path(config["STATE_DIR"])
    require(not path.is_symlink(), "STATE_DIR_INVALID")
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    require(path.stat().st_uid in (0, os.getuid()) and stat.S_IMODE(path.stat().st_mode) & 0o077 == 0, "STATE_DIR_PERMISSIONS")
    return path


def write_state(path, data):
    temporary = path.with_name(path.name + "." + uuid.uuid4().hex)
    temporary.write_text(json.dumps(data, indent=2) + "\n")
    temporary.replace(path)


def backup(config):
    started = time.monotonic()
    root = state_dir(config)
    require(re.fullmatch(r"age1[023456789acdefghjklmnpqrstuvwxyz]{58}", config.get("AGE_RECIPIENT", "")), "AGE_RECIPIENT_INVALID")
    cid = container(config, "db")
    version = docker("exec", cid, "pg_dump", "--version").decode()
    require(re.search(r"\b17\.", version), "POSTGRES_VERSION_MISMATCH")
    with tempfile.TemporaryDirectory(prefix="backup-", dir=root) as temporary:
        work = Path(temporary)
        dump = work / "database.dump"
        # Keep one read-only snapshot open for both archive and exact row counts.
        snapshot = subprocess.Popen(pg_command(config, cid, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1"),
                                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        try:
            snapshot.stdin.write(password_input(config) + b"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSELECT pg_export_snapshot();\n")
            snapshot.stdin.flush()
            require(select.select([snapshot.stdout], [], [], 30)[0], "SNAPSHOT_TIMEOUT")
            token = snapshot.stdout.readline().decode().strip()
            require(re.fullmatch(r"[A-F0-9]+-[A-F0-9]+-[0-9]+", token), "SNAPSHOT_INVALID")
            with dump.open("wb") as out:
                command(pg_command(config, cid, "pg_dump", "--format=custom", "--no-owner", "--no-privileges", "--snapshot=" + token),
                        data=password_input(config), output=out, code="DUMP_FAILED")
            output, _ = snapshot.communicate((COUNT_SQL + "\nCOMMIT;\n").encode(), timeout=1800)
            require(snapshot.returncode == 0, "INVENTORY_FAILED")
            expected = inventory(output)
        finally:
            if snapshot.poll() is None:
                snapshot.kill()
            snapshot.wait()
        require(dump.stat().st_size > 0, "DUMP_EMPTY")
        require(shutil.disk_usage(work).free > dump.stat().st_size * 4 + 1024**3, "BACKUP_SCRATCH_SPACE_LOW")
        with dump.open("rb") as source:
            docker("exec", "-i", cid, "pg_restore", "--list", stdin=source, code="ARCHIVE_INVALID")
        now = dt.datetime.now(dt.timezone.utc)
        manifest = {"format": 1, "environment": config["ENVIRONMENT"], "created_at": now.isoformat(),
                    "postgres_major": 17, "archive_sha256": digest(dump), "archive_bytes": dump.stat().st_size, "inventory": expected}
        (work / "manifest.json").write_text(json.dumps(manifest))
        bundle = work / "backup.tar"
        with tarfile.open(bundle, "w") as archive:
            for name in ("database.dump", "manifest.json"):
                archive.add(work / name, arcname=name)
        encrypted = work / "backup.tar.age"
        command(["age", "--encrypt", "--recipient", config["AGE_RECIPIENT"], "--output", str(encrypted), str(bundle)], code="ENCRYPTION_FAILED")
        # Single conditional PUT is bounded; fail before uploading archives requiring multipart.
        require(encrypted.stat().st_size < 4_900_000_000, "BACKUP_REQUIRES_MULTIPART_DESIGN")
        key = config["ENVIRONMENT"] + "/daily/" + now.strftime("%Y/%m/%d/%Y%m%dT%H%M%SZ-") + uuid.uuid4().hex + ".tar.age"
        checksum = work / "cipher.sha256"
        checksum.write_text(digest(encrypted) + "\n")
        upload(config, encrypted, key)
        download(config, key, work / "verified.age")
        require(digest(work / "verified.age") == digest(encrypted), "REMOTE_CHECKSUM_MISMATCH")
        upload(config, checksum, key + ".sha256")
        result = {"key": key, "sha256": digest(encrypted), "bytes": encrypted.stat().st_size,
                  "completed_at": time.time(), "elapsed_seconds": round(time.monotonic() - started, 2)}
        write_state(root / "last-backup.json", result)
    return result


def unpack_verified(bundle, work):
    with tarfile.open(bundle, "r:") as archive:
        members = archive.getmembers()
        require(len(members) == 2 and {m.name for m in members} == {"database.dump", "manifest.json"}, "BUNDLE_MEMBERS_INVALID")
        require(all(m.isfile() for m in members), "BUNDLE_TYPE_INVALID")
        for member in members:
            with archive.extractfile(member) as source, (work / member.name).open("xb") as target:
                shutil.copyfileobj(source, target)
    manifest = json.loads((work / "manifest.json").read_text())
    require(manifest.get("format") == 1 and manifest.get("postgres_major") == 17, "MANIFEST_VERSION_INVALID")
    require(digest(work / "database.dump") == manifest.get("archive_sha256"), "ARCHIVE_CHECKSUM_MISMATCH")
    return manifest


def remove_created_container(name, nonce):
    require(re.fullmatch(r"[a-f0-9]{32}", nonce) and name == "mappindo-restore-check-" + nonce, "CLEANUP_IDENTITY_MISMATCH")
    label = docker("inspect", "--format", '{{index .Config.Labels "com.mappindo.restore-check"}}', name).decode().strip()
    require(label == nonce, "CLEANUP_IDENTITY_MISMATCH")
    docker("rm", "--force", name, code="ISOLATED_CLEANUP_FAILED")


def restore_isolated(config, key, identity):
    require(key_valid(key, config["ENVIRONMENT"]), "OBJECT_KEY_INVALID")
    private_file(identity)
    started = time.monotonic()
    root = state_dir(config)
    nonce = uuid.uuid4().hex
    name = "mappindo-restore-check-" + nonce
    created = False
    with tempfile.TemporaryDirectory(prefix="restore-", dir=root) as temporary:
        work = Path(temporary)
        try:
            download(config, key, work / "cipher.age")
            download(config, key + ".sha256", work / "cipher.sha256")
            checksum = (work / "cipher.sha256").read_text().strip()
            require(re.fullmatch(r"[a-f0-9]{64}", checksum) and digest(work / "cipher.age") == checksum, "CIPHER_CHECKSUM_MISMATCH")
            command(["age", "--decrypt", "--identity", str(identity), "--output", str(work / "bundle.tar"), str(work / "cipher.age")], code="DECRYPTION_FAILED")
            manifest = unpack_verified(work / "bundle.tar", work)
            require(manifest.get("environment") == config["ENVIRONMENT"], "ARCHIVE_ENVIRONMENT_MISMATCH")
            memory = int(config.get("RESTORE_MEMORY_MB", "2048"))
            tmpfs = int(config.get("RESTORE_TMPFS_MB", "1024"))
            require(512 <= tmpfs < memory <= 32768, "RESTORE_RESOURCE_LIMIT_INVALID")
            # Fresh data lives only in tmpfs; no existing volume, host path or port can be selected.
            docker("run", "--detach", "--pull=never", "--name", name, "--network=none", "--user=postgres",
                   "--cap-drop=ALL", "--security-opt=no-new-privileges", "--pids-limit=128", "--cpus=1",
                   "--memory=" + str(memory) + "m", "--memory-swap=" + str(memory) + "m",
                   "--label=com.mappindo.restore-check=" + nonce,
                   "--tmpfs=/var/lib/postgresql/data:rw,nosuid,nodev,mode=1777,size=" + str(tmpfs) + "m",
                   "--tmpfs=/var/run/postgresql:rw,nosuid,nodev,mode=1777,size=16m",
                   "-e", "PGDATA=/var/lib/postgresql/data/pgdata", "-e", "POSTGRES_DB=restore_check",
                   "-e", "POSTGRES_USER=restore_check", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", PG_IMAGE, code="ISOLATED_INSTANCE_FAILED")
            created = True
            for attempt in range(60):
                try:
                    docker("exec", name, "pg_isready", "-U", "restore_check", "-d", "restore_check", timeout=5)
                    break
                except Failure:
                    if attempt == 59:
                        raise Failure("ISOLATED_INSTANCE_TIMEOUT") from None
                    time.sleep(1)
            dump = work / "database.dump"
            with dump.open("rb") as source:
                docker("exec", "-i", name, "pg_restore", "--list", stdin=source, code="ARCHIVE_INVALID")
            with dump.open("rb") as source:
                docker("exec", "-i", name, "pg_restore", "--exit-on-error", "--single-transaction", "--no-owner", "--no-privileges",
                       "-U", "restore_check", "-d", "restore_check", stdin=source, code="RESTORE_FAILED")
            actual = inventory(docker("exec", "-i", name, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "restore_check", "-d", "restore_check", data=COUNT_SQL.encode()))
            require(actual == manifest["inventory"], "RESTORE_INVENTORY_MISMATCH")
            invalid = docker("exec", name, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "restore_check", "-d", "restore_check", "-c",
                             "SELECT (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated) + (SELECT count(*) FROM pg_index WHERE NOT indisvalid);").decode().strip()
            require(invalid == "0", "RESTORE_CONSTRAINT_INVALID")
            docker("exec", name, "pg_amcheck", "--install-missing", "--heapallindexed", "-U", "restore_check", "--database=restore_check", code="RESTORE_INTEGRITY_FAILED")
            result = {"environment": config["ENVIRONMENT"], "completed_at": time.time(), "key": key,
                      "tables": len(actual["tables"]), "rows": sum(actual["tables"].values()), "migrations": actual["migrations"],
                      "integrity": "counts+constraints+pg_amcheck", "elapsed_seconds": round(time.monotonic() - started, 2)}
            write_state(root / ("restore-proof-" + nonce + ".json"), result)
            return result
        finally:
            if created:
                # Only this invocation's new container; no volume deletion flags or Compose down.
                remove_created_container(name, nonce)


def public_probe(config, path, expected=None):
    headers = {"User-Agent": "Mappindo-Availability/1.0"}
    if config.get("PUBLIC_HEADERS_FILE"):
        private = json.loads(private_file(config["PUBLIC_HEADERS_FILE"]).read_text())
        require(set(private).issubset({"CF-Access-Client-Id", "CF-Access-Client-Secret"}), "PUBLIC_HEADERS_INVALID")
        headers.update(private)
    request = urllib.request.Request(config["PUBLIC_ORIGIN"] + path, headers=headers)
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args):
            return None
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=15) as response:
            require(response.status == 200, "PUBLIC_HTTP_STATUS")
            if expected:
                require(json.loads(response.read(4096)).get("status") == expected, "PUBLIC_HTTP_BODY")
    except (OSError, ValueError, urllib.error.URLError):
        raise Failure("PUBLIC_HTTP_FAILED") from None


def check_backup_freshness(config, last):
    require(0 <= time.time() - last["completed_at"] <= 26 * 3600 and key_valid(last["key"], config["ENVIRONMENT"]), "BACKUP_STALE")
    remote = json.loads(aws(config, "head-object", "--bucket", config["BACKUP_BUCKET"], "--key", last["key"]))
    require(remote["ContentLength"] == last["bytes"] and remote.get("Metadata", {}).get("sha256") == last["sha256"], "BACKUP_REMOTE_CHANGED")
    checksum = json.loads(aws(config, "head-object", "--bucket", config["BACKUP_BUCKET"], "--key", last["key"] + ".sha256"))
    expected = hashlib.sha256((last["sha256"] + "\n").encode()).hexdigest()
    require(checksum["ContentLength"] == 65 and checksum.get("Metadata", {}).get("sha256") == expected, "BACKUP_CHECKSUM_OBJECT_CHANGED")


def check_http_errors(path, hostname, now):
    # Dedicated sanitized JSON status log; never emit its contents.
    path = Path(path)
    require(path.is_absolute() and path.is_file(), "STATUS_LOG_MISSING")
    with path.open("rb") as source:
        source.seek(0, 2)
        size = source.tell()
        source.seek(max(0, size - 4 * 1024**2))
        if size > 4 * 1024**2:
            source.readline()
        lines = source.readlines()
    statuses = []
    for line in lines:
        row = json.loads(line)
        if row.get("ts", 0) >= now - 300 and row.get("request", {}).get("host") == hostname:
            statuses.append(int(row["status"]))
    errors = sum(500 <= code <= 599 for code in statuses)
    require(errors < 5 and (len(statuses) < 20 or errors / len(statuses) < .02), "FIVE_XX_RATE")


def monitor(config):
    root = state_dir(config)
    failures = []
    def check(code, callback):
        try:
            callback()
        except (Failure, OSError, ValueError, KeyError):
            failures.append(code)
    def internal():
        cid = container(config, "app")
        inspect = json.loads(docker("inspect", cid))[0]
        require(inspect["State"]["Running"] and not inspect["State"].get("OOMKilled"), "APP_STATE_FAILED")
        previous_path = root / "last-app.json"
        previous = json.loads(previous_path.read_text()) if previous_path.exists() else {}
        # Persist even a detected restart so one historic restart does not alert forever.
        write_state(previous_path, {"id": inspect["Id"], "restarts": inspect["RestartCount"]})
        require(previous.get("id") != inspect["Id"] or inspect["RestartCount"] <= previous.get("restarts", 0), "APP_RESTARTED")
        docker("exec", cid, "node", "-e", "(async()=>{for(const [p,s] of [['health','ok'],['ready','ready']]){const r=await fetch('http://127.0.0.1:3000/api/'+p,{signal:AbortSignal.timeout(10000)});if(r.status!==200||(await r.json()).status!==s)process.exit(1)}})().catch(()=>process.exit(1))", timeout=25)
    check("APP_HEALTH_READY_RESTART", internal)
    check("DATABASE", lambda: require(command(pg_command(config, container(config, "db"), "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", "SELECT 1"), data=password_input(config), timeout=15).strip() == b"1", "DATABASE_FAILED"))
    check("PUBLIC_AVAILABILITY", lambda: public_probe(config, "/"))
    check("PUBLIC_HEALTH", lambda: public_probe(config, "/api/health", "ok"))
    check("PUBLIC_READY", lambda: public_probe(config, "/api/ready", "ready"))
    def tls():
        hostname = config["PUBLIC_ORIGIN"].removeprefix("https://")
        with socket.create_connection((hostname, 443), timeout=15) as sock:
            with ssl.create_default_context().wrap_socket(sock, server_hostname=hostname) as connection:
                require(ssl.cert_time_to_seconds(connection.getpeercert()["notAfter"]) - time.time() >= 14 * 86400, "TLS_EXPIRING")
    check("TLS_EXPIRY", tls)
    def disk():
        for path in ("/", "/var/lib/docker", str(root)):
            usage = shutil.disk_usage(path)
            require(usage.free / usage.total >= .15 and usage.free >= 2 * 1024**3, "DISK_LOW")
    check("DISK", disk)
    def resources():
        memory = {line.split(':')[0]: int(line.split()[1]) for line in Path("/proc/meminfo").read_text().splitlines()}
        require(memory["MemAvailable"] / memory["MemTotal"] >= .10, "RAM_LOW")
        require(os.getloadavg()[1] / (os.cpu_count() or 1) < 1.5, "CPU_LOAD_HIGH")
    check("CPU_RAM", resources)
    def freshness():
        last = json.loads((root / "last-backup.json").read_text())
        check_backup_freshness(config, last)
    check("BACKUP_FRESHNESS", freshness)
    check("HTTP_5XX", lambda: check_http_errors(config["CADDY_STATUS_LOG"], config["PUBLIC_ORIGIN"].removeprefix("https://"), time.time()))
    result = {"completed_at": time.time(), "failures": failures}
    write_state(root / "last-monitor.json", result)
    return failures


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("backup", "restore-check", "monitor", "validate"))
    parser.add_argument("--environment", required=True, choices=("production", "staging"))
    parser.add_argument("--config", required=True)
    parser.add_argument("--object-key")
    parser.add_argument("--identity")
    args = parser.parse_args()
    config = {"ENVIRONMENT": args.environment}
    try:
        config = load_config(args.config, args.environment)
        if args.action == "validate":
            emit(config, "CONFIG", "ok")
            return 0
        require(args.action == "restore-check" or not (args.object_key or args.identity), "UNEXPECTED_RESTORE_ARGUMENT")
        with (state_dir(config) / (args.action + ".lock")).open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise Failure("OPERATION_ALREADY_RUNNING") from None
            if args.action == "backup":
                backup(config)
            elif args.action == "restore-check":
                require(args.object_key and args.identity, "RESTORE_ARGUMENTS_REQUIRED")
                restore_isolated(config, args.object_key, args.identity)
            else:
                failures = monitor(config)
                for code in failures:
                    webhook(config, "ALERT_WEBHOOK_FILE", emit(config, code, "failed"))
                require(not failures, "MONITOR_FAILED")
        event = emit(config, args.action.upper().replace("-", "_"), "ok")
        if args.action in ("backup", "monitor"):
            webhook(config, "HEARTBEAT_WEBHOOK_FILE", event)
        return 0
    except (Failure, OSError, ValueError, KeyError, tarfile.TarError, subprocess.TimeoutExpired) as error:
        code = str(error) if isinstance(error, Failure) else "OPERATION_FAILED"
        event = emit(config, code, "failed")
        try:
            webhook(config, "ALERT_WEBHOOK_FILE", event)
        except (Failure, OSError, ValueError):
            emit(config, "ALERT_DELIVERY_FAILED", "failed")
        return 1


if __name__ == "__main__":
    sys.exit(main())
