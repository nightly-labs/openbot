import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";

const out = resolve(import.meta.dirname, "../.openbot-build/hermes-stop-busy-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-hermes-stop-busy-"));
const logPath = join(root, "hermes.jsonl");

const fixtureSource = String.raw`
const fs = require("node:fs");
const readline = require("node:readline");
const [logPath] = process.argv.slice(2);
const log = (entry) => fs.appendFileSync(logPath, JSON.stringify({ pid: process.pid, ...entry }) + "\n");
const send = (frame) => process.stdout.write(JSON.stringify(frame) + "\n");
let opened = 0;
let hanging = false;
log({ event: "start" });
function handle(message) {
  const reply = (result) => send({ jsonrpc: "2.0", id: message.id, result });
  if (message.method === "initialize")
    return reply({ protocolVersion: 1, agentInfo: { name: "hermes-agent", version: "0.23.1" },
      agentCapabilities: { loadSession: true, promptCapabilities: {} } });
  if (message.method === "session/new") {
    const sessionId = "hermes-" + process.pid + "-" + ++opened;
    log({ event: "session", sessionId });
    return reply({ sessionId });
  }
  if (message.method === "session/load") {
    if (hanging) {
      log({ event: "busy", sessionId: message.params.sessionId });
      return send({ jsonrpc: "2.0", id: message.id,
        error: { code: -32603, message: "Internal error", data: { details: "session_busy" } } });
    }
    log({ event: "load", sessionId: message.params.sessionId });
    return reply({});
  }
  if (message.method === "session/prompt") {
    const text = message.params.prompt.map((block) => block.text ?? "").join("\n");
    if (text.includes("Run the command that hangs.")) {
      hanging = true;
      log({ event: "hang", sessionId: message.params.sessionId });
      return;
    }
    send({ jsonrpc: "2.0", method: "session/update", params: { sessionId: message.params.sessionId,
      update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "OK" } } } });
    log({ event: "answer", sessionId: message.params.sessionId });
    return reply({ stopReason: "end_turn" });
  }
  send({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Fixture does not implement " + message.method } });
}
const lines = readline.createInterface({ input: process.stdin });
lines.on("close", () => process.exit(0));
lines.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) {
    if (message.method === "session/cancel") log({ event: "cancel-ignored", sessionId: message.params.sessionId });
    return;
  }
  handle(message);
});
`;

interface LogEntry {
  pid: number;
  event: "start" | "session" | "busy" | "load" | "hang" | "answer" | "cancel-ignored";
  sessionId?: string;
}

interface Refusal {
  attempt: number;
  error: string;
  secondsAfterStop: number;
  processRunningAfter: boolean;
}

const report: {
  passed: boolean;
  threadId: string | null;
  stoppedStatus: string | null;
  refusals: Refusal[];
  stuckPid: number | null;
  stuckProcessEnded: boolean;
  exitMessage: string | null;
  recoveryPid: number | null;
  recoveryTurnStatus: string | null;
  cleanup: { pid: number; stopped: boolean }[];
  errors: string[];
} = {
  passed: false,
  threadId: null,
  stoppedStatus: null,
  refusals: [],
  stuckPid: null,
  stuckProcessEnded: false,
  exitMessage: null,
  recoveryPid: null,
  recoveryTurnStatus: null,
  cleanup: [],
  errors: [],
};

const shellQuote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

async function readLog(): Promise<LogEntry[]> {
  const content = await readFile(logPath, "utf8").catch(() => "");
  return content
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function running(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (isRecord(error) && error.code === "ESRCH") return false;
    throw error;
  }
}

async function waitFor<T>(label: string, read: () => Promise<T | null> | T | null, deadlineMs: number): Promise<T> {
  const deadline = Date.now() + deadlineMs;
  for (;;) {
    const value = await read();
    if (value !== null) return value;
    if (Date.now() > deadline) throw new Error(`${label}: deadline expired.`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
}

function turnEnd(client: AgentClient, threadId: string, deadlineMs: number): Promise<string> {
  return new Promise((resolveEnd, reject) => {
    const timer = setTimeout(() => {
      client.off("notification", listener);
      reject(new Error("Turn end deadline expired."));
    }, deadlineMs);
    const listener = (event: AppServerNotification) => {
      if (event.method !== "turn/completed" || getString(event.params, "threadId") !== threadId) return;
      clearTimeout(timer);
      client.off("notification", listener);
      resolveEnd((isRecord(event.params) ? getString(event.params.turn, "status") : null) ?? "unknown");
    };
    client.on("notification", listener);
  });
}

async function startTurn(client: AgentClient, threadId: string, model: string, text: string): Promise<void> {
  await runCauseEffect(
    client.request("turn/start", { threadId, model, input: [{ type: "text", text }] }, (value) => value),
  );
}

const model = "hermes/default";
const clients: AgentClient[] = [];
try {
  await writeFile(join(root, "fixture.cjs"), fixtureSource);
  const folder = join(root, "hermes-agent");
  await mkdir(folder);
  const command = join(folder, "hermes");
  const args = [process.execPath, join(root, "fixture.cjs"), logPath];
  await writeFile(command, `#!/bin/sh\nexec ${args.map(shellQuote).join(" ")}\n`);
  await chmod(command, 0o700);
  const startClient = () => {
    const created = requireProviderDriver("acp").createClient(
      { executable: "acp", version: "fixture" },
      20_000,
      {
        apiKey: () => null,
        customProviders: () => [],
        mcpServers: () => [],
        customAgents: () => [{ id: "hermes", name: "hermes", command, args: [], env: [], usagePrompt: null }],
      },
      undefined,
    );
    clients.push(created);
    created.start();
    return created;
  };
  const agentClient = startClient();
  agentClient.once("exit", (error) => {
    report.exitMessage = error.message;
  });

  const opened = await runCauseEffect(agentClient.request("thread/start", { cwd: root, model }, (value) => value));
  const threadId = isRecord(opened) ? getString(opened.thread, "id") : null;
  if (!threadId) throw new Error("thread/start did not return an id.");
  report.threadId = threadId;

  const stopped = turnEnd(agentClient, threadId, 30_000);
  await startTurn(agentClient, threadId, model, "Run the command that hangs.");
  const hang = await waitFor(
    "Hung prompt",
    async () => (await readLog()).find((entry) => entry.event === "hang") ?? null,
    10_000,
  );
  report.stuckPid = hang.pid;
  await runCauseEffect(agentClient.request("turn/interrupt", { threadId }, (value) => value));
  report.stoppedStatus = await stopped;
  const stoppedAt = Date.now();

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    if (attempt === 4) await new Promise((resolveWait) => setTimeout(resolveWait, stoppedAt + 41_000 - Date.now()));
    const busyBefore = (await readLog()).filter((entry) => entry.event === "busy").length;
    const error = await startTurn(agentClient, threadId, model, "Hello again.").then(
      () => "turn started",
      (failure: unknown) => (failure instanceof Error ? `${failure.name}: ${failure.message}` : String(failure)),
    );
    await waitFor(
      "Busy refusal",
      async () => ((await readLog()).filter((entry) => entry.event === "busy").length > busyBefore ? true : null),
      10_000,
    );
    if (attempt === 4) await waitFor("Stuck process end", () => (running(hang.pid) ? null : true), 10_000);
    report.refusals.push({
      attempt,
      error,
      secondsAfterStop: Math.round((Date.now() - stoppedAt) / 1000),
      processRunningAfter: running(hang.pid),
    });
  }
  report.stuckProcessEnded = !running(hang.pid);

  await waitFor("Client exit", () => report.exitMessage, 10_000);
  await runCauseEffect(agentClient.stop());
  const restarted = startClient();
  await runCauseEffect(restarted.request("thread/resume", { threadId, cwd: root, model }, (value) => value));
  const recovered = turnEnd(restarted, threadId, 20_000);
  await startTurn(restarted, threadId, model, "Hello after the restart.");
  report.recoveryTurnStatus = await recovered;
  report.recoveryPid = (await readLog()).find((entry) => entry.event === "answer")?.pid ?? null;
} catch (error) {
  report.errors.push(error instanceof Error ? error.message : String(error));
} finally {
  for (const created of clients) {
    try {
      await runCauseEffect(created.stop());
    } catch (error) {
      report.errors.push(`Client shutdown failed: ${String(error)}`);
    }
  }
  const started = (await readLog()).filter((entry) => entry.event === "start");
  report.cleanup = started.map((entry) => ({ pid: entry.pid, stopped: !running(entry.pid) }));
  const cleaned = report.cleanup.every((child) => child.stopped);
  if (!cleaned) report.errors.push("Owned child cleanup was not confirmed.");
  report.passed =
    report.errors.length === 0 &&
    report.stoppedStatus === "interrupted" &&
    report.refusals.length === 4 &&
    report.refusals.every((refusal) => refusal.error !== "turn started") &&
    report.refusals[0]?.processRunningAfter === true &&
    report.refusals[1]?.processRunningAfter === true &&
    report.refusals[2]?.processRunningAfter === true &&
    report.stuckProcessEnded &&
    report.exitMessage === "hermes did not finish a stopped turn, so OpenBot ended its process." &&
    report.recoveryTurnStatus === "completed" &&
    report.recoveryPid !== null &&
    report.recoveryPid !== report.stuckPid;
  if (cleaned) await rm(root, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `${JSON.stringify({ passed: report.passed, report: join(out, "report.json"), errors: report.errors })}\n`,
  );
  process.exitCode = report.passed ? 0 : 1;
}
