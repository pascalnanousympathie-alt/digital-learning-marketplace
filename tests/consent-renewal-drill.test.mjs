// Offline design drill only. No migration file, external database or real consent.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

test("synthetic renewal retains immutable consent history and prevents conflicting active versions", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const root = new URL("../migrations/", import.meta.url);
    for (const file of readdirSync(root).filter(f=>/^\d{4}_.*\.sql$/.test(f)).sort())
      db.exec(readFileSync(new URL(file,root),"utf8"));
    db.exec(`PRAGMA foreign_keys=ON;
      INSERT INTO users(id,auth_subject,display_name) VALUES ('seller','seller','Test'),('other','other','Other');
      INSERT INTO products(id,owner_user_id,title,category,price_mga) VALUES ('p','seller','Fixture','Test',10000);
      INSERT INTO media_assets(id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size)
        VALUES ('m','p','pdf','products/fixture','fixture.pdf','application/pdf',100);`);
    const accept = (id,owner,version) => db.prepare(`INSERT INTO media_scan_consents
      (id,media_id,seller_user_id,notice_version,consent_version,notice_text_sha256,consent_text_sha256,accepted_at)
      VALUES (?,'m',?,?,?,?,?,?)`).run(id,owner,version,version,"1".repeat(64),"2".repeat(64),
        version==="draft"?"2026-01-01T00:00:00Z":"2026-01-03T00:00:00Z");
    const revoke = () => db.exec("UPDATE media_scan_consents SET revoked_at='2026-01-02T00:00:00Z' WHERE id='old'");
    const snapshot = () => db.prepare("SELECT * FROM media_scan_consents ORDER BY accepted_at").all();
    accept("old","seller","draft");
    const before = snapshot();
    db.exec("SAVEPOINT old_schema");
    assert.throws(()=>db.exec("UPDATE media_scan_consents SET consent_version='next'"),/immutable/);
    revoke();
    assert.throws(()=>accept("new","seller","next"),/UNIQUE constraint failed: media_scan_consents.media_id/);
    db.exec("ROLLBACK TO old_schema; RELEASE old_schema");
    assert.deepEqual(snapshot(),before);

    // Rebuild only in this test using the actual schema, retaining all existing triggers.
    const table = db.prepare("SELECT sql FROM sqlite_schema WHERE name='media_scan_consents'").get().sql;
    const revised = table.replace("media_id TEXT NOT NULL UNIQUE REFERENCES","media_id TEXT NOT NULL REFERENCES");
    assert.notEqual(table,revised);
    const objects = db.prepare(`SELECT name,type,sql FROM sqlite_schema
      WHERE type IN ('index','trigger') AND sql LIKE '%media_scan_consents%'`).all();
    assert.equal(objects.filter(x=>x.type==="trigger").length,4);
    db.exec("SAVEPOINT trial");
    for (const o of objects) db.exec('DROP '+o.type+' "' + o.name + '"');
    db.exec("ALTER TABLE media_scan_consents RENAME TO prior_consents");
    db.exec(revised);
    db.exec(`INSERT INTO media_scan_consents SELECT * FROM prior_consents;
      CREATE UNIQUE INDEX one_active_per_media ON media_scan_consents(media_id) WHERE revoked_at IS NULL;
      DROP TABLE prior_consents;`);
    for (const o of objects) db.exec(o.sql);
    assert.deepEqual(snapshot(),before);
    assert.throws(()=>accept("duplicate","seller","next"),/UNIQUE/);
    db.exec("SAVEPOINT seller_action");
    revoke();
    assert.throws(()=>accept("other-id","other","next"),/must own/);
    db.exec("ROLLBACK TO seller_action; RELEASE seller_action");
    assert.deepEqual(snapshot(),before);
    revoke();
    accept("new","seller","next");
    assert.throws(()=>accept("race","seller","next"),/UNIQUE/);
    assert.throws(()=>revoke(),/irreversible/);
    assert.throws(()=>db.exec("UPDATE media_scan_consents SET notice_version='x'"),/immutable/);
    const rows=snapshot();
    assert.equal(rows.length,2);
    assert.deepEqual({...rows[0]},{...before[0],revoked_at:"2026-01-02T00:00:00Z"});
    assert.equal(rows[1].revoked_at,null);
    assert.equal(rows[1].consent_version,"next");
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
    db.exec("ROLLBACK TO trial; RELEASE trial");
    assert.deepEqual(snapshot(),before);
    assert.equal(db.prepare("SELECT sql FROM sqlite_schema WHERE name='media_scan_consents'").get().sql,table);
  } finally { db.close(); }
});
