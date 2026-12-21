import test from "node:test";
import assert from "node:assert/strict";
import {createConsentLab,offer} from "./fixtures/consent-renewal-lab.mjs";

const accept=id=>({kind:"accept",id,media:"a",accepted:true,...offer});
const withdrawal={kind:"withdraw"};
const time=day=>new Date(Date.UTC(2026,0,day));
const rows=db=>db.prepare("SELECT * FROM media_scan_consents ORDER BY rowid").all();

function enqueue(db,attempt,media="a"){
  db.prepare(`INSERT INTO media_scan_jobs(id,inspection_id,media_id,object_key,object_size,attempt,
    nonce_sha256,lease_token_sha256,expires_at) VALUES (?,?,?,?,100,?,?,?,'2026-01-20T00:00:00Z')`)
    .run("job"+attempt,"i"+media,media,"qa/"+media,attempt,String(attempt).repeat(64),"a".repeat(64));
}

test("draft cannot authorize jobs or be converted implicitly, stale and cross-file actions fail",t=>{
  const {db,decide,before}=createConsentLab();
  t.after(()=>db.close());
  assert.deepEqual(rows(db),before);
  assert.throws(()=>enqueue(db,1),/current consent/);
  for(const delta of [{accepted:false},{accepted:1},{noticeVersion:"draft-2"},{consentVersion:"old"},
    {consentHash:"0".repeat(64)},{noticeHash:"0".repeat(64)},{media:"b"}]){
    assert.throws(()=>decide("owner","a","draft-a",{...accept("a1"),...delta},time(2)),/explicit/);
  }
  assert.throws(()=>decide("other","a","draft-a",withdrawal,time(2)),/unauthorized/);
  assert.throws(()=>decide("owner","a","draft-a",accept("a1"),time(0)),/chronology/);
  assert.deepEqual(rows(db),before);
  decide("owner","a","draft-a",accept("a1"),time(2));
  assert.throws(()=>decide("owner","a","draft-a",accept("a2"),time(2)),/Stale/);
  assert.throws(()=>enqueue(db,1,"b"),/consent/);
  assert.deepEqual({...rows(db)[0]},{...before[0],revoked_at:time(2).toISOString()});
  assert.equal(rows(db).filter(row=>row.revoked_at===null).length,1);
});

for(const status of ["pending","running"])test("withdrawal invalidates "+status+" jobs, renewal never revives them, rollback preserves 0020",t=>{
  const {db,decide,rollback,original,before}=createConsentLab();
  t.after(()=>db.close());
  decide("owner","a","draft-a",accept("a1"),time(2));
  enqueue(db,1);
  db.prepare("UPDATE media_scan_jobs SET status=?").run(status);
  db.exec("UPDATE media_inspections SET lease_token='fixture',lease_until='2026-01-20T00:00:00Z' WHERE media_id='a'");
  const state=()=>db.prepare("SELECT status FROM media_scan_jobs WHERE id='job1'").get().status;
  const lease=()=>db.prepare("SELECT lease_token FROM media_inspections WHERE media_id='a'").get().lease_token;
  const previous=rows(db);
  assert.throws(()=>decide("owner","a","a1",accept("draft-a"),time(3)),/UNIQUE/);
  assert.deepEqual(rows(db),previous);
  assert.equal(state(),status);
  assert.equal(lease(),"fixture");
  decide("owner","a","a1",withdrawal,time(3));
  assert.equal(state(),"expired");
  assert.equal(lease(),null);
  assert.throws(()=>enqueue(db,2),/consent/);
  assert.throws(()=>decide("owner","a","a1",withdrawal,time(4)),/No active/);
  decide("owner","a","a1",accept("a2"),time(4));
  assert.throws(()=>db.exec("UPDATE media_scan_jobs SET status='running' WHERE id='job1'"),/immutable/);
  assert.throws(()=>db.exec("DELETE FROM media_scan_consents WHERE id='a1'"),/protected/);
  assert.throws(()=>db.exec("UPDATE media_scan_consents SET id='x' WHERE id='a1'"),/protected/);
  enqueue(db,2);
  assert.equal(rows(db).length,3);
  assert.equal(rows(db).filter(c=>!c.revoked_at).length,1);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
  rollback();
  assert.deepEqual(rows(db),before);
  assert.equal(db.prepare("SELECT sql FROM sqlite_schema WHERE name='media_scan_consents'").get().sql,original);
  assert.equal(db.prepare("SELECT count(*) AS n FROM media_scan_jobs").get().n,0);
  assert.equal(db.prepare("PRAGMA quick_check").get().quick_check,"ok");
});
