import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isMissingProviderSessionError } from "../src/backend/agent/thread-items";
import { type AgentClient, MissingPiSessionError } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-session-loss-e2e");
const MODEL = "fake/model";

interface LogEntry {
  event: "start" | "switch_session" | "set_model" | "prompt" | "exit";
  pid: number;
  sessionFile?: string;
}

interface Report {
  passed: boolean;
  steps: { name: string; result: string }[];
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-session-loss-e2e-"));
const sessions = join(root, "sessions");
const log = join(root, "agent.jsonl");
const refusalFlag = join(root, "refuse-settings");
const report: Report = { passed: false, steps: [] };
const clients: AgentClient[] = [];

async function liveProcess(session: string): Promise<number | null> {
  const entries = await readJsonl<LogEntry>(log);
  const exited = new Set(entries.filter((entry) => entry.event === "exit").map((entry) => entry.pid));
  const owners = entries.filter((entry) => entry.event === "start" && entry.sessionFile === session);
  return owners.map((entry) => entry.pid).find((pid) => !exited.has(pid)) ?? null;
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

async function rejection(operation: Promise<unknown>): Promise<Error> {
  try {
    await operation;
  } catch (error) {
    if (error instanceof Error) return error;
    throw error;
  }
  throw new Error("The operation did not fail.");
}

try {
  const executable = join(root, "bin", "pi");
  await installFakeAgent(executable, "pi-session-loss", {
    FAKE_LOG: log,
    FAKE_SESSIONS: sessions,
    FAKE_REFUSE_FLAG: refusalFlag,
  });
  const client = requireProviderDriver("pi").createClient({ executable, version: "1.1.0", source: "managed" }, 10_000, {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
  });
  clients.push(client);
  client.start();

  const first = await startThread(client, { cwd: root, model: MODEL });
  const firstTurn = await runTurn(client, first, { model: MODEL, timeoutMs: 20_000 });
  assert.equal(firstTurn.status, "completed");
  assert.ok(existsSync(first), "The first turn saves the session file.");
  const firstPid = await liveProcess(first);
  assert.ok(firstPid, "The first thread has a live process.");
  report.steps.push({ name: "first turn", result: "completed" });

  await writeFile(refusalFlag, "");
  const kept = await rejection(runTurn(client, first, { model: MODEL, timeoutMs: 20_000 }));
  await rm(refusalFlag);
  assert.ok(!(kept instanceof MissingPiSessionError), "A refusal with a saved session file is not a lost session.");
  assert.equal(isMissingProviderSessionError(kept, "pi"), false);
  assert.equal(await liveProcess(first), firstPid, "The thread keeps its process when its session file exists.");
  report.steps.push({ name: "refusal with the session file present", result: String(kept) });

  await rm(sessions, { recursive: true, force: true });
  const lost = await rejection(runTurn(client, first, { model: MODEL, timeoutMs: 20_000 }));
  assert.ok(lost instanceof MissingPiSessionError, `A lost session file is a missing session, not: ${String(lost)}`);
  assert.equal(isMissingProviderSessionError(lost, "pi"), true);
  await waitFor("the process of the lost session to exit", async () =>
    (await liveProcess(first)) === null ? true : null,
  );
  assert.equal(existsSync(first), false, "Closing the lost session does not leave an empty session file.");
  report.steps.push({ name: "turn after the session folder is deleted", result: String(lost) });

  const resumed = await rejection(
    runCauseEffect(client.request("thread/resume", { threadId: first, cwd: root, model: MODEL }, (value) => value)),
  );
  assert.ok(resumed instanceof MissingPiSessionError, `The resume does not reuse the lost process: ${String(resumed)}`);
  report.steps.push({ name: "resume of the lost session", result: String(resumed) });

  const replacement = await startThread(client, { cwd: root, model: MODEL });
  const replacementTurn = await runTurn(client, replacement, { model: MODEL, timeoutMs: 20_000 });
  assert.equal(replacementTurn.status, "completed");
  assert.notEqual(replacement, first);
  report.steps.push({ name: "turn in a new session", result: "completed" });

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
