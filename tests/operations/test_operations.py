import importlib.util
import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch

MODULE = Path(__file__).resolve().parents[2] / "infra/operations/operations.py"
spec = importlib.util.spec_from_file_location("operations", MODULE)
ops = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ops)


class OperationsGuards(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.config_file = self.root / "operations.env"
        self.alert_file = self.root / "alert-url"
        self.heartbeat_file = self.root / "heartbeat-url"
        for path in (self.alert_file, self.heartbeat_file):
            path.write_text("https://alerts.example.test/synthetic-only")
            path.chmod(0o600)
        self.text = ("ENVIRONMENT=staging\nCOMPOSE_PROJECT=mappindo-staging\nDATABASE_NAME=mappindo\n"
                     "BACKUP_ROLE=mappindo_backup\nBACKUP_BUCKET=mappindo-staging-backups\n"
                     "BACKUP_ENDPOINT=https://" + "a" * 32 + ".r2.cloudflarestorage.com\n"
                     "PUBLIC_ORIGIN=https://staging.mappindo.com\n"
                     f"ALERT_WEBHOOK_FILE={self.alert_file}\nHEARTBEAT_WEBHOOK_FILE={self.heartbeat_file}\n")
        self.save_config(self.text)

    def save_config(self, text):
        self.config_file.write_text(text)
        self.config_file.chmod(0o600)

    def test_explicit_environment_has_no_production_default(self):
        config = ops.load_config(self.config_file, "staging")
        self.assertEqual(config["STATE_DIR"], "/var/lib/mappindo-operations/staging")
        for environment in ("", "production", "qa", "../production"):
            with self.assertRaises(ops.Failure):
                ops.load_config(self.config_file, environment)

    def test_cross_environment_and_non_backup_buckets_fail_closed(self):
        for field, value in (("COMPOSE_PROJECT", "mappindo-production"), ("DATABASE_NAME", "mappindo_production"),
                             ("BACKUP_BUCKET", "mappindo-public"), ("BACKUP_ROLE", "postgres"),
                             ("PUBLIC_ORIGIN", "https://mappindo.com"), ("BACKUP_ENDPOINT", "http://localhost")):
            self.save_config("\n".join(field + "=" + value if line.startswith(field + "=") else line for line in self.text.splitlines()))
            with self.assertRaises(ops.Failure):
                ops.load_config(self.config_file, "staging")

    def test_shell_expansion_and_duplicate_keys_are_rejected(self):
        for suffix in ("OTHER=$(touch /tmp/not-allowed)\n", "OTHER=`id`\n", "ENVIRONMENT=production\n"):
            self.save_config(self.text + suffix)
            with self.assertRaises(ops.Failure):
                ops.load_config(self.config_file, "staging")

    def test_alert_and_heartbeat_are_required_private_https_without_sending(self):
        for setting in ("ALERT_WEBHOOK_FILE", "HEARTBEAT_WEBHOOK_FILE"):
            for replacement in (None, ""):
                lines = [line for line in self.text.splitlines() if not line.startswith(setting + "=")]
                if replacement is not None:
                    lines.append(setting + "=" + replacement)
                self.save_config("\n".join(lines))
                with self.assertRaisesRegex(ops.Failure, "ALERT_CHANNEL_REQUIRED"):
                    ops.load_config(self.config_file, "staging")
        self.save_config(self.text)
        for invalid in ("", "http://alerts.example.test", "https://", "https://user:secret@alerts.example.test", "https://alerts.example.test/\nsecret"):
            self.alert_file.write_text(invalid)
            with self.assertRaisesRegex(ops.Failure, "WEBHOOK_INVALID"):
                ops.load_config(self.config_file, "staging")
        self.alert_file.write_text("https://alerts.example.test/synthetic-only")
        self.alert_file.chmod(0o644)
        with self.assertRaisesRegex(ops.Failure, "PRIVATE_FILE_PERMISSIONS"):
            ops.load_config(self.config_file, "staging")
        self.alert_file.chmod(0o600)
        with patch.object(ops.urllib.request, "urlopen") as send:
            ops.load_config(self.config_file, "staging")
        send.assert_not_called()

    def test_private_files_reject_shared_permissions_and_symlinks(self):
        self.config_file.chmod(0o644)
        with self.assertRaises(ops.Failure):
            ops.private_file(self.config_file)
        self.config_file.chmod(0o600)
        alias = self.root / "alias"
        alias.symlink_to(self.config_file)
        with self.assertRaises(ops.Failure):
            ops.private_file(alias)

    def test_remote_object_key_cannot_escape_environment_or_prefix(self):
        good = "staging/daily/2026/10/09/20261009T073000Z-" + "b" * 32 + ".tar.age"
        self.assertTrue(ops.key_valid(good, "staging"))
        for key in (good.replace("staging", "production"), "../" + good, good + ";rm", "/" + good, "daily/latest.dump"):
            with self.assertRaises(ops.Failure), patch.object(ops, "docker") as docker:
                ops.restore_isolated({"ENVIRONMENT": "staging"}, key, self.config_file)
            docker.assert_not_called()

    def test_container_selection_rejects_zero_or_multiple_candidates(self):
        for output in (b"", b"abcdef123456\nabcdef654321\n", b"unexpected"):
            with patch.object(ops, "docker", return_value=output), self.assertRaises(ops.Failure):
                ops.container({"COMPOSE_PROJECT": "mappindo-staging"}, "db")

    def test_external_error_output_cannot_leak_credentials(self):
        completed = subprocess.CompletedProcess([], 1, stdout=b"password=private", stderr=b"database-url=private")
        with patch.object(ops.subprocess, "run", return_value=completed), self.assertRaisesRegex(ops.Failure, "^SAFE_CODE$"):
            ops.command(["fake-command"], code="SAFE_CODE")

    def test_upload_is_conditional_and_keeps_app_credentials_out(self):
        payload = self.root / "cipher"
        payload.write_bytes(b"encrypted-only")
        config = {"BACKUP_BUCKET": "mappindo-staging-backups", "BACKUP_ENDPOINT": "https://" + "a" * 32 + ".r2.cloudflarestorage.com",
                  "AWS_CREDENTIALS_FILE": str(self.config_file)}
        with patch.dict(os.environ, {"AWS_ACCESS_KEY_ID": "app-secret", "AWS_SECRET_ACCESS_KEY": "app-secret"}), patch.object(ops, "command", return_value=b"{}") as command:
            ops.upload(config, payload, "staging/key")
        args, kwargs = command.call_args
        self.assertIn("--if-none-match", args[0])
        self.assertIn("*", args[0])
        self.assertNotIn("AWS_ACCESS_KEY_ID", kwargs["env"])
        self.assertNotIn("AWS_SECRET_ACCESS_KEY", kwargs["env"])
        self.assertEqual(kwargs["env"]["AWS_PROFILE"], "backup")

    def test_bad_checksum_stops_before_new_container(self):
        config = {"ENVIRONMENT": "staging", "STATE_DIR": str(self.root)}
        key = "staging/daily/2026/10/09/20261009T073000Z-" + "b" * 32 + ".tar.age"
        def download(_, name, target):
            Path(target).write_bytes(b"0" * 64 if name.endswith(".sha256") else b"tampered")
        with patch.object(ops, "download", side_effect=download), patch.object(ops, "docker") as docker, self.assertRaisesRegex(ops.Failure, "CIPHER_CHECKSUM_MISMATCH"):
            ops.restore_isolated(config, key, self.config_file)
        docker.assert_not_called()

    def test_tar_paths_and_links_never_extract(self):
        for name, kind in (("../database.dump", tarfile.REGTYPE), ("database.dump", tarfile.SYMTYPE)):
            bundle = self.root / "malformed.tar"
            with tarfile.open(bundle, "w") as archive:
                entry = tarfile.TarInfo(name)
                entry.type = kind
                entry.linkname = "/etc/passwd"
                archive.addfile(entry, io.BytesIO())
                archive.addfile(tarfile.TarInfo("manifest.json"), io.BytesIO())
            with self.assertRaises(ops.Failure):
                ops.unpack_verified(bundle, self.root)
            self.assertFalse((self.root / "database.dump").exists())

    def test_incomplete_migrations_and_missing_core_tables_fail(self):
        rows = [{"table": table, "rows": 0} for table in ops.REQUIRED_TABLES]
        rows.append({"migrations": 1, "unfinished": 0, "migration_fingerprint": "synthetic"})
        self.assertEqual(len(ops.inventory("\n".join(map(json.dumps, rows)).encode())["tables"]), 4)
        rows[-1]["unfinished"] = 1
        with self.assertRaises(ops.Failure):
            ops.inventory("\n".join(map(json.dumps, rows)).encode())
        rows[-1]["unfinished"] = 0
        with self.assertRaises(ops.Failure):
            ops.inventory("\n".join(map(json.dumps, rows[1:])).encode())

    def test_cleanup_can_only_remove_this_runs_matching_label(self):
        nonce = "a" * 32
        name = "mappindo-restore-check-" + nonce
        with patch.object(ops, "docker") as docker, self.assertRaises(ops.Failure):
            ops.remove_created_container("mappindo-db-1", nonce)
        docker.assert_not_called()
        with patch.object(ops, "docker", return_value=b"different-owner") as docker, self.assertRaises(ops.Failure):
            ops.remove_created_container(name, nonce)
        self.assertEqual(docker.call_count, 1)
        with patch.object(ops, "docker", return_value=nonce.encode()) as docker:
            ops.remove_created_container(name, nonce)
        self.assertEqual(docker.call_args.args, ("rm", "--force", name))

    def test_monitor_5xx_uses_only_current_domain_and_window(self):
        log = self.root / "status.json"
        rows = [{"ts": 1000, "status": 500, "request": {"host": "staging.mappindo.com"}}] * 10
        rows += [{"ts": 100, "status": 500, "request": {"host": "mappindo.com"}}] * 10
        rows += [{"ts": 1000, "status": 200, "request": {"host": "mappindo.com"}}] * 20
        log.write_text("\n".join(map(json.dumps, rows)))
        ops.check_http_errors(log, "mappindo.com", 1000)
        rows.append({"ts": 1000, "status": 503, "request": {"host": "mappindo.com"}})
        log.write_text("\n".join(map(json.dumps, rows)))
        with self.assertRaisesRegex(ops.Failure, "FIVE_XX_RATE"):
            ops.check_http_errors(log, "mappindo.com", 1000)

    def test_monitor_rejects_stale_or_incomplete_remote_backup(self):
        config = {"ENVIRONMENT": "staging", "BACKUP_BUCKET": "mappindo-staging-backups"}
        last = {"key": "staging/daily/2026/10/09/20261009T073000Z-" + "b" * 32 + ".tar.age", "bytes": 100, "sha256": "b" * 64, "completed_at": 1000}
        with patch.object(ops.time, "time", return_value=1000 + 27 * 3600), patch.object(ops, "aws") as aws, self.assertRaises(ops.Failure):
            ops.check_backup_freshness(config, last)
        aws.assert_not_called()
        ciphertext = {"ContentLength": 100, "Metadata": {"sha256": last["sha256"]}}
        sidecar = {"ContentLength": 65, "Metadata": {"sha256": ops.hashlib.sha256((last["sha256"] + "\n").encode()).hexdigest()}}
        with patch.object(ops.time, "time", return_value=2000), patch.object(ops, "aws", side_effect=[json.dumps(ciphertext), json.dumps(sidecar)]):
            ops.check_backup_freshness(config, last)
        sidecar["ContentLength"] = 0
        with patch.object(ops.time, "time", return_value=2000), patch.object(ops, "aws", side_effect=[json.dumps(ciphertext), json.dumps(sidecar)]), self.assertRaisesRegex(ops.Failure, "BACKUP_CHECKSUM_OBJECT_CHANGED"):
            ops.check_backup_freshness(config, last)

    def test_failure_alert_contains_only_fixed_fields_without_external_error_text(self):
        output = io.StringIO()
        config = {"ENVIRONMENT": "staging", "STATE_DIR": str(self.root)}
        args = ["operations.py", "backup", "--environment", "staging", "--config", str(self.config_file)]
        with patch.object(ops.sys, "argv", args), patch.object(ops, "load_config", return_value=config), patch.object(ops, "backup", side_effect=OSError("sensitive-token-and-user@example.test")), patch.object(ops, "webhook") as webhook, contextlib.redirect_stdout(output):
            self.assertEqual(ops.main(), 1)
        event = json.loads(output.getvalue())
        self.assertEqual(event, {"service": "mappindo-operations", "environment": "staging", "check": "OPERATION_FAILED", "state": "failed"})
        self.assertEqual(webhook.call_args.args[2], event)
        self.assertNotIn("sensitive", output.getvalue())


if __name__ == "__main__":
    unittest.main()
