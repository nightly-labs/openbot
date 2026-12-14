import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../.openbot-build/launch-working-directory-e2e");
const GUARD = resolve(import.meta.dirname, "../src/main/launch-working-directory.ts");

type SpawnResult = { kind: "exit"; code: number | null } | { kind: "error"; code: string | undefined };

interface ChildReport {
  before: SpawnResult;
  outcome: string;
  directory: string | null;
  after: SpawnResult;
}

interface CaseReport extends ChildReport {
  name: string;
}

const CHILD_SOURCE = `
import { spawn } from "node:child_process";
import { leaveUnusableLaunchDirectory } from ${JSON.stringify(GUARD)};

function currentDirectory() {
  try {
    return process.cwd();
  } catch {
    return null;
  }
}

function start() {
  return new Promise((done) => {
    let cwd;
    try {
      cwd = process.cwd();
    } catch {
      done({ kind: "error", code: "ENOENT" });
      return;
    }
    const child = spawn("sh", ["-c", "exit 0"], { cwd, stdio: "ignore" });
    child.once("error", (error) => done({ kind: "error", code: error.code }));
    child.once("exit", (code) => done({ kind: "exit", code }));
  });
}

process.stdin.once("data", async (chunk) => {
  const { home } = JSON.parse(String(chunk));
  const before = await start();
  const outcome = leaveUnusableLaunchDirectory(home);
  const directory = currentDirectory();
  const after = await start();
  process.stdout.write(JSON.stringify({ before, outcome, directory, after }));
  process.exit(0);
});
process.stdout.write("ready\\n");
`;

async function runCase(
  childPath: string,
  launchDirectory: string,
  home: string,
  breakLaunchDirectory: () => Promise<void>,
): Promise<ChildReport> {
  const child = spawn(process.execPath, [childPath], {
    cwd: launchDirectory,
    stdio: ["pipe", "pipe", "inherit"],
  });
  let output = "";
  const ready = new Promise<void>((done) => {
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
      if (output.startsWith("ready\n")) done();
    });
  });
  const exited = new Promise<void>((done) => child.once("exit", () => done()));
  await ready;
  await breakLaunchDirectory();
  child.stdin.write(`${JSON.stringify({ home })}\n`);
  await exited;
  const report: ChildReport = JSON.parse(output.slice("ready\n".length));
  return report;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  if (process.platform === "win32") {
    writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ skipped: "POSIX folder modes only" }, null, 2)}\n`);
    return;
  }
  const root = await mkdtemp(join(tmpdir(), "openbot-launch-cwd-"));
  const cases: CaseReport[] = [];
  try {
    const childPath = join(root, "child.ts");
    await writeFile(childPath, CHILD_SOURCE);
    const home = join(root, "home");
    await mkdir(home);
    const runsAsRoot = process.getuid?.() === 0;

    const open = join(root, "open");
    await mkdir(open);
    const kept = await runCase(childPath, open, home, async () => undefined);
    cases.push({ name: "open launch folder", ...kept });
    assert.deepEqual(kept.before, { kind: "exit", code: 0 });
    assert.equal(kept.outcome, "kept");
    assert.equal(kept.directory, open);
    assert.deepEqual(kept.after, { kind: "exit", code: 0 });

    const removed = join(root, "removed");
    await mkdir(removed);
    const fromRemoved = await runCase(childPath, removed, home, () => rm(removed, { recursive: true }));
    cases.push({ name: "removed launch folder", ...fromRemoved });
    assert.notDeepEqual(fromRemoved.before, { kind: "exit", code: 0 });
    assert.equal(fromRemoved.outcome, "moved-home");
    assert.equal(fromRemoved.directory, home);
    assert.deepEqual(fromRemoved.after, { kind: "exit", code: 0 });

    if (!runsAsRoot) {
      const locked = join(root, "locked");
      await mkdir(locked);
      const fromLocked = await runCase(childPath, locked, home, () => chmod(locked, 0o000));
      cases.push({ name: "launch folder with no access", ...fromLocked });
      assert.deepEqual(fromLocked.before, { kind: "error", code: "EACCES" });
      assert.equal(fromLocked.outcome, "moved-home");
      assert.equal(fromLocked.directory, home);
      assert.deepEqual(fromLocked.after, { kind: "exit", code: 0 });
      await chmod(locked, 0o755);

      const lockedAgain = join(root, "locked-again");
      await mkdir(lockedAgain);
      const noHome = await runCase(childPath, lockedAgain, join(root, "missing-home"), () => chmod(lockedAgain, 0o000));
      cases.push({ name: "no usable folder", ...noHome });
      assert.equal(noHome.outcome, "unusable");
      assert.deepEqual(noHome.after, { kind: "error", code: "EACCES" });
      await chmod(lockedAgain, 0o755);
    }

    writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ runsAsRoot, cases }, null, 2)}\n`);
    process.stdout.write(`Launch working directory E2E passed (${cases.length} cases).\n`);
  } finally {
    await chmod(join(root, "locked"), 0o755).catch(() => undefined);
    await chmod(join(root, "locked-again"), 0o755).catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }
}

await main();
