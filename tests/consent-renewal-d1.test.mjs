import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createConsentLab,offer} from "./fixtures/consent-renewal-lab.mjs";
import {recordConsentDecision} from "../functions/_shared/consent-renewal.js";
const migration=readFileSync(new URL("../docs/proposals/consent-renewal.sql",import.meta.url),"utf8");

function setup(t) {
  const {db,rollback,before}=createConsentLab();
  t.after(()=>db.close());
  rollback(); // use original 0020 schema and draft, not the lab implementation
  db.exec("SAVEPOINT proposal;"+migration);
  const d1={
    prepare:sql=>({bind:(...params)=>()=>({results:db.prepare(sql).all(...params)})}),
    async batch(queries) {
      await Promise.resolve();
      db.exec("SAVEPOINT batch");
      try {
        const result=queries.map(q=>q());
        db.exec("RELEASE batch");
        return result;
      } catch(error) {
        db.exec("ROLLBACK TO batch; RELEASE batch");
        throw error;
      }
    }
  };
  const decide=(delta={},actor="owner")=>recordConsentDecision(d1,actor,"a",{
    decision:"renew",priorId:"draft-a",priorRevokedAt:null,media:"a",requestId:"renew-a",
    ...offer,accepted:true,...delta
  });
  const install=()=>db.prepare("INSERT INTO media_consent_policy VALUES(1,?,?,?,?)")
    .run(offer.noticeVersion,offer.consentVersion,offer.noticeHash,offer.consentHash);
  const enqueue=()=>db.prepare(`INSERT INTO media_scan_jobs(id,inspection_id,media_id,object_key,
    object_size,attempt,nonce_sha256,lease_token_sha256,expires_at)
    VALUES ('job','ia','a','qa/a',100,1,?,?,'2099-01-01T00:00:00Z')`).run("0".repeat(64),"1".repeat(64));
  const active=()=>db.prepare("SELECT id FROM media_scan_consents WHERE revoked_at IS NULL").all().map(c=>c.id);
  return {db,before,decide,install,enqueue,active};
}

test("0020 evidence and rollback, empty policy, explicit file and owner binding",async t=>{
  const {db,before,decide,install,enqueue,active}=setup(t);
  assert.deepEqual({...db.prepare("SELECT * FROM media_scan_consents").get()},{...before[0],revision:0});
  await assert.rejects(decide(),/unapproved/);
  install();
  assert.throws(enqueue,/approved policy/);
  await assert.rejects(decide({},"other"),/unauthorized/);
  for(const delta of [{accepted:1},{media:"b"},{noticeVersion:"draft-2"},{noticeHash:"0".repeat(64)},
    {consentHash:"0".repeat(64)},{consentVersion:"old"}]) await assert.rejects(decide(delta));
  assert.deepEqual(active(),["draft-a"]);
  await decide();
  assert.throws(()=>db.exec("DELETE FROM media_scan_consents"),/protected/);
  assert.throws(()=>db.exec("UPDATE media_scan_consents SET revision=9"),/protected/);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
  db.exec("ROLLBACK TO proposal; RELEASE proposal");
  assert.deepEqual(db.prepare("SELECT * FROM media_scan_consents").all(),before);
});

test("two competing decisions yield one winner, exact retries return one historical receipt",async t=>{
  const {db,decide,install,active}=setup(t);
  install();
  const results=await Promise.allSettled([decide(),decide({requestId:"other-request"})]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  const receipt=results.find(r=>r.status==="fulfilled").value;
  assert.deepEqual(await decide({requestId:receipt.requestId}),receipt);
  await assert.rejects(decide({requestId:receipt.requestId,consentHash:"0".repeat(64)}),/conflict/);
  assert.deepEqual(active(),[receipt.requestId]);
  assert.equal(db.prepare("SELECT count(*) n FROM media_consent_decisions").get().n,1);
});

for(const state of ["pending","running"])test("withdrawal expires "+state+" and rejects stale renewal even after policy removal",async t=>{
  const {db,decide,install,active,enqueue}=setup(t);
  install();
  const original=await decide();
  enqueue();
  db.prepare("UPDATE media_scan_jobs SET status=?").run(state);
  db.exec("UPDATE media_inspections SET lease_token='qa',lease_until='2099' WHERE media_id='a'; DELETE FROM media_consent_policy");
  const withdraw={decision:"withdraw",accepted:undefined,requestId:"withdraw",priorId:"renew-a"};
  const receipt=await decide(withdraw);
  assert.deepEqual(await decide(withdraw),receipt);
  assert.deepEqual(active(),[]);
  assert.equal(db.prepare("SELECT status FROM media_scan_jobs").get().status,"expired");
  assert.equal(db.prepare("SELECT lease_token FROM media_inspections WHERE media_id='a'").get().lease_token,null);
  assert.deepEqual(await decide(),original);
  assert.deepEqual(active(),[]);
  install();
  const next={requestId:"fresh",priorId:"renew-a"};
  await assert.rejects(decide(next),/stale/);
  await decide({...next,priorRevokedAt:receipt.decidedAt});
  assert.deepEqual(active(),["fresh"]);
  assert.equal(db.prepare("SELECT count(*) n FROM media_scan_consents").get().n,3);
  assert.equal(db.prepare("PRAGMA quick_check").get().quick_check,"ok");
});

test("synthetic recovery preserves consent history and expired jobs",async t=>{
  const {db,decide,install,enqueue}=setup(t);
  install();
  await decide();
  enqueue();
  await decide({decision:"withdraw",priorId:"renew-a",requestId:"withdraw-recovery",accepted:undefined});
  db.exec("RELEASE proposal");
  const {DatabaseSync,backup}=await import("node:sqlite");
  const {mkdtempSync,rmSync,copyFileSync}=await import("node:fs");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const {createHash}=await import("node:crypto");
  const dir=mkdtempSync(join(tmpdir(),"qa-consent-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,"snapshot.sqlite"),copy=join(dir,"restored.sqlite");
  await backup(db,file);
  copyFileSync(file,copy);
  const hash=f=>createHash("sha256").update(readFileSync(f)).digest("hex");
  assert.equal(hash(copy),hash(file));
  const restored=new DatabaseSync(copy,{readOnly:true});
  try {
    assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
    assert.equal(restored.prepare("PRAGMA foreign_key_check").all().length,0);
    assert.equal(restored.prepare("SELECT count(*) AS n FROM media_scan_consents WHERE media_id='a' AND revoked_at IS NULL").get().n,0);
    assert.equal(restored.prepare("SELECT count(*) AS n FROM media_consent_decisions").get().n,2);
    assert.equal(restored.prepare("SELECT status FROM media_scan_jobs WHERE id='job'").get().status,"expired");
  }finally{restored.close();}
});
