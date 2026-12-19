import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { AGENT_PROCESS_VARIABLE, readCgroupRoot, readLinuxMemory, ServerMemory } from "../src/main/server-memory";

const NAME = "server-agent-cgroup-e2e";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const SELF = join(ROOT, "scripts", `${NAME}.ts`);
const LAUNCHER = join(ROOT, "scripts", "hosting", "openbot-hosted-server");
const LAUNCHER_FUNCTIONS = [
  "service_openbot",
  "service_cgroup",
  "meminfo_bytes",
  "write_memory_limits",
  "follow_memory_limits",
  "split_service_cgroup",
];
const UNIT = "openbot";
const UNIT_MEMORY_MAX = 2 * 1024 * 1024 * 1024;
const UNIT_START_MEMORY_MAX = 1.5 * 1024 * 1024 * 1024;
const DEADLINE_MS = 10_000;
const HOG_DEADLINE_MS = 60_000;
const HOG_LIMIT_BYTES = 3 * 1024 * 1024 * 1024;
const POLL_MS = 50;
const logger = createOpenBotLogger(NAME);

const Probe = Schema.Struct({
  ownCgroup: Schema.String,
  cgroupRoot: Schema.NullOr(Schema.String),
  memory: Schema.Struct({ unit: Schema.String, total: Schema.Number }),
  markedBefore: Schema.String,
  markedAfter: Schema.String,
  unmarkedAfter: Schema.String,
  childOfMarked: Schema.String,
  errors: Schema.Array(Schema.String),
  agentLimits: Schema.Record(Schema.String, Schema.NullOr(Schema.String)),
  mainLimits: Schema.Record(Schema.String, Schema.NullOr(Schema.String)),
  hog: Schema.NullOr(
    Schema.Struct({
      cgroup: Schema.String,
      signal: Schema.NullOr(Schema.String),
      oomKills: Schema.Number,
      shortageBefore: Schema.Boolean,
      shortageAfter: Schema.Boolean,
    }),
  ),
});
type Probe = typeof Probe.Type;
const decodeProbe = Schema.decodeUnknownSync(Schema.fromJsonString(Probe));

function readProbe(directory: string): Probe {
  return decodeProbe(readFileSync(join(directory, "probe.json"), "utf8"));
}

function runsOwnProgram(pid: number): boolean {
  try {
    return readlinkSync(`/proc/${pid}/exe`) !== readlinkSync("/proc/self/exe");
  } catch {
    return false;
  }
}

function cgroupOf(pid: number | "self"): string {
  const line = readFileSync(`/proc/${pid}/cgroup`, "utf8")
    .split("\n")
    .find((entry) => entry.startsWith("0::"));
  assert.ok(line, `process ${pid} has no cgroup v2 line`);
  return line.slice(3);
}

async function waitFor<A>(read: () => A | null, label: string): Promise<A> {
  const deadline = Date.now() + DEADLINE_MS;
  for (;;) {
    const value = read();
    if (value !== null) return value;
    assert.ok(Date.now() < deadline, `timed out waiting for ${label}`);
    await delay(POLL_MS);
  }
}

function readOptional(path: string): string | null {
  return existsSync(path) ? readFileSync(path, "utf8").trim() : null;
}

async function probe(directory: string): Promise<Probe> {
  mkdirSync(directory, { recursive: true });
  const trigger = join(directory, "trigger");
  const childFile = join(directory, "child-pid");
  rmSync(trigger, { force: true });
  rmSync(childFile, { force: true });
  const children: ChildProcess[] = [];
  let childPid: number | null = null;
  const marked = spawn(
    "bash",
    [
      "-c",
      'while :; do if [ -e "$1" ]; then sleep 60 & echo $! >"$2"; wait; exit; fi; sleep 0.05; done',
      "marked",
      trigger,
      childFile,
    ],
    { env: { ...process.env, [AGENT_PROCESS_VARIABLE]: "1" }, stdio: "ignore" },
  );
  const unmarked = spawn("sleep", ["60"], { env: { ...process.env, [AGENT_PROCESS_VARIABLE]: "" }, stdio: "ignore" });
  children.push(marked, unmarked);
  try {
    const markedPid = await waitFor(() => marked.pid ?? null, "the marked process");
    const unmarkedPid = await waitFor(() => unmarked.pid ?? null, "the unmarked process");
    await waitFor(() => (runsOwnProgram(markedPid) && runsOwnProgram(unmarkedPid) ? true : null), "the exec of both");
    const markedBefore = cgroupOf(markedPid);
    const errors: string[] = [];
    const memory = new ServerMemory({ hostedPlan: false, onError: (message) => errors.push(message) });
    await Effect.runPromise(memory.tick());
    const markedAfter = cgroupOf(markedPid);
    const unmarkedAfter = cgroupOf(unmarkedPid);
    writeFileSync(trigger, "");
    childPid = await waitFor(() => {
      const text = readOptional(childFile);
      return text ? Number(text) : null;
    }, "the child of the marked process");
    const childOfMarked = cgroupOf(childPid);
    const cgroupRoot = await Effect.runPromise(readCgroupRoot());
    const { sample, unit } = await Effect.runPromise(readLinuxMemory());
    const limits = (child: string, files: string[]) =>
      Object.fromEntries(
        files.map((file) => [file, cgroupRoot === null ? null : readOptional(join(cgroupRoot, child, file))]),
      );
    const agentLimits = limits("agents", ["cpu.weight", "memory.max", "memory.swap.max"]);
    const mainLimits = limits("main", ["cpu.weight", "memory.low"]);
    const hog =
      cgroupRoot !== null && agentLimits["memory.max"] !== null
        ? await runHog(memory, join(cgroupRoot, "agents"), directory, children)
        : null;
    return {
      ownCgroup: cgroupOf("self"),
      cgroupRoot,
      memory: { unit, total: sample.total },
      markedBefore,
      markedAfter,
      unmarkedAfter,
      childOfMarked,
      errors,
      agentLimits,
      mainLimits,
      hog,
    };
  } finally {
    if (childPid !== null) stopProcess(childPid);
    for (const child of children) child.kill("SIGKILL");
  }
}

async function runHog(memory: ServerMemory, agents: string, directory: string, children: ChildProcess[]) {
  const trigger = join(directory, "hog-trigger");
  rmSync(trigger, { force: true });
  const allocate = `const chunks = []; for (let size = 0; size < ${HOG_LIMIT_BYTES}; size += 64 << 20) chunks.push(Buffer.alloc(64 << 20, 1)); setInterval(() => chunks.length, 1000);`;
  const hog = spawn(
    "bash",
    ["-c", 'while [ ! -e "$1" ]; do sleep 0.05; done; exec "$2" -e "$3"', "hog", trigger, process.execPath, allocate],
    { env: { ...process.env, [AGENT_PROCESS_VARIABLE]: "1" }, stdio: "ignore" },
  );
  children.push(hog);
  const hogPid = await waitFor(() => hog.pid ?? null, "the hog process");
  await waitFor(() => (runsOwnProgram(hogPid) ? true : null), "the exec of the hog");
  const exited = new Promise<NodeJS.Signals | null>((resolveExit) =>
    hog.once("exit", (_code, signal) => resolveExit(signal)),
  );
  await Effect.runPromise(memory.tick());
  const shortageBefore = memory.recentShortage();
  const cgroup = cgroupOf(hogPid);
  if (existsSync(join(agents, "memory.swap.max"))) writeFileSync(join(agents, "memory.swap.max"), "0");
  writeFileSync(trigger, "");
  const timeout = new AbortController();
  const signal = await Promise.race([
    exited,
    delay(HOG_DEADLINE_MS, null, { signal: timeout.signal }).catch(() => null),
  ]);
  timeout.abort();
  const shortageAfter = memory.recentShortage();
  const oomKills = Number(/^oom_kill (\d+)$/mu.exec(readFileSync(join(agents, "memory.events"), "utf8"))?.[1] ?? 0);
  return { cgroup, signal, oomKills, shortageBefore, shortageAfter };
}

function stopProcess(pid: number): void {
  try {
    process.kill(pid, "SIGKILL");
  } catch {}
}

function swapTotalBytes(): number {
  const kib = /^SwapTotal:\s+(\d+) kB$/mu.exec(readFileSync("/proc/meminfo", "utf8"))?.[1];
  assert.ok(kib !== undefined, "/proc/meminfo has no SwapTotal");
  return Number(kib) * 1024;
}

function expectedMemoryLimits(memoryMax: number, swap: number) {
  const gib = 1024 * 1024 * 1024;
  const reserve = Math.max(Math.floor((memoryMax * 15) / 100), gib);
  const max = Math.max(memoryMax - reserve, Math.floor(memoryMax / 2));
  return {
    low: String(reserve),
    max: String(max),
    swap: String(Math.max(swap - reserve, Math.floor(swap / 2))),
  };
}

function launcherFunctions(): string {
  const text = readFileSync(LAUNCHER, "utf8");
  return LAUNCHER_FUNCTIONS.map((name) => {
    const start = text.indexOf(`\n${name}() {\n`);
    assert.ok(start >= 0, `the launcher has no ${name} function`);
    const end = text.indexOf("\n}\n", start);
    return text.slice(start + 1, end + 3);
  }).join("\n");
}

function runInPrivateProcessView(args: string[]): void {
  const result = spawnSync("unshare", ["-Urpf", "--mount-proc", process.execPath, SELF, ...args], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, `the probe failed: ${result.stderr}`);
}

async function main(): Promise<void> {
  if (process.argv[2] === "--probe") {
    const directory = process.argv[3];
    assert.ok(directory, "the probe needs an output directory");
    writeFileSync(join(directory, "probe.json"), `${JSON.stringify(await probe(directory), null, 2)}\n`);
    return;
  }
  assert.equal(process.platform, "linux", "this test needs Linux");
  assert.equal(spawnSync("systemctl", ["--user", "is-system-running"]).error, undefined, "systemctl is missing");
  rmSync(OUT, { recursive: true, force: true });
  const desktop = join(OUT, "desktop");
  const server = join(OUT, "server");
  mkdirSync(desktop, { recursive: true });
  mkdirSync(server, { recursive: true });

  runInPrivateProcessView(["--probe", desktop]);
  const desktopProbe = readProbe(desktop);
  assert.equal(desktopProbe.cgroupRoot, `/sys/fs/cgroup${desktopProbe.ownCgroup}`);
  assert.equal(desktopProbe.markedAfter, desktopProbe.markedBefore, "a process moved outside a split unit");

  const unitScript = join(server, "unit.sh");
  writeFileSync(
    unitScript,
    [
      "#!/bin/bash",
      "set -euo pipefail",
      launcherFunctions(),
      "split_service_cgroup",
      'if [ -n "$memory_root" ]; then',
      '  follow_memory_limits "$memory_root" 0.1 &',
      '  started=$(<"$memory_root/agents/memory.max")',
      `  systemctl --user set-property --runtime ${UNIT}.service MemoryMax=${UNIT_MEMORY_MAX}`,
      '  for _ in $(seq 1 100); do [ "$(<"$memory_root/agents/memory.max")" != "$started" ] && break; sleep 0.1; done',
      "fi",
      `exec unshare -Urpf --mount-proc ${JSON.stringify(process.execPath)} ${JSON.stringify(SELF)} --probe ${JSON.stringify(server)}`,
      "",
    ].join("\n"),
  );
  const run = spawnSync(
    "systemd-run",
    [
      "--user",
      `--unit=${UNIT}`,
      "--wait",
      "--collect",
      "--quiet",
      "-p",
      "Delegate=yes",
      "-p",
      `MemoryMax=${UNIT_START_MEMORY_MAX}`,
      "-p",
      `WorkingDirectory=${ROOT}`,
      "-E",
      `PATH=${process.env.PATH ?? ""}`,
      "-E",
      `XDG_RUNTIME_DIR=${process.env.XDG_RUNTIME_DIR ?? ""}`,
      "bash",
      unitScript,
    ],
    { encoding: "utf8" },
  );
  assert.equal(run.status, 0, `the unit failed: ${run.stderr}`);
  const serverProbe = readProbe(server);
  const unitCgroup = serverProbe.ownCgroup.replace(/\/main$/u, "");
  assert.match(serverProbe.ownCgroup, /\/openbot\.service\/main$/u, "main is not in the main child cgroup");
  assert.equal(serverProbe.cgroupRoot, `/sys/fs/cgroup${unitCgroup}`, "the cgroup root is not the unit");
  assert.equal(serverProbe.memory.unit, "limited");
  assert.equal(serverProbe.memory.total, UNIT_MEMORY_MAX, "the memory guard does not read the unit limit");
  assert.equal(serverProbe.markedBefore, serverProbe.ownCgroup);
  assert.equal(serverProbe.markedAfter, `${unitCgroup}/agents`, "the agent process did not move");
  assert.equal(serverProbe.unmarkedAfter, serverProbe.ownCgroup, "a process that is not an agent moved");
  assert.equal(serverProbe.childOfMarked, `${unitCgroup}/agents`, "a new agent child did not start in agents");
  assert.deepEqual(serverProbe.errors, []);
  const memoryDelegated = serverProbe.agentLimits["memory.max"] !== null;
  if (memoryDelegated) {
    const expected = expectedMemoryLimits(UNIT_MEMORY_MAX, swapTotalBytes());
    assert.equal(serverProbe.mainLimits["memory.low"], expected.low, "main has the wrong memory.low");
    assert.equal(serverProbe.agentLimits["memory.max"], expected.max, "agents have the wrong memory.max");
    assert.equal(serverProbe.agentLimits["memory.swap.max"], expected.swap, "agents have the wrong memory.swap.max");
    assert.ok(serverProbe.hog, "the hog did not run");
    assert.equal(serverProbe.hog.cgroup, `${unitCgroup}/agents`, "the hog did not move to agents");
    assert.equal(serverProbe.hog.signal, "SIGKILL", "an agent job with no swap left was not stopped");
    assert.ok(serverProbe.hog.oomKills >= 1, "the agents cgroup has no OOM kill");
    assert.equal(serverProbe.hog.shortageBefore, false, "the memory guard saw a shortage before the hog ran");
    assert.equal(serverProbe.hog.shortageAfter, true, "the memory guard did not see the OOM kill of the hog");
  }
  const cpuDelegated = serverProbe.agentLimits["cpu.weight"] !== null;
  if (cpuDelegated) {
    assert.equal(serverProbe.mainLimits["cpu.weight"], "100");
    assert.equal(serverProbe.agentLimits["cpu.weight"], "20");
  }

  const report = { ok: true, memoryDelegated, cpuDelegated, desktop: desktopProbe, server: serverProbe };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`The server agent cgroup E2E test passed. Report: ${join(OUT, "report.json")}`);
}

await main();
