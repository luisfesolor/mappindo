"""Opt-in Linux + Docker + age test. Synthetic objects replace R2; no remote API."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from unittest.mock import patch
import uuid

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("operations", ROOT / "infra/operations/operations.py")
ops = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ops)
ops.require(os.environ.get("MAPPINDO_OPERATIONS_SMOKE") == "1", "SMOKE_OPT_IN_REQUIRED")
os.umask(0o077)
nonce = uuid.uuid4().hex
name = "mappindo-operations-fixture-" + nonce
created = False
baseline = set(ops.docker("ps", "--all", "--quiet", "--no-trunc").decode().split())
try:
    with tempfile.TemporaryDirectory(prefix="mappindo-operations-smoke-") as temporary:
        root = Path(temporary)
        remote = root / "mock-r2"
        remote.mkdir()
        identity = root / "age-identity"
        ops.command(["age-keygen", "-o", str(identity)])
        recipient = ops.command(["age-keygen", "-y", str(identity)]).decode().strip()
        password = root / "pg-password"
        password.write_text("synthetic-local-smoke-only\n")
        config = {"ENVIRONMENT": "staging", "STATE_DIR": str(root / "state"), "BACKUP_ROLE": "mappindo_backup",
                  "DATABASE_NAME": "fixture", "PG_PASSWORD_FILE": str(password), "AGE_RECIPIENT": recipient,
                  "RESTORE_MEMORY_MB": "1024", "RESTORE_TMPFS_MB": "512"}
        ops.docker("run", "--detach", "--pull=never", "--name", name, "--network=none", "--user=postgres", "--cap-drop=ALL",
                   "--security-opt=no-new-privileges", "--memory=768m", "--memory-swap=768m", "--pids-limit=128", "--cpus=1",
                   "--label=com.mappindo.operations-fixture=" + nonce,
                   "--tmpfs=/var/lib/postgresql/data:rw,nosuid,nodev,mode=1777,size=512m",
                   "--tmpfs=/var/run/postgresql:rw,nosuid,nodev,mode=1777,size=16m",
                   "-e", "PGDATA=/var/lib/postgresql/data/pgdata", "-e", "POSTGRES_DB=fixture", "-e", "POSTGRES_USER=fixture",
                   "-e", "POSTGRES_HOST_AUTH_METHOD=trust", ops.PG_IMAGE)
        created = True
        for attempt in range(60):
            try:
                ops.docker("exec", name, "pg_isready", "-U", "fixture", "-d", "fixture", timeout=5)
                break
            except ops.Failure:
                if attempt == 59:
                    raise
                ops.time.sleep(1)
        sql = """
CREATE ROLE mappindo_backup LOGIN PASSWORD 'synthetic-local-smoke-only';
GRANT pg_read_all_data TO mappindo_backup;
CREATE TABLE "User"(id text PRIMARY KEY);
CREATE TABLE "ProviderProfile"(id text PRIMARY KEY, "userId" text REFERENCES "User"(id));
CREATE TABLE "Tour"(id text PRIMARY KEY, "providerId" text REFERENCES "ProviderProfile"(id));
CREATE TABLE _prisma_migrations(id text PRIMARY KEY, migration_name text, checksum text, finished_at timestamptz, rolled_back_at timestamptz);
INSERT INTO "User" VALUES ('synthetic-one'), ('synthetic-two');
INSERT INTO "ProviderProfile" VALUES ('synthetic-provider', 'synthetic-one');
INSERT INTO "Tour" VALUES ('synthetic-tour-one', 'synthetic-provider'), ('synthetic-tour-two', 'synthetic-provider');
INSERT INTO _prisma_migrations VALUES ('one','synthetic_migration_one','checksum-one',now(),NULL), ('two','synthetic_migration_two','checksum-two',now(),NULL);
"""
        ops.docker("exec", "-i", name, "psql", "-Xq", "-v", "ON_ERROR_STOP=1", "-U", "fixture", "-d", "fixture", data=sql.encode())
        def upload(_, source, key):
            target = remote / key
            target.parent.mkdir(parents=True, exist_ok=True)
            # Reproduce conditional-create semantics; never overwrite an object.
            with Path(source).open("rb") as stream, target.open("xb") as output:
                shutil.copyfileobj(stream, output)
        def download(_, key, target):
            shutil.copyfile(remote / key, target)
        with patch.object(ops, "container", return_value=name), patch.object(ops, "upload", side_effect=upload), patch.object(ops, "download", side_effect=download):
            backup = ops.backup(config)
            proof = ops.restore_isolated(config, backup["key"], identity)
            assert proof["tables"] == 4 and proof["rows"] == 7 and proof["migrations"] == 2
            cipher = remote / backup["key"]
            original = cipher.read_bytes()
            cipher.write_bytes(original[:-1] + bytes([original[-1] ^ 1]))
            try:
                ops.restore_isolated(config, backup["key"], identity)
                raise AssertionError("Corrupted remote object was accepted")
            except ops.Failure as error:
                assert str(error) == "CIPHER_CHECKSUM_MISMATCH"
        print(json.dumps({"result": "passed", "postgres": ops.PG_IMAGE, "tables": proof["tables"], "rows": proof["rows"],
                          "migrations": proof["migrations"], "integrity": proof["integrity"], "restore_seconds": proof["elapsed_seconds"],
                          "corrupted_cipher_rejected": True, "r2": "local test double, not real R2 validation"}))
finally:
    if created:
        label = ops.docker("inspect", "--format", '{{index .Config.Labels "com.mappindo.operations-fixture"}}', name).decode().strip()
        ops.require(label == nonce and name == "mappindo-operations-fixture-" + nonce, "FIXTURE_CLEANUP_IDENTITY_MISMATCH")
        ops.docker("rm", "--force", name)
    current = set(ops.docker("ps", "--all", "--quiet", "--no-trunc").decode().split())
    ops.require(baseline.issubset(current), "PREEXISTING_CONTAINER_CHANGED")
