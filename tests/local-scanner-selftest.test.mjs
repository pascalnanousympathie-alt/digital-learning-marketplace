import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { runOfflineScannerSelftest } from "../scripts/local-scanner-selftest.mjs";

function freshVersion() {
  return "ClamAV 1.5.5/28999/" + new Date().toUTCString();
}

test("offline ClamAV self-test scans only generated clean and EICAR fixtures and removes them", async () => {
  const paths = [];
  let invocations = 0;
  const run = async (binary, args) => {
    assert.equal(binary, "clamscan");
    invocations++;
    if (args[0] === "--version") return { code: 0, output: freshVersion() };
    assert.deepEqual(args.slice(0, 3), [
      "--no-summary", "--alert-exceeds-max=yes", "--alert-encrypted=yes"
    ]);
    const path = args[3];
    paths.push(path);
    assert.match(path, /academie-clam-selftest-/);
    const contents = await readFile(path, "utf8");
    if (path.endsWith("clean.txt")) {
      assert.match(contents, /local scanner self-test/);
      return { code: 0, output: path + ": OK" };
    }
    assert.equal(
      contents,
      "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"
    );
    return { code: 1, output: path + ": Eicar-Test-Signature FOUND" };
  };
  const result = await runOfflineScannerSelftest(run);
  assert.equal(result.ok, true);
  assert.equal(result.scannerVersion, "1.5.5");
  assert.match(result.signatureDatabaseVersion, /^28999@/);
  assert.equal(invocations, 3);
  assert.equal(paths.length, 2);
  for (const path of paths) await assert.rejects(access(path), /ENOENT/);
});

test("offline ClamAV self-test fails closed on detected limits and cleans temporary data", async () => {
  let scannedPath;
  const run = async (_binary, args) => {
    if (args[0] === "--version") return { code: 0, output: freshVersion() };
    scannedPath = args[3];
    return { code: 1, output: "media: Heuristics.Limits.Exceeded FOUND" };
  };
  await assert.rejects(runOfflineScannerSelftest(run), /ClamAV could not inspect/);
  assert.ok(scannedPath);
  await assert.rejects(access(scannedPath), /ENOENT/);
});

test("offline ClamAV self-test refuses unavailable signatures before creating files", async () => {
  let calls = 0;
  await assert.rejects(runOfflineScannerSelftest(async () => {
    calls++;
    return { code: 0, output: "ClamAV 1.5.5" };
  }), /signature database version is unavailable/);
  assert.equal(calls, 1);
});

test("local scanner uses the same explicit signature directory for version and both scans", async () => {
  const directory = "/data/data/com.termux/files/usr/var/lib/clamav";
  const files = [];
  let calls = 0;
  const result = await runOfflineScannerSelftest(async (_binary, args) => {
    calls++;
    assert.equal(args[0], "--database=" + directory);
    if (args[1] === "--version") return { code: 0, output: freshVersion() };
    const file = args.at(-1);
    files.push(file);
    assert.equal(args[1], "--no-summary");
    assert.ok((await readFile(file)).length > 0);
    return file.endsWith("clean.txt")
      ? { code: 0, output: file + ": OK" }
      : { code: 1, output: file + ": Eicar-Test-Signature FOUND" };
  }, { CLAMAV_DATABASE_DIRECTORY: directory });
  assert.equal(result.ok, true);
  assert.equal(calls, 3);
  for (const file of files) await assert.rejects(access(file), /ENOENT/);
});

test("invalid database configuration fails before starting ClamAV", async () => {
  let called = false;
  await assert.rejects(runOfflineScannerSelftest(async () => {
    called = true;
  }, { CLAMAV_DATABASE_DIRECTORY: "relative/path" }), /absolute local path/);
  assert.equal(called, false);
});
