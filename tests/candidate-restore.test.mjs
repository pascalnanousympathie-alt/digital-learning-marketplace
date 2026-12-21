import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, chmodSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Candidate isolated restore checks digest, permissions, schema, ledger and identity",()=>{
  const dir=mkdtempSync(join(tmpdir(),"candidate-restore-"));
  try {
    const file=join(dir,"fixture.sql");
    const dump=spawnSync("python3",["-c",`
import sqlite3,glob,os
d=sqlite3.connect(":memory:")
d.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT UNIQUE)")
for f in sorted(glob.glob("migrations/[0-9]*.sql")):
    d.executescript(open(f).read())
    d.execute("INSERT INTO d1_migrations(name) VALUES (?)",(os.path.basename(f),))
d.execute("INSERT INTO users(id,auth_subject,display_name) VALUES ('qa','synthetic','QA')")
d.execute("INSERT INTO referral_codes(user_id,code) VALUES ('qa','SYNTHETIC')")
d.commit()
print(chr(10).join(d.iterdump()))
`],{encoding:"utf8"});
    assert.equal(dump.status,0,dump.stderr);
    function run(extra="",mode=0o600,wrong=false){
      const sql=dump.stdout+extra;
      writeFileSync(file,sql,{mode});
      chmodSync(file,mode);
      const hash=createHash("sha256").update(sql).digest("hex");
      const result=spawnSync("python3",["scripts/verify-candidate-restore.py",file,wrong?"0".repeat(64):hash],{encoding:"utf8"});
      assert.doesNotMatch(result.stderr+result.stdout,/SYNTHETIC|Traceback/);
      return result.status;
    }
    assert.equal(run(),0);
    assert.equal(run("",0o644),1);
    assert.equal(run("",0o600,true),1);
    assert.equal(run("DELETE FROM referral_codes;"),1);
    assert.equal(run("UPDATE d1_migrations SET name='wrong' WHERE id=1;"),1);
    assert.equal(run("ALTER TABLE users ADD COLUMN unexpected TEXT;"),1);
    assert.equal(run("DROP TRIGGER wallet_entries_immutable_update; CREATE TRIGGER wallet_entries_immutable_update BEFORE UPDATE ON wallet_ledger_entries BEGIN SELECT 1; END;"),1);
    assert.equal(run("DROP TABLE wallet_ledger_entries;"),1);
    assert.equal(run("UPDATE referral_codes SET user_id='unknown';"),1);
    const other=join(dir,"outside.db");
    assert.equal(run("ATTACH DATABASE '"+other.replaceAll("'","''")+"' AS other;"),1);
    assert.equal(existsSync(other),false);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
