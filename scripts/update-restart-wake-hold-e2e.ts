import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import { updateRestartWakeHoldSeconds } from "../src/main/update-restart-wake-hold";

const logger = createOpenBotLogger("update-restart-wake-hold-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/update-restart-wake-hold-e2e");
const SHUTDOWN_DEADLINE_MS = 300_000;
const HELPER_URL = pathToFileURL(resolve(import.meta.dirname, "../src/main/update-restart-wake-hold.ts")).href;

const PARENT_PROGRAM = `
import { holdWakeOverUpdateRestart } from ${JSON.stringify(HELPER_URL)};
const input = JSON.parse(process.argv[1]);
const started = holdWakeOverUpdateRestart({
  platform: input.platform,
  keptAwake: input.keptAwake,
  shutdownDeadlineMs: input.shutdownDeadlineMs,
  command: input.command,
  onError: (error) => {
    console.log(JSON.stringify({ started: true, error: error.code ?? error.message }));
    process.exit(0);
  },
});
if (!started || !input.waitForError) {
  console.log(JSON.stringify({ started, error: null }));
  process.exit(0);
}
`;

interface ParentInput {
  platform: NodeJS.Platform;
  keptAwake: boolean;
  shutdownDeadlineMs: number;
  command: string;
  waitForError: boolean;
}

const ParentOutput = Schema.Struct({ started: Schema.Boolean, error: Schema.NullOr(Schema.String) });
const decodeParentOutput = Schema.decodeUnknownSync(Schema.fromJsonString(ParentOutput));

interface ParentResult {
  started: boolean;
  error: string | null;
  exitCode: number | null;
}

interface Report {
  keptAwakeOnMac?: ParentResult & { args: string[]; outlivesParent: boolean };
  keepAwakeOffOnMac?: ParentResult;
  keptAwakeOnLinux?: ParentResult;
  missingCommand?: ParentResult;
}

function runParent(input: ParentInput): Promise<ParentResult> {
  return new Promise((resolveResult, reject) => {
    const parent = spawn("node", ["--input-type=module", "-e", PARENT_PROGRAM, JSON.stringify(input)], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    let output = "";
    parent.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    parent.once("error", reject);
    parent.once("exit", (exitCode) => {
      const line = output.trim().split("\n").at(-1) ?? "{}";
      resolveResult({ ...decodeParentOutput(line), exitCode });
    });
  });
}

async function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

async function waitFor<T>(read: () => Promise<T | null>, label: string): Promise<T> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const value = await read();
    if (value !== null) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resolveWait) => setImmediate(resolveWait));
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const work = await mkdtemp(join(tmpdir(), "update-restart-wake-hold-"));
  const report: Report = {};
  let holdPid: number | null = null;
  try {
    const record = join(work, "hold.txt");
    const fakeCaffeinate = join(work, "caffeinate");
    await writeFile(
      fakeCaffeinate,
      `#!/bin/sh\necho "$$ $*" > "${record}.tmp"\nmv "${record}.tmp" "${record}"\nexec sleep 60\n`,
    );
    await chmod(fakeCaffeinate, 0o755);

    const held = await runParent({
      platform: "darwin",
      keptAwake: true,
      shutdownDeadlineMs: SHUTDOWN_DEADLINE_MS,
      command: fakeCaffeinate,
      waitForError: false,
    });
    assert.deepEqual(held, { started: true, error: null, exitCode: 0 });
    const line = await waitFor(
      async () => ((await exists(record)) ? (await readFile(record, "utf8")).trim() : null),
      "the hold",
    );
    const [pidText, ...args] = line.split(" ");
    holdPid = Number(pidText);
    assert.equal(
      updateRestartWakeHoldSeconds(SHUTDOWN_DEADLINE_MS),
      420,
      "The hold must outlast the shutdown deadline.",
    );
    assert.deepEqual(args, ["-i", "-s", "-t", String(updateRestartWakeHoldSeconds(SHUTDOWN_DEADLINE_MS))]);
    const outlivesParent = alive(holdPid);
    assert.equal(outlivesParent, true, "The wake hold must keep running after OpenBot exits.");
    const startedHold = holdPid;
    process.kill(startedHold, "SIGTERM");
    await waitFor(async () => (alive(startedHold) ? null : true), "the hold to stop");
    holdPid = null;
    report.keptAwakeOnMac = { ...held, args, outlivesParent };
    await rm(record);

    const notKeptAwake = await runParent({
      platform: "darwin",
      keptAwake: false,
      shutdownDeadlineMs: SHUTDOWN_DEADLINE_MS,
      command: fakeCaffeinate,
      waitForError: false,
    });
    assert.deepEqual(notKeptAwake, { started: false, error: null, exitCode: 0 });
    report.keepAwakeOffOnMac = notKeptAwake;

    const linux = await runParent({
      platform: "linux",
      keptAwake: true,
      shutdownDeadlineMs: SHUTDOWN_DEADLINE_MS,
      command: fakeCaffeinate,
      waitForError: false,
    });
    assert.deepEqual(linux, { started: false, error: null, exitCode: 0 });
    report.keptAwakeOnLinux = linux;

    assert.equal(await exists(record), false, "No hold may start when Keep awake is off or the platform is not macOS.");

    const missing = await runParent({
      platform: "darwin",
      keptAwake: true,
      shutdownDeadlineMs: SHUTDOWN_DEADLINE_MS,
      command: join(work, "missing-caffeinate"),
      waitForError: true,
    });
    assert.deepEqual(missing, { started: true, error: "ENOENT", exitCode: 0 });
    report.missingCommand = missing;

    await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: true, ...report }, null, 2)}\n`);
    logger.info(`Update restart wake hold E2E passed. Report: ${join(OUT, "report.json")}`);
  } finally {
    if (holdPid !== null && alive(holdPid)) process.kill(holdPid, "SIGTERM");
    await rm(work, { recursive: true, force: true });
  }
}

await main();
