/**
 * Offline-only ClamAV smoke test for a local scanner host (including Termux).
 * Generates clean and EICAR synthetic files inside a private temp directory.
 * Never reads seller files, contacts B2/Preview, or claims scan jobs.
 */
import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { clamAvDatabaseArgs, interpretClamAvResult, parseClamAvVersion } from "./private-media-scan-lib.mjs";

const execFileAsync = promisify(execFile);
const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

async function localCommand(command, args, env) {
  try {
    const result = await execFileAsync(command, args, {
      env, killSignal: "SIGKILL", timeout: 120_000, maxBuffer: 65536, encoding: "utf8"
    });
    return { code: 0, output: (result.stdout || "") + "\n" + (result.stderr || "") };
  } catch (error) {
    if (typeof error?.code === "number") {
      return { code: error.code, output: (error.stdout || "") + "\n" + (error.stderr || "") };
    }
    throw new Error("ClamAV executable failed or exceeded its time limit.");
  }
}

export async function runOfflineScannerSelftest(run = localCommand, env = {}) {
  const root = env.SCANNER_LOCAL_TEMP_ROOT || tmpdir();
  const nativeEnv = { LANG:"C", LC_ALL:"C", TZ:"UTC", TMPDIR:root };
  for (const key of ["PATH","HOME","PREFIX"]) if (env[key]) nativeEnv[key]=env[key];
  const databaseArgs = clamAvDatabaseArgs(env);
  const version = await run("clamscan", [...databaseArgs, "--version"], nativeEnv);
  if (version.code !== 0) throw new Error("ClamAV version check failed.");
  const signatures = parseClamAvVersion(version.output.trim());
  const directory = await mkdtemp(join(root, "academie-clam-selftest-"));
  try {
    const clean = join(directory, "clean.txt");
    const eicar = join(directory, "eicar.txt");
    await writeFile(clean, "Académie Numérique local scanner self-test.\n", { mode: 0o600, flag: "wx" });
    await writeFile(eicar, EICAR, { mode: 0o600, flag: "wx" });
    // Load the signature database only once. The aggregate exit status alone
    // is insufficient: require an unambiguous verdict for each fixture.
    const scan = await run("clamscan", [
      ...databaseArgs, "--no-summary", "--alert-exceeds-max=yes", "--alert-encrypted=yes",
      clean, eicar
    ], nativeEnv);
    const verdict = interpretClamAvResult(scan.code, scan.output);
    const lines = String(scan.output || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const eicarVerdicts = lines.filter(line => line.startsWith(eicar + ": "));
    const signature = eicarVerdicts.length === 1
      ? eicarVerdicts[0].slice(eicar.length + 2) : "";
    if (verdict !== "infected" || lines.length !== 2 ||
        lines.filter(line => line === clean + ": OK").length !== 1 ||
        !/^[A-Za-z0-9_.-]+ FOUND$/.test(signature) || !/eicar/i.test(signature)) {
      throw new Error("Synthetic antivirus detection did not match expectation.");
    }
    return { ok: true, ...signatures };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runOfflineScannerSelftest(localCommand, process.env).then(result => {
    console.log("PASS: Local ClamAV synthetic clean/EICAR checks (" + result.scannerVersion + ").");
    console.log("Signature database: " + result.signatureDatabaseVersion);
    console.log("No B2 access, private media, callback, or scanner dispatch was used.");
  }).catch(() => {
    console.error("BLOCKED: Local ClamAV synthetic self-test did not complete successfully.");
    process.exitCode = 1;
  });
}
