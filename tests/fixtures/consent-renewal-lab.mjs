// Synthetic only. The caller cannot provide a database, network address or seller file.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const digest = text => createHash("sha256").update(text).digest("hex");
export const offer = Object.freeze({
  noticeVersion:"qa-only-n1", consentVersion:"qa-only-c1",
  noticeHash:digest("Synthetic disclosure for local QA only"),
  consentHash:digest("Synthetic opt-in for local QA only")
});

export function createConsentLab() {
  const db = new DatabaseSync(":memory:");
  const root = new URL("../../migrations/",import.meta.url);
  for (const name of readdirSync(root).filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort())
    db.exec(readFileSync(new URL(name,root),"utf8"));
  db.exec(`PRAGMA foreign_keys=ON;
    PRAGMA recursive_triggers=ON;
    INSERT INTO users(id,auth_subject,display_name) VALUES ('owner','owner','QA'),('other','other','QA');
    INSERT INTO products(id,owner_user_id,title,category,price_mga) VALUES ('p','owner','Fixture','QA',1000);
    INSERT INTO media_assets(id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size)
      VALUES ('a','p','pdf','qa/a','a.pdf','application/pdf',100),('b','p','pdf','qa/b','b.pdf','application/pdf',100);
    INSERT INTO media_inspections(id,media_id) VALUES ('ia','a'),('ib','b');
    INSERT INTO media_scan_consents(id,media_id,seller_user_id,notice_version,consent_version,
      notice_text_sha256,consent_text_sha256,accepted_at)
      VALUES ('draft-a','a','owner','draft-2','draft-2','${digest("draft notice")}','${digest("draft consent")}','2026-01-01T00:00:00Z');`);
  const before = db.prepare("SELECT * FROM media_scan_consents").all();
  const original = db.prepare("SELECT sql FROM sqlite_schema WHERE name='media_scan_consents'").get().sql;
  const revised = original.replace("media_id TEXT NOT NULL UNIQUE REFERENCES","media_id TEXT NOT NULL REFERENCES");
  if (original===revised) throw Error("Review schema before continuing");
  const objects = db.prepare(`SELECT type,name,sql FROM sqlite_schema
    WHERE type IN ('trigger','index') AND sql LIKE '%media_scan_consents%'`).all();
  if (objects.length!==5) throw Error("Review consent dependencies");
  db.exec("SAVEPOINT lab");
  for (const obj of objects) db.exec(`DROP ${obj.type} "${obj.name}"`);
  db.exec("ALTER TABLE media_scan_consents RENAME TO prior_consents");
  db.exec(revised);
  db.exec(`INSERT INTO media_scan_consents SELECT * FROM prior_consents;
    DROP TABLE prior_consents;
    CREATE UNIQUE INDEX consent_one_current ON media_scan_consents(media_id) WHERE revoked_at IS NULL;`);
  for (const obj of objects) db.exec(obj.sql);
  db.exec(`CREATE TRIGGER consent_no_delete BEFORE DELETE ON media_scan_consents
      BEGIN SELECT RAISE(ABORT,'history protected'); END;
    CREATE TRIGGER consent_identity_locked BEFORE UPDATE OF id,created_at ON media_scan_consents
      BEGIN SELECT RAISE(ABORT,'history protected'); END;
    CREATE TRIGGER cancel_consent_jobs AFTER UPDATE OF revoked_at ON media_scan_consents
      BEGIN
        UPDATE media_scan_jobs SET status='expired',error_code='consent_revoked',updated_at=NEW.revoked_at
          WHERE media_id=NEW.media_id AND status IN ('pending','running');
        UPDATE media_inspections SET lease_token=NULL,lease_until=NULL,updated_at=NEW.revoked_at
          WHERE media_id=NEW.media_id AND status IN ('pending','error');
      END;
    CREATE TRIGGER consent_exact_policy BEFORE INSERT ON media_scan_jobs
      WHEN NOT EXISTS (SELECT 1 FROM media_scan_consents WHERE media_id=NEW.media_id AND revoked_at IS NULL
        AND notice_version='${offer.noticeVersion}' AND consent_version='${offer.consentVersion}'
        AND notice_text_sha256='${offer.noticeHash}' AND consent_text_sha256='${offer.consentHash}')
      BEGIN SELECT RAISE(ABORT,'current consent required'); END;`);

  function decide(actor,media,expectedId,action,at) {
    if (!(at instanceof Date) || !Number.isFinite(at.getTime())) throw Error("Invalid time");
    const when=at.toISOString();
    db.exec("SAVEPOINT decision");
    try {
      const prior=db.prepare(`SELECT c.* FROM media_scan_consents c JOIN media_assets m ON c.media_id=m.id
        JOIN products p ON p.id=m.product_id WHERE m.id=? AND p.owner_user_id=? AND c.seller_user_id=?
        ORDER BY c.rowid DESC LIMIT 1`).get(media,actor,actor);
      if (!prior || prior.id!==expectedId) throw Error("Stale or unauthorized decision");
      const last=Date.parse(prior.revoked_at ?? prior.accepted_at);
      if (!Number.isFinite(last) || at.getTime()<last) throw Error("Invalid chronology");
      if (action.kind==="accept") {
        if (action.accepted!==true || action.media!==media || action.id===prior.id ||
            typeof action.id!=="string" || !action.id.trim() ||
            Object.keys(offer).some(key=>action[key]!==offer[key])) throw Error("Fresh explicit acceptance required");
      } else if (action.kind!=="withdraw" || prior.revoked_at!==null) throw Error("No active consent");
      if (prior.revoked_at===null) {
        const change=db.prepare("UPDATE media_scan_consents SET revoked_at=? WHERE id=? AND revoked_at IS NULL").run(when,prior.id);
        if (change.changes!==1) throw Error("Concurrent decision");
      }
      if (action.kind==="accept") db.prepare(`INSERT INTO media_scan_consents
        (id,media_id,seller_user_id,notice_version,consent_version,notice_text_sha256,consent_text_sha256,accepted_at)
        VALUES (?,?,?,?,?,?,?,?)`).run(action.id,media,actor,offer.noticeVersion,offer.consentVersion,offer.noticeHash,offer.consentHash,when);
      db.exec("RELEASE decision");
    } catch(error) {
      db.exec("ROLLBACK TO decision; RELEASE decision");
      throw error;
    }
  }
  return {db,decide,original,before,rollback:()=>db.exec("ROLLBACK TO lab; RELEASE lab")};
}
