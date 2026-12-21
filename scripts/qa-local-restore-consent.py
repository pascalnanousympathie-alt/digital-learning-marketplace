"""Offline only. Accept no remote database or external data."""
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
from contextlib import closing

root = Path(__file__).resolve().parents[1]
migrations = sorted((root / "migrations").glob("*.sql"))
if len(migrations) != 24 or not __debug__:
    raise RuntimeError("Review schema or remove Python optimization")

def fingerprint(db):
    assert db.execute("pragma integrity_check").fetchall() == [("ok",)]
    assert not db.execute("pragma foreign_key_check").fetchall()
    return hashlib.sha256("\n".join(db.iterdump()).encode()).hexdigest()

with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "synthetic.sqlite"
    with closing(sqlite3.connect(":memory:")) as source:
        source.execute("pragma foreign_keys=on")
        for sql in migrations:
            source.executescript(sql.read_text())
        before = fingerprint(source)
        with closing(sqlite3.connect(path)) as dest:
            source.backup(dest)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        source.executescript("BEGIN;\n"+(root/"docs/proposals/consent-renewal.sql").read_text()+"\nCOMMIT;")
        assert source.execute("select count(*) from media_consent_policy").fetchone() == (0,)
        assert fingerprint(source) != before
        with closing(sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)) as frozen:
            assert fingerprint(frozen) == before
            with closing(sqlite3.connect(":memory:")) as isolated:
                frozen.backup(isolated)
                assert fingerprint(isolated) == before
            frozen.backup(source)
            assert fingerprint(source) == before
        assert digest == hashlib.sha256(path.read_bytes()).hexdigest()
        print(json.dumps(dict(synthetic=True, migrations=len(migrations), backupSHA256=digest,
            isolatedRestore=True, rollback=True, foreignKeyErrors=0, remoteVerified=False)))
