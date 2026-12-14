"""Offline drill for trusted Candidate SQL exports before introducing v4 fixtures."""
import hashlib
import os
from pathlib import Path
import sqlite3
import stat
import sys
import tempfile
from contextlib import closing

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = sorted((ROOT / "migrations").glob("[0-9][0-9][0-9][0-9]_*.sql"))
NONEMPTY = {"d1_migrations": 24, "users": 2, "referral_codes": 1,
            "wallet_accounts": 1, "seller_storage_policy_settings": 1}


def require(ok):
    if not ok:
        raise ValueError()


def objects(db):
    # D1 maintains its own migration table. Its ordered rows are checked separately.
    return {(kind, name, table, None if kind == "table" and name == "d1_migrations" else sql)
            for kind, name, table, sql in db.execute("""SELECT type,name,tbl_name,sql FROM sqlite_schema
        WHERE name NOT GLOB '_*' AND name NOT LIKE 'sqlite_%'""")}


def authorize(op, name, value, database, source):
    if op in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH, sqlite3.SQLITE_CREATE_VTABLE):
        return sqlite3.SQLITE_DENY
    if op == sqlite3.SQLITE_PRAGMA and name.lower() not in ("foreign_keys", "defer_foreign_keys"):
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def verify(path, digest):
    require(len(MIGRATIONS) == 24)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as file:
        info = os.fstat(file.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid())
        require(stat.S_IMODE(info.st_mode) == 0o600 and info.st_nlink == 1)
        require(0 < info.st_size <= 32 * 1024 * 1024)
        data = file.read(info.st_size + 1)
        require(len(data) == info.st_size and hashlib.sha256(data).hexdigest() == digest)
    with closing(sqlite3.connect(":memory:")) as reference:
        reference.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT UNIQUE)")
        for migration in MIGRATIONS:
            reference.executescript(migration.read_text(encoding="utf8"))
        expected = objects(reference)
    with tempfile.TemporaryDirectory(dir=Path(path).absolute().parent) as directory:
        target = Path(directory) / "isolated.sqlite"
        with closing(sqlite3.connect(target)) as db:
            db.execute("PRAGMA trusted_schema=OFF")
            db.execute("PRAGMA temp_store=MEMORY")
            db.set_authorizer(authorize)
            db.executescript(data.decode("utf8"))
            require(not db.in_transaction)
        with closing(sqlite3.connect(target.as_uri() + "?mode=ro", uri=True)) as db:
            db.execute("PRAGMA trusted_schema=OFF")
            require(objects(db) == expected)
            require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)])
            require(not db.execute("PRAGMA foreign_key_check").fetchall())
            require(db.execute("SELECT name FROM d1_migrations ORDER BY id").fetchall()
                    == [(f.name,) for f in MIGRATIONS])
            for kind, table, _, _ in expected:
                if kind == "table":
                    require(db.execute(f'SELECT count(*) FROM "{table}"').fetchone()[0]
                            == NONEMPTY.get(table, 0))
            require(db.execute("""SELECT count(*) FROM users u JOIN referral_codes r ON r.user_id=u.id
                WHERE u.role='member' AND u.auth_subject!='system:commission-clearing'""").fetchone()[0] == 1)
            require(db.execute("""SELECT count(*) FROM users u JOIN wallet_accounts w ON w.user_id=u.id
                WHERE u.auth_subject='system:commission-clearing' AND w.currency='MGA'""").fetchone()[0] == 1)


if __name__ == "__main__":
    os.umask(0o077)
    try:
        verify(*sys.argv[1:])
    except Exception:
        sys.exit("BLOCKED: export, digest, permissions or pre-v4 baseline mismatch")
    print("Candidate offline restore verified against pre-v4 baseline. B2 not tested.")
