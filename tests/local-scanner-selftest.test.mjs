import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { runOfflineScannerSelftest } from "../scripts/local-scanner-selftest.mjs";

function freshVersion() {
  return "ClamAV 1.5.5/28999/" + new Date().toUTCString();
}

const flags = ["--no-summary", "--alert-exceeds-max=yes", "--alert-encrypted=yes"];
const cleanVerdict = path => path + ": OK";
const eicarVerdict = path => path + ": Eicar-Test-Signature FOUND";

test("offline self-test loads signatures once, checks both exact fixtures and removes them", async () => {
  const paths = [];
  let invocations = 0;
  const result = await runOfflineScannerSelftest(async (binary, args) => {
    assert.equal(binary, "clamscan");
    invocations++;
    if (args[0] === "--version") return { code: 0, output: freshVersion() };
    assert.deepEqual(args.slice(0, 3), flags);
    assert.equal(args.length, 5);
    const [clean, eicar] = args.slice(3);
    paths.push(clean, eicar);
    assert.match(clean, /academie-clam-selftest-.*\/clean\.txt$/);
    assert.match(eicar, /academie-clam-selftest-.*\/eicar\.txt$/);
    assert.match(await readFile(clean, "utf8"), /local scanner self-test/);
    assert.equal(await readFile(eicar, "utf8"),
      "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
    return { code: 1, output: eicarVerdict(eicar) + "\r\n" + cleanVerdict(clean) + "\n" };
  });
  assert.equal(result.ok, true);
  assert.equal(result.scannerVersion, "1.5.5");
  assert.match(result.signatureDatabaseVersion, /^28999@/);
  assert.equal(invocations, 2);
  assert.equal(paths.length, 2);
  for (const path of paths) await assert.rejects(access(path), /ENOENT/);
});

const failures = [
  ["missing clean verdict", (c,e) => eicarVerdict(e), 1],
  ["missing EICAR verdict", (c,e) => cleanVerdict(c), 1],
  ["swapped verdicts", (c,e) => eicarVerdict(c) + "\n" + cleanVerdict(e), 1],
  ["duplicate verdict", (c,e) => cleanVerdict(c) + "\n" + cleanVerdict(c) + "\n" + eicarVerdict(e), 1],
  ["wrong filename", (c,e) => cleanVerdict(c) + "\n" + eicarVerdict(e + ".other"), 1],
  ["wrong signature", (c,e) => cleanVerdict(c) + "\n" + e + ": Other.Signature FOUND", 1],
  ["scan error", (c,e) => cleanVerdict(c) + "\n" + eicarVerdict(e) + "\n" + e + ": ERROR", 1],
  ["limits exceeded", (c,e) => cleanVerdict(c) + "\n" + e + ": Heuristics.Limits.Exceeded FOUND", 1],
  ["encrypted content", (c,e) => cleanVerdict(c) + "\n" + e + ": Heuristics.Encrypted.Zip FOUND", 1],
  ["incorrect exit status", (c,e) => cleanVerdict(c) + "\n" + eicarVerdict(e), 0],
  ["scanner failure", (c,e) => cleanVerdict(c) + "\n" + eicarVerdict(e), 2],
];
for (const [name, output, code] of failures) {
  test("offline self-test fails closed: " + name, async () => {
    const paths = [];
    const run = async (_binary, args) => {
      if (args[0] === "--version") return { code: 0, output: freshVersion() };
      paths.push(...args.slice(3));
      return { code, output: output(...paths) };
    };
    await assert.rejects(runOfflineScannerSelftest(run),
      /Synthetic antivirus detection|ClamAV could not inspect|incomplete or invalid result/);
    assert.equal(paths.length, 2);
    for (const path of paths) await assert.rejects(access(path), /ENOENT/);
  });
}

test("offline self-test refuses unavailable signatures before creating files", async () => {
  let calls = 0;
  await assert.rejects(runOfflineScannerSelftest(async () => {
    calls++;
    return { code: 0, output: "ClamAV 1.5.5" };
  }), /signature database version is unavailable/);
  assert.equal(calls, 1);
});

test("explicit signature directory is shared by the version check and one scan", async () => {
  const directory = "/data/data/com.termux/files/usr/var/lib/clamav";
  const paths = [];
  let calls = 0;
  const result = await runOfflineScannerSelftest(async (_binary, args) => {
    calls++;
    assert.equal(args[0], "--database=" + directory);
    if (args[1] === "--version") return { code: 0, output: freshVersion() };
    assert.deepEqual(args.slice(1, 4), flags);
    paths.push(...args.slice(4));
    assert.equal(paths.length, 2);
    for (const path of paths) assert.ok((await readFile(path)).length > 0);
    return { code: 1, output: cleanVerdict(paths[0]) + "\n" + eicarVerdict(paths[1]) };
  }, { CLAMAV_DATABASE_DIRECTORY: directory });
  assert.equal(result.ok, true);
  assert.equal(calls, 2);
  for (const path of paths) await assert.rejects(access(path), /ENOENT/);
});

test("invalid database configuration fails before starting ClamAV", async () => {
  let called = false;
  await assert.rejects(runOfflineScannerSelftest(async () => {
    called = true;
  }, { CLAMAV_DATABASE_DIRECTORY: "relative/path" }), /absolute local path/);
  assert.equal(called, false);
});
