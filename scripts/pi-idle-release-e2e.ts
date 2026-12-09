import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ContextCompaction } from "../src/backend/agent/context-compaction";
import type { AgentClient } from "../src/backend/agent-client";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-idle-release-e2e");

interface LogEntry {
  event: "start" | "switch_session" | "prompt" | "compact" | "exit";
  pid: number;
  cwd: string;
  sessionFile?: string;
  reason?: string;
}

interface Report {
  passed: boolean;
  steps: { name: string; alive: Record<string, number | null> }[];
  resumed?: { pid: number; sessionFile: string };
  compactions: { name: string; sessionFile: string; cwd: string; pid: number }[];
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-idle-e2e-"));
const log = join(root, "agent.jsonl");
const report: Report = { passed: false, steps: [], compactions: [] };
const clients: AgentClient[] = [];

async function processOf(session: string): Promise<number | null> {
  const entries = await readJsonl<LogEntry>(log);
  const exited = new Set(entries.filter((entry) => entry.event === "exit").map((entry) => entry.pid));
  const owners = new Map<number, string>();
  for (const entry of entries) if (entry.sessionFile) owners.set(entry.pid, entry.sessionFile);
  const live = [...owners].filter(([pid, file]) => file === session && !exited.has(pid)).map(([pid]) => pid);
  assert.ok(live.length <= 1, `More than one live process has ${session} open.`);
  return live[0] ?? null;
}

async function waitFor<T>(what: string, ready: () => Promise<T | null>): Promise<T> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const value = await ready();
    if (value !== null) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}.`);
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

async function step(name: string, threads: Record<string, string>): Promise<void> {
  const alive: Record<string, number | null> = {};
  for (const [label, id] of Object.entries(threads)) alive[label] = await processOf(id);
  report.steps.push({ name, alive });
}

async function checkCompaction(executable: string): Promise<void> {
  const userData = join(root, "user-data");
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, join(root, "home"), database);
  let client = startClient();
  const errors: { code: string; message: string }[] = [];
  const compaction = new ContextCompaction({
    store,
    providers: {
      isReady: () => client.running,
      clientFor: () => client,
      clientForAgent: () => client,
      listModels: () => [],
    },
    emitError: (code, error) => errors.push({ code, message: String(error) }),
    scheduleDrain: () => {},
    loadSession: () => Effect.succeed(true),
    rotateSession: () => Effect.die(new Error("A Pi session must compact without replacement.")),
    rotatesSession: () => false,
    isStopping: () => false,
  });

  function startClient(): AgentClient {
    const next = requireProviderDriver("deepseek").createClient(
      { executable, version: "1.4.0", source: "managed" },
      10_000,
      { apiKey: () => null, customProviders: () => [], mcpServers: () => [] },
    );
    clients.push(next);
    next.start();
    return next;
  }

  async function createAgent(name: string): Promise<AgentSummary> {
    const agent = await runCauseEffect(
      store.createAgent({ name, description: "Pi compaction check.", avatarSeed: name.toLowerCase(), avatarHue: null }),
    );
    return runCauseEffect(store.updateAgent({ agentId: agent.id, provider: "deepseek", model: "deepseek-chat" }));
  }

  async function compact(name: string, agent: AgentSummary, sessionFile: string): Promise<LogEntry> {
    const previous = (await readJsonl<LogEntry>(log)).filter((entry) => entry.event === "compact").length;
    compaction.updateBudget(
      sessionFile,
      { tokenUsage: { last: { totalTokens: 620_000 }, modelContextWindow: 700_000 } },
      agent.id,
    );
    assert.ok(compaction.reserve(agent.id, sessionFile), "A full session reserves a background compaction.");
    await runCauseEffect(compaction.request(agent.id, sessionFile));
    assert.deepEqual(errors, [], "Compaction must not fail after the provider releases a session.");
    const entries = (await readJsonl<LogEntry>(log)).filter((entry) => entry.event === "compact");
    assert.equal(entries.length, previous + 1, "Pi receives one compact command.");
    const entry = entries.at(-1);
    assert.ok(entry);
    assert.equal(entry.sessionFile, sessionFile, "Compaction keeps the saved session identity.");
    assert.equal(entry.cwd, await realpath(agent.workspacePath), "Pi runs in this agent's workspace.");
    assert.ok(compaction.mayDrain(agent.id), "Compaction releases the agent's queue.");
    report.compactions.push({ name, sessionFile, cwd: entry.cwd, pid: entry.pid });
    compaction.updateBudget(
      sessionFile,
      { tokenUsage: { last: { totalTokens: 1_000 }, modelContextWindow: 700_000 } },
      agent.id,
    );
    return entry;
  }

  try {
    await runCauseEffect(store.initialize());
    const first = await createAgent("First");
    const firstSession = await startThread(client, { cwd: first.workspacePath });
    const live = await compact("live session", first, firstSession);
    assert.ok(client.releaseIdleThreads);
    await runCauseEffect(client.releaseIdleThreads());
    const released = await compact("idle-released session", first, firstSession);
    assert.notEqual(released.pid, live.pid, "An idle-released session starts a new process.");

    await runCauseEffect(client.stop());
    client.start();
    const restarted = await compact("same client after stop/start", first, firstSession);
    assert.notEqual(restarted.pid, released.pid, "A stopped client starts a new process.");

    await runCauseEffect(client.stop());
    client = startClient();
    const replacement = await compact("new client after provider restart", first, firstSession);
    assert.notEqual(replacement.pid, restarted.pid, "The replacement client resumes the saved session.");

    const second = await createAgent("Second");
    const secondSession = await startThread(client, { cwd: second.workspacePath });
    await runCauseEffect(client.stop());
    client = startClient();
    await compact("first workspace after a shared provider restart", first, firstSession);
    await compact("second workspace after a shared provider restart", second, secondSession);
  } finally {
    compaction.dispose();
    await runCauseEffect(client.stop());
    database.close();
  }
}

try {
  const executable = join(root, "bin", "pi");
  await installFakeAgent(executable, "pi-idle", { FAKE_LOG: log, FAKE_DIR: root });
  const client = requireProviderDriver("deepseek").createClient(
    { executable, version: "1.4.0", source: "managed" },
    10_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [] },
  );
  clients.push(client);
  client.start();

  const first = await startThread(client, { cwd: root });
  const firstTurn = await runTurn(client, first, { timeoutMs: 20_000 });
  assert.equal(firstTurn.status, "completed");
  const firstPid = await processOf(first);
  assert.ok(firstPid, "The first thread has a process after its turn.");
  await step("first thread idle", { first });

  const second = await startThread(client, { cwd: root });
  const secondTurn = await runTurn(client, second, { timeoutMs: 20_000 });
  assert.equal(secondTurn.status, "completed");
  await waitFor("the first thread's process to exit", async () => ((await processOf(first)) === null ? true : null));
  assert.ok(await processOf(second), "The second thread keeps its process.");
  await step("second thread idle", { first, second });

  const resumedTurn = await runTurn(client, first, { timeoutMs: 20_000 });
  assert.equal(resumedTurn.status, "completed");
  const resumedPid = await processOf(first);
  assert.ok(resumedPid && resumedPid !== firstPid, "The next turn starts a new process.");
  const entries = await readJsonl<LogEntry>(log);
  const started = entries.find((entry) => entry.pid === resumedPid && entry.event === "start");
  assert.equal(started?.sessionFile, first, "The new process starts on the same session file.");
  assert.ok(
    !entries.some((entry) => entry.pid === resumedPid && entry.event === "switch_session"),
    "The new process does not replace its session, so Pi extensions start only once.",
  );
  const prompted = entries.find((entry) => entry.pid === resumedPid && entry.event === "prompt");
  assert.equal(prompted?.sessionFile, first, "The prompt goes to the resumed session.");
  report.resumed = { pid: resumedPid, sessionFile: first };
  await waitFor("the second thread's process to exit", async () => ((await processOf(second)) === null ? true : null));
  await step("first thread resumed", { first, second });

  await stopClients(clients);
  await checkCompaction(executable);
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
