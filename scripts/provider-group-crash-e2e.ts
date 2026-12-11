import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-group-crash-e2e");
const MODULE = pathToFileURL(resolve(import.meta.dirname, "../src/backend/provider-process-group.ts")).href;
const IGNORES_TERM = "trap '' TERM; while :; do sleep 1; done";
const ENDS_ON_TERM = "sleep 600 & sleep 600 & wait";
const OWNER_SOURCE = [
  "const [modulePath, job, end] = process.argv.slice(1);",
  'const { spawn } = await import("node:child_process");',
  "const { endProcessGroupOnExit } = await import(modulePath);",
  'const child = spawn("/bin/sh", ["-c", job], { detached: true, stdio: "ignore" });',
  "endProcessGroupOnExit(child);",
  "process.stdout.write(child.pid + '\\n');",
  'if (end === "exit") setTimeout(() => process.exit(0), 500);',
  "else setInterval(() => {}, 60000);",
].join("\n");

type OwnerEnd = "crash" | "exit";

function groupAlive(pgid: number): boolean {
  const text = execFileSync("ps", ["-A", "-o", "pgid=,stat="], { encoding: "utf8" });
  return text.split("\n").some((line) => {
    const [group, state] = line.trim().split(/\s+/);
    return Number(group) === pgid && state !== undefined && !state.startsWith("Z");
  });
}

function watcherOf(ownerPid: number): number | null {
  const text = execFileSync("ps", ["-A", "-ww", "-o", "pid=,ppid=,command="], { encoding: "utf8" });
  for (const line of text.split("\n")) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (match?.[3]?.includes("openbot-group-watch") && Number(match[2]) === ownerPid) return Number(match[1]);
  }
  return null;
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitUntil(check: () => boolean, limitMs: number): Promise<number> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > limitMs) return -1;
    await new Promise((done) => setTimeout(done, 100));
  }
  return Date.now() - started;
}

async function startOwner(job: string, end: OwnerEnd): Promise<{ ownerPid: number; pgid: number }> {
  const owner = spawn("node", ["--input-type=module", "-e", OWNER_SOURCE, MODULE, job, end], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  const lines = createInterface({ input: owner.stdout });
  const first: string = await new Promise((done) => lines.once("line", done));
  lines.close();
  const pgid = Number(first);
  assert.ok(owner.pid && pgid, "the owner started a process group");
  assert.ok(groupAlive(pgid), "the process group runs before the owner ends");
  return { ownerPid: owner.pid, pgid };
}

async function crashCase(name: string, job: string) {
  const { ownerPid, pgid } = await startOwner(job, "crash");
  process.kill(ownerPid, "SIGKILL");
  const endedAfterMs = await waitUntil(() => !groupAlive(pgid), 20_000);
  assert.notEqual(endedAfterMs, -1, `${name}: the group of a killed owner still runs after 20 s`);
  return { name, endedAfterMs };
}

async function exitCase() {
  const { ownerPid, pgid } = await startOwner(ENDS_ON_TERM, "exit");
  const watcher = watcherOf(ownerPid);
  assert.ok(watcher, "the owner started a crash watcher");
  const groupEndedAfterMs = await waitUntil(() => !groupAlive(pgid), 10_000);
  assert.notEqual(groupEndedAfterMs, -1, "the group of an owner that quit still runs");
  const watcherEndedAfterMs = await waitUntil(() => !processAlive(watcher), 10_000);
  assert.notEqual(watcherEndedAfterMs, -1, "the crash watcher stays after a normal quit");
  return { name: "normal quit", groupEndedAfterMs, watcherEndedAfterMs };
}

async function main() {
  if (process.platform === "win32") {
    process.stdout.write("Skipped: process groups are POSIX only.\n");
    return;
  }
  const results = [
    await crashCase("killed owner, group ends on SIGTERM", ENDS_ON_TERM),
    await crashCase("killed owner, group ignores SIGTERM", IGNORES_TERM),
    await exitCase(),
  ];
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ platform: process.platform, owner: `node ${execFileSync("node", ["--version"], { encoding: "utf8" }).trim()}`, passed: true, results }, null, 2)}\n`,
  );
  process.stdout.write(`${JSON.stringify(results)}\n`);
  process.stdout.write(`Provider group crash E2E passed. Report: ${resolve(OUT, "report.json")}\n`);
}

await main();
