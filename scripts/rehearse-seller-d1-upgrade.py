"""Rehearse the 0020 -> 0024 upgrade and recovery on disposable local SQLite.

No D1 connection, credentials, media files, network or real data. The backup
and restored copies live inside a new temporary directory. This validates
data/SQL preservation, not Cloudflare Time Travel or remote writer isolation.
"""
from contextlib import closing
from pathlib import Path
import hashlib
import json
import sqlite3
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BASELINE = 20
TARGET = 24
STAMP = "2026-12-12T00:00:00.000Z"
APPROVED = "10000000-0000-4000-8000-000000000001"
PENDING = "10000000-0000-4000-8000-000000000002"
REJECTED = "10000000-0000-4000-8000-000000000003"
PENDING_MEDIA = "20000000-0000-4000-8000-000000000002"


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def connect(path):
    db = sqlite3.connect(path)
    db.execute("PRAGMA foreign_keys=ON")
    require(db.execute("PRAGMA foreign_keys").fetchone() == (1,), "Foreign keys not enabled")
    return db


def ident(name):
    return '"' + name.replace('"', '""') + '"'


def table_columns(db):
    tables = db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )
    return {
        (name := row[0]): tuple(col[1] for col in db.execute("PRAGMA table_info(" + ident(name) + ")"))
        for row in tables
    }


def projected_rows(db, columns):
    # Every pre-upgrade application row/column, including nullable fields,
    # financial and scan metadata. Exclude only the migration ledger here.
    return {
        name: sorted(
            (json.dumps(row, ensure_ascii=True, separators=(",", ":"))
             for row in db.execute("SELECT " + ",".join(map(ident, fields)) + " FROM " + ident(name))),
        )
        for name, fields in columns.items() if name != "d1_migrations"
    }


def fingerprint(db):
    schema = db.execute(
        "SELECT type,name,tbl_name,sql FROM sqlite_master "
        "WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name"
    ).fetchall()
    ledger = db.execute("SELECT id,name,applied_at FROM d1_migrations ORDER BY id").fetchall()
    canonical = json.dumps([schema, projected_rows(db, table_columns(db)), ledger],
                           ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode()).hexdigest()


def check_integrity(db):
    require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "Integrity check failed")
    require(db.execute("PRAGMA foreign_key_check").fetchall() == [], "Foreign-key violations")


def migration_files():
    paths = sorted((ROOT / "migrations").glob("*.sql"))
    require([int(p.name[:4]) for p in paths] == list(range(1, TARGET + 1)),
            "Migration list differs from the explicitly reviewed 0001-0024 sequence")
    return paths


def apply(db, paths, start, end):
    current = db.execute("SELECT name FROM d1_migrations ORDER BY id").fetchall()
    require(current == [(p.name,) for p in paths[:start]], "Unexpected migration ledger")
    for index, path in enumerate(paths[start:end], start + 1):
        # All reviewed migrations run without a transaction-control statement.
        # The rehearsal records the migration only if its whole SQL succeeds.
        name = path.name.replace("'", "''")
        db.executescript("BEGIN;\n" + path.read_text(encoding="utf-8")
                         + f"\nINSERT INTO d1_migrations VALUES({index},'{name}','{STAMP}');\nCOMMIT;")
    require(db.execute("SELECT name FROM d1_migrations ORDER BY id").fetchall()
            == [(p.name,) for p in paths[:end]], "Incomplete migration ledger")
    check_integrity(db)


def seed(db):
    db.executescript((ROOT / "tests/fixtures/compiled-preview-api.sql").read_text(encoding="utf-8"))
    db.execute("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)",
               ("qa-buyer", "qa-buyer-sub", "Synthetic buyer", "member"))
    db.execute("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)",
               ("qa-moderator", "qa-mod-sub", "Synthetic moderator", "moderator"))
    db.execute(
        "INSERT INTO purchases(id,buyer_user_id,product_id,gross_amount_mga,discount_amount_mga,"
        "provider_fee_mga,net_paid_mga,status) VALUES(?,?,?,?,?,?,?,?)",
        ("qa-pending-purchase", "qa-buyer", APPROVED, 5000, 1000, 0, 4000, "pending"))
    db.execute("INSERT INTO wallet_accounts(id,user_id,currency) VALUES(?,?,?)",
               ("qa-wallet", "qa-buyer", "MGA"))
    db.execute(
        "INSERT INTO moderation_events(id,product_id,moderator_user_id,action,reason) VALUES(?,?,?,?,?)",
        ("qa-rejection-event", REJECTED, "qa-moderator", "rejected", "Synthetic rejection"))
    db.execute("INSERT INTO media_inspections(id,media_id,status) VALUES(?,?,?)",
               ("qa-pending-inspection", PENDING_MEDIA, "pending"))
    db.execute(
        "INSERT INTO media_scan_consents(id,media_id,seller_user_id,notice_version,consent_version,"
        "notice_text_sha256,consent_text_sha256,accepted_at) VALUES(?,?,?,?,?,?,?,?)",
        ("qa-consent", PENDING_MEDIA, "qa-seller", "v1", "v1", "a"*64, "b"*64, STAMP))
    key = db.execute("SELECT private_object_key FROM media_assets WHERE id=?", (PENDING_MEDIA,)).fetchone()[0]
    db.execute(
        "INSERT INTO media_scan_jobs(id,inspection_id,media_id,object_key,object_size,attempt,"
        "nonce_sha256,lease_token_sha256,expires_at) VALUES(?,?,?,?,?,?,?,?,?)",
        ("qa-job", "qa-pending-inspection", PENDING_MEDIA, key, 99, 1,
         "b"*64, "c"*64, "2026-12-12T01:00:00.000Z"))
    db.execute(
        "INSERT INTO media_multipart_uploads(id,product_id,owner_user_id,media_id,object_key,upload_id,"
        "original_filename,mime_type,total_size,part_size,uploaded_parts_json,status,last_activity_at,"
        "cleanup_state,scan_consent_accepted,scan_consent_notice_version,scan_consent_version,"
        "scan_consent_notice_sha256,scan_consent_text_sha256,scan_consent_accepted_at) "
        "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ("qa-upload-row", PENDING, "qa-seller", "qa-upload-media", "products/"+PENDING+"/qa-upload-media.pdf",
         "qa-provider-upload", "qa.pdf", "application/pdf", 8, 8388608,
         '[{"partNumber":1,"etag":"fixture"}]', "uploading", STAMP, "active",
         1, "v1", "v1", "a"*64, "b"*64, STAMP))
    db.commit()
    check_integrity(db)


def backup_copy(source, target):
    source.backup(target)
    check_integrity(target)


def must_reject(db, sql, values, message):
    try:
        db.execute(sql, values)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(message)


def verify_upgraded(db, old_columns, old_rows):
    require(projected_rows(db, old_columns) == old_rows, "Existing row or column changed")
    require(db.execute("SELECT COUNT(*) FROM media_assets WHERE is_cover<>0").fetchone() == (0,),
            "Existing media acquired a public cover role")
    require(db.execute("SELECT resume_manifest_json,is_cover,completion_state "
                       "FROM media_multipart_uploads WHERE id='qa-upload-row'").fetchone()
            == (None, 0, "open"), "Legacy transfer changed role or identity")
    for name in ("seller_submission_items", "seller_drafts", "seller_notification_reads"):
        require(db.execute("SELECT COUNT(*) FROM " + ident(name)).fetchone() == (0,),
                "Migration invented a seller item or receipt")
    must_reject(db, "UPDATE media_multipart_uploads SET resume_manifest_json=? WHERE id='qa-upload-row'",
                (json.dumps(["a"*64]),), "Legacy transfer acquired a verified identity retroactively")
    must_reject(db, "UPDATE media_assets SET is_cover=1 WHERE id=?", (PENDING_MEDIA,),
                "Existing private media could become a public cover retroactively")
    check_integrity(db)
    db.rollback()


def main():
    paths = migration_files()
    with tempfile.TemporaryDirectory(prefix="academie-synthetic-d1-recovery-") as temp:
        root = Path(temp)
        with closing(connect(root / "baseline.sqlite")) as live:
            live.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT UNIQUE,applied_at TEXT)")
            apply(live, paths, 0, BASELINE)
            seed(live)
            columns, rows = table_columns(live), projected_rows(live, table_columns(live))
            before = fingerprint(live)
            with closing(connect(root / "backup.sqlite")) as backup:
                backup_copy(live, backup)
                require(fingerprint(backup) == before, "Backup differs from pre-upgrade state")
                print("PASS pre-upgrade synthetic backup, exact schema/data/ledger fingerprint")
                apply(live, paths, BASELINE, TARGET)
                verify_upgraded(live, columns, rows)
                upgraded = fingerprint(live)
                print("PASS 0020 -> 0024, all existing columns and rows preserved")
                print("PASS legacy transfer identity, cover role and new empty tables")
                # Restore into a different disposable file, not over the source.
                with closing(connect(root / "restored.sqlite")) as restored:
                    backup_copy(backup, restored)
                    require(fingerprint(restored) == before, "Restored state differs from backup")
                    require("seller_drafts" not in table_columns(restored), "Restore retained future schema")
                    print("PASS restoration to separate local database, original schema/data/ledger")
                    apply(restored, paths, BASELINE, TARGET)
                    verify_upgraded(restored, columns, rows)
                    require(fingerprint(restored) == upgraded, "Upgrade not reproducible after restore")
                    print("PASS restored database upgrades again to the same fingerprint")
            require(fingerprint(live) == upgraded, "Rehearsal mutated the upgraded source")
            print(json.dumps({"mode":"local-synthetic-only","baseline":BASELINE,"target":TARGET,
                              "oldApplicationTables":len(rows),"oldRows":sum(map(len, rows.values())),
                              "backupRestored":True,"reupgradeMatches":True,"remoteWrites":0,
                              "uploads":0,"beforeSha256":before,"afterSha256":upgraded},
                             sort_keys=True))


if __name__ == "__main__":
    main()
