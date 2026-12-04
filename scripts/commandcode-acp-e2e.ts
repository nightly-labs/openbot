// Runs the `commandcode` provider driver over a fake `commandcode acp` (`provider-fakes/agents/commandcode.ts`).
// The fake refuses a second working folder in one process, as Command Code CLI 1.93.6 does (probe on
// 2026-11-30). The driver must therefore start one process for each folder. The script checks:
// - a liveness control: the raw fake refuses the second folder, so a passing router case is not a silent fake;
// - the models of the agent, with the `commandcode/` prefix;
// - a turn in each folder, each in its own process, and a turn in the first folder again;
// - a cancel of a waiting turn, then a turn after it;
// - a restore of the first folder's session in a new router, on a new process.
// Not covered: the sign-in (`commandcode login` is a CLI command, not an ACP method), a missing session
// (the real CLI's error for it is not confirmed), the usage prompt, MCP servers and steering.
// On macOS and Linux the fake is a `#!/bin/sh` script (`provider-fakes/host.ts`). On Windows it is compiled
// with `bun build --compile` first, because Windows cannot start a shell script.
// `bun scripts/commandcode-acp-e2e.ts`. Writes .openbot-build/commandcode-acp-e2e/report.json.
import assert from "node:assert/strict";
import { type ChildProcessWithoutNullStreams, spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import type { AcpParams } from "./provider-fakes/acp-agent";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/commandcode-acp-e2e");
const RAW_MODELS = ["deepseek/deepseek-v4.1-flash", "claude-sonnet-5-5", "moonshotai/Kimi-K3"] as const;
const model = (raw: string) => `commandcode/${raw}`;
const NOT_COVERED = [
  "sign-in (a CLI command)",
  "missing session (error not confirmed)",
  "usage prompt",
  "MCP",
  "steer",
];

interface LogEntry {
  event: string;
  method?: string;
  pid?: number;
  cwd?: string | null;
  sessionId?: string | null;
  text?: string;
}

interface RpcMessage {
  id?: number;
  result?: { sessionId?: string };
  error?: { code?: number; message?: string };
}

interface Report {
  passed: boolean;
  failure?: string;
  liveness?: { folderBRefused: boolean; code: number | null; message: string | null };
  models?: string[];
  turns?: { folderA: string; folderB: string; folderAAgain: string };
  processes?: { folderA: number | undefined; folderB: number | undefined; distinct: boolean };
  cancel?: { status: string | null; cancelSent: boolean; next: string | null };
  resume?: { loaded: boolean; status: string | null };
  notCovered: readonly string[];
}

// On Windows the compiled fake cannot write its log under the user temp folder (EPERM, verified 2026-11-30),
// so the working folder goes in the ignored build folder there.
const ROOT_PARENT = process.platform === "win32" ? resolve(import.meta.dirname, "../.openbot-build") : tmpdir();
await mkdir(ROOT_PARENT, { recursive: true });
const root = await mkdtemp(join(ROOT_PARENT, "commandcode-acp-e2e-"));
const log = join(root, "commandcode.jsonl");
const folderA = join(root, "folder-a");
const folderB = join(root, "folder-b");
const executable = join(root, "bin", process.platform === "win32" ? "commandcode.exe" : "commandcode");
const FAKE_FILE = resolve(import.meta.dirname, "provider-fakes/agents/commandcode.ts");
const report: Report = { passed: false, notCovered: NOT_COVERED };
const clients: AgentClient[] = [];

/** Waits until the fake logs an entry that matches, or fails after `timeoutMs`. */
async function waitForEntry(match: (entry: LogEntry) => boolean, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await readJsonl<LogEntry>(log)).some(match)) {
    if (Date.now() > deadline) throw new Error("The fake agent did not log the expected entry.");
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

/**
 * Writes the fake agent to `path`. On POSIX it is a `#!/bin/sh` executable, as the other provider E2E
 * scripts use. Windows cannot start a shell script, so there the fake is compiled into a program. The
 * spawned agent inherits this process's environment (`acp-connection.ts`), so the log and title are set here.
 */
async function installFake(path: string): Promise<void> {
  if (process.platform !== "win32") {
    await installFakeAgent(path, "commandcode", { FAKE_LOG: log, FAKE_TITLE: "Command Code" });
    return;
  }
  process.env.FAKE_LOG = log;
  process.env.FAKE_TITLE = "Command Code";
  await mkdir(dirname(path), { recursive: true });
  const built = spawnSync(process.execPath, ["build", "--compile", FAKE_FILE, "--outfile", path], { encoding: "utf8" });
  if (built.status !== 0) throw new Error(`bun build --compile failed: ${built.stderr}`);
}

/** The agent's own session id in a routed thread id, `commandcode:<folder tag>:<session>`. */
function sessionOf(thread: string): string | undefined {
  return thread.split(":").at(-1);
}

/**
 * Liveness control: one raw `commandcode acp` process, with no router. It opens a session in folder A,
 * then one in folder B, and returns the error of the second one.
 */
async function rawSecondFolder(): Promise<RpcMessage["error"] | undefined> {
  const child: ChildProcessWithoutNullStreams = spawn(executable, ["acp"], {
    cwd: folderA,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const waiters = new Map<number, (message: RpcMessage) => void>();
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    for (let index = buffer.indexOf("\n"); index >= 0; index = buffer.indexOf("\n")) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      const message: RpcMessage = JSON.parse(line);
      if (message.id === undefined) continue;
      const waiter = waiters.get(message.id);
      if (waiter) {
        waiters.delete(message.id);
        waiter(message);
      }
    }
  });
  child.once("error", (error) => {
    throw new Error(`The fake agent did not start: ${error.message}`);
  });
  let nextId = 0;
  const call = (method: string, params: AcpParams & { protocolVersion?: number }) => {
    const reply = new Promise<RpcMessage>((settle) => {
      nextId += 1;
      waiters.set(nextId, settle);
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: nextId, method, params })}\n`);
    });
    const deadline = new Promise<never>((_, fail) =>
      setTimeout(() => fail(new Error(`The fake agent did not answer ${method} in time.`)), 20_000),
    );
    return Promise.race([reply, deadline]);
  };
  try {
    await call("initialize", { protocolVersion: 1, clientCapabilities: {} });
    const first = await call("session/new", { cwd: folderA, mcpServers: [] });
    assert.ok(first.result?.sessionId, "The raw fake opens a session in the first folder.");
    const second = await call("session/new", { cwd: folderB, mcpServers: [] });
    return second.error;
  } finally {
    child.kill();
  }
}

try {
  await mkdir(folderA, { recursive: true });
  await mkdir(folderB, { recursive: true });
  await installFake(executable);

  // 1. Liveness control.
  const refused = await rawSecondFolder();
  assert.ok(refused, "The raw fake refuses the second folder in one process.");
  assert.equal(refused.code, -32602, "The refusal is the CLI's invalid-params error.");
  report.liveness = { folderBRefused: true, code: refused.code ?? null, message: refused.message ?? null };

  // 2. The driver: models, with the `commandcode/` prefix.
  const driver = requireProviderDriver("commandcode");
  const cli: AgentCliInfo = { executable, version: "1.93.6", source: "system" };
  const open = () => {
    const client = driver.createClient(cli, 20_000, NO_PROVIDER_CREDENTIALS);
    clients.push(client);
    client.start();
    return client;
  };
  let client = open();
  const listed = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse));
  const models = listed.data.flatMap((entry) => entry.model ?? []);
  for (const raw of RAW_MODELS) assert.ok(models.includes(model(raw)), `The agent lists ${raw}.`);
  report.models = models;

  // 3. One turn in each folder. A second folder needs its own process, or its session is refused.
  const threadA = await startThread(client, { cwd: folderA, model: model(RAW_MODELS[1]) });
  const threadB = await startThread(client, { cwd: folderB, model: model(RAW_MODELS[1]) });
  const turnA = await runTurn(client, threadA, { model: model(RAW_MODELS[1]), text: "hello A" });
  assert.equal(turnA.error, null, "The turn in folder A succeeds.");
  assert.equal(turnA.status, "completed", "The turn in folder A completes.");
  assert.match(turnA.reply, /hello A$/, "The reply in folder A reaches the client.");
  const turnB = await runTurn(client, threadB, { model: model(RAW_MODELS[1]), text: "hello B" });
  assert.equal(turnB.error, null, "The turn in folder B succeeds.");
  assert.match(turnB.reply, /hello B$/, "The reply in folder B reaches the client.");
  const turnAAgain = await runTurn(client, threadA, { model: model(RAW_MODELS[1]), text: "again A" });
  assert.equal(turnAAgain.status, "completed", "A turn in folder A again completes.");
  assert.match(turnAAgain.reply, /again A$/, "The second reply in folder A reaches the client.");
  report.turns = { folderA: turnA.reply, folderB: turnB.reply, folderAAgain: turnAAgain.reply };

  // Each folder has its own process: the last `session/new` for each folder names the router's process.
  const entries = await readJsonl<LogEntry>(log);
  const pidOf = (cwd: string) => entries.findLast((entry) => entry.method === "session/new" && entry.cwd === cwd)?.pid;
  const pidA = pidOf(folderA);
  const pidB = pidOf(folderB);
  assert.ok(pidA !== undefined && pidB !== undefined, "Each folder opened a session on a process.");
  assert.notEqual(pidA, pidB, "Folder A and folder B run on different processes.");
  report.processes = { folderA: pidA, folderB: pidB, distinct: pidA !== pidB };

  // 4. Cancel: the waiting turn ends as interrupted, the agent gets session/cancel, and the next turn works.
  const waiting = runTurn(client, threadA, { model: model(RAW_MODELS[1]), text: "wait" });
  await waitForEntry((entry) => entry.event === "prompt" && entry.text?.trim() === "wait");
  await runCauseEffect(client.request("turn/interrupt", { threadId: threadA }, (value) => value));
  const cancelled = await waiting;
  const cancelSent = await waitForEntry((entry) => entry.event === "cancel").then(
    () => true,
    () => false,
  );
  const next = await runTurn(client, threadA, { model: model(RAW_MODELS[1]), text: "after cancel" });
  report.cancel = { status: cancelled.status, cancelSent, next: next.status };
  assert.equal(cancelled.status, "interrupted", "A cancelled turn ends as interrupted.");
  assert.equal(cancelSent, true, "The agent gets session/cancel.");
  assert.equal(next.status, "completed", "A turn after the cancel completes.");

  // 5. Restore: a new router opens folder A again; the agent loads the session on a new process.
  await runCauseEffect(client.stop());
  client = open();
  await runCauseEffect(
    client.request("thread/resume", { threadId: threadA, cwd: folderA, model: model(RAW_MODELS[1]) }, (v) => v),
  );
  const restored = await runTurn(client, threadA, { model: model(RAW_MODELS[1]), text: "after restart" });
  const sessionId = sessionOf(threadA);
  const loaded = (await readJsonl<LogEntry>(log)).some(
    (entry) => (entry.method === "session/load" || entry.method === "session/resume") && entry.sessionId === sessionId,
  );
  report.resume = { loaded, status: restored.status };
  assert.equal(loaded, true, "The new router restores the session.");
  assert.equal(restored.status, "completed", "A turn on the restored session completes.");

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
