import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import type { AgentClient } from "../src/backend/agent-client";
import { AgentStore } from "../src/backend/agent-store";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  BUILT_IN_PROVIDER_DRIVERS,
  NO_PROVIDER_CREDENTIALS,
  requireProviderDriver,
} from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-helper-cleanup-e2e");
const WAIT_MS = 20_000;

interface StartEntry {
  event: string;
  pid: number;
  helper: number;
  unrelated: number;
}

interface StopReport {
  helperOwnGroup: boolean;
  helperAliveAfterStop: boolean;
  unrelatedAliveAfterStop: boolean;
}

interface Report {
  passed: boolean;
  healthyStop?: StopReport;
  stuckStop?: StopReport;
  timedOutStarts?: { starts: number; helpersLeft: number[]; agentsLeft: number[] };
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-helper-cleanup-"));
const report: Report = { passed: false };
const startedPids = new Set<number>();

function procStat(pid: number): string[] | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  } catch {
    return null;
  }
}

function alive(pid: number): boolean {
  if (pid <= 0) return false;
  if (process.platform === "linux") {
    const state = procStat(pid)?.[0];
    return state !== undefined && state !== "Z";
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function ownGroup(pid: number): boolean {
  if (process.platform === "darwin") {
    const group = spawnSync("ps", ["-o", "pgid=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim();
    return Number(group) === pid;
  }
  const fields = procStat(pid);
  return fields !== null && Number(fields[2]) === pid;
}

async function waitFor(label: string, check: () => boolean | Promise<boolean>, timeoutMs = WAIT_MS): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resume) => setTimeout(resume, 50));
  }
}

async function starts(log: string): Promise<StartEntry[]> {
  const entries = (await readJsonl<StartEntry>(log)).filter((entry) => entry.event === "start");
  for (const entry of entries) for (const pid of [entry.pid, entry.helper, entry.unrelated]) startedPids.add(pid);
  return entries;
}

async function fakeOpenCode(name: string, env: Record<string, string>): Promise<{ cli: AgentCliInfo; log: string }> {
  const folder = join(root, name);
  const log = join(folder, "fake.jsonl");
  const executable = join(folder, "runtime", "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-detached-helper", { FAKE_LOG: log, ...env });
  return { cli: { executable, version: "2.4.5", source: "managed" }, log };
}

async function stopScenario(name: string, freeze: boolean): Promise<StopReport> {
  const { cli, log } = await fakeOpenCode(name, { FAKE_UNRELATED_CHILD: "1" });
  const client: AgentClient = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  client.start();
  await waitFor(`${name} to start its helper`, async () => (await starts(log)).length === 1);
  const [started] = await starts(log);
  assert.ok(started && alive(started.helper) && alive(started.unrelated), `${name}: the fake helpers run`);
  const helperOwnGroup = ownGroup(started.helper);
  if (freeze) {
    process.kill(started.helper, "SIGSTOP");
    process.kill(started.pid, "SIGSTOP");
  }
  await runCauseEffect(client.stop());
  await waitFor(`${name} agent process to end`, () => !alive(started.pid));
  const result = {
    helperOwnGroup,
    helperAliveAfterStop: await waitFor(`${name} helper to end`, () => !alive(started.helper), 5_000).then(
      () => false,
      () => true,
    ),
    unrelatedAliveAfterStop: alive(started.unrelated),
  };
  process.kill(started.unrelated, "SIGKILL");
  return result;
}

function runtime(folder: string, executable: string): ProviderRuntime {
  const store = new AgentStore(
    join(folder, "profile"),
    join(folder, "home"),
    new OpenBotDatabase(join(folder, "profile")),
  );
  return new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "opencode"),
    conversation: new ConversationRuntime(
      store,
      () => undefined,
      () => store.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: () => false,
      isProviderAssigned: () => true,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(folder, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: () => undefined,
    requestTimeoutMs: 1_500,
    longStartTimeoutMs: 1_000,
    preferredProvider: "opencode",
    clientFactory: null,
    bundledExecutables: { opencode: executable },
    saveInstalledCliChoice: () => Effect.void,
    credentials: { ...NO_PROVIDER_CREDENTIALS, providerTempDirectory: join(folder, "temp") },
    redactMcp: (text) => text,
  });
}

try {
  for (const [name, folder] of [
    ["HOME", "home"],
    ["XDG_CONFIG_HOME", "config"],
    ["XDG_DATA_HOME", "data"],
    ["XDG_STATE_HOME", "state"],
    ["XDG_CACHE_HOME", "cache"],
  ] as const) {
    process.env[name] = join(root, folder);
    await mkdir(join(root, folder), { recursive: true });
  }

  report.healthyStop = await stopScenario("healthy", false);
  assert.ok(report.healthyStop.helperOwnGroup, "the fake helper leads its own process group, as OpenCode's does");
  assert.equal(report.healthyStop.helperAliveAfterStop, false, "a healthy helper ends with its agent process");
  assert.equal(report.healthyStop.unrelatedAliveAfterStop, true, "a process that is not the helper keeps running");

  report.stuckStop = await stopScenario("stuck", true);
  assert.ok(report.stuckStop.helperOwnGroup);
  assert.equal(report.stuckStop.helperAliveAfterStop, false, "a stuck helper of a stuck agent process is stopped");
  assert.equal(report.stuckStop.unrelatedAliveAfterStop, true, "a process that is not the helper keeps running");

  const { cli, log } = await fakeOpenCode("timed-out-starts", { FAKE_FREEZE_ON_SESSION: "1" });
  const providers = runtime(join(root, "timed-out-starts"), cli.executable);
  try {
    for (let attempt = 0; attempt < 3; attempt += 1)
      await runCauseEffect(providers.ensureProvider("opencode").pipe(Effect.ignore));
  } finally {
    for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  }
  const leftOver = async () => {
    const entries = await starts(log);
    return {
      helpers: entries.filter((entry) => alive(entry.helper)).map((entry) => entry.helper),
      agents: entries.filter((entry) => alive(entry.pid)).map((entry) => entry.pid),
    };
  };
  await waitFor("every timed-out start to end its processes", async () => {
    const left = await leftOver();
    return left.helpers.length === 0 && left.agents.length === 0;
  }).catch(() => undefined);
  const left = await leftOver();
  report.timedOutStarts = { starts: (await starts(log)).length, helpersLeft: left.helpers, agentsLeft: left.agents };
  assert.ok(report.timedOutStarts.starts >= 3, "each request makes a start");
  assert.deepEqual(left.helpers, [], "no helper stays alive after a start that timed out");
  assert.deepEqual(left.agents, [], "no agent process stays alive after a start that timed out");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  for (const pid of startedPids) {
    if (pid <= 0) continue;
    try {
      process.kill(-pid, "SIGKILL");
    } catch {}
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.stderr.write(`${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
