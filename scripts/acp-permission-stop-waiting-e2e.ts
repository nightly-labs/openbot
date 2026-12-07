import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type AppServerNotification,
  type AppServerRequest,
  getRecord,
  getString,
  isRecord,
  PROVIDER_STOPPED_WAITING,
} from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-permission-stop-waiting-e2e");
const WAIT_MS = 15_000;

type Mode = "answer" | "give up" | "cancel" | "cancel at once";

interface LogEntry {
  event: string;
  text?: string;
  outcome?: string;
}

interface Case {
  method: string;
  command: string | null;
  aborted: boolean;
  abortReason: string | null;
  agentOutcome: string | undefined;
  reply: string;
  status: string | null;
}

interface Report {
  passed: boolean;
  cases: Partial<Record<Mode, Case>>;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-permission-stop-waiting-e2e-"));
const report: Report = { passed: false, cases: {} };
const clients: AgentClient[] = [];

function within<T>(promise: Promise<T>, what: string): Promise<T> {
  return new Promise<T>((done, fail) => {
    const timer = setTimeout(() => fail(new Error(`Timed out: ${what}.`)), WAIT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        done(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        fail(error);
      },
    );
  });
}

function nextApproval(client: AgentClient): Promise<AppServerRequest> {
  return new Promise((asked) => {
    const listener = (request: AppServerRequest) => {
      if (!request.method.endsWith("/requestApproval")) return;
      client.off("request", listener);
      asked(request);
    };
    client.on("request", listener);
  });
}

function abortOf(signal: AbortSignal | undefined): Promise<string> {
  if (!signal) return Promise.reject(new Error("The approval request has no signal."));
  if (signal.aborted) return Promise.resolve(String(signal.reason));
  return new Promise((aborted) =>
    signal.addEventListener("abort", () => aborted(String(signal.reason)), { once: true }),
  );
}

function turnEnd(client: AgentClient, thread: string): Promise<{ reply: string; status: string | null }> {
  let reply = "";
  return new Promise((finish) => {
    const listener = (notification: AppServerNotification) => {
      if (getString(notification.params, "threadId") !== thread) return;
      if (notification.method === "item/completed" && isRecord(notification.params))
        reply += getString(notification.params.item, "text") ?? "";
      if (notification.method !== "turn/completed") return;
      client.off("notification", listener);
      finish({ reply, status: getString(getRecord(notification.params, "turn"), "status") });
    };
    client.on("notification", listener);
  });
}

async function runCase(client: AgentClient, thread: string, flags: string, log: string, mode: Mode): Promise<Case> {
  const approval = nextApproval(client);
  const ended = turnEnd(client, thread);
  await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text: mode, text_elements: [] }] },
      (value) => value,
    ),
  );
  const request = await within(approval, `the ${mode} approval card`);
  let aborted = false;
  let abortReason: string | null = null;
  if (mode === "answer") {
    client.respond(request.id, { decision: "accept" });
  } else {
    await writeFile(join(flags, mode), "");
    abortReason = await within(abortOf(request.signal), `the ${mode} card to close`);
    aborted = true;
  }
  const { reply, status } = await within(ended, `the ${mode} turn`);
  const entries = await readJsonl<LogEntry>(log);
  return {
    method: request.method,
    command: getString(request.params, "command"),
    aborted: aborted || request.signal?.aborted === true,
    abortReason,
    agentOutcome: entries.find((entry) => entry.event === "outcome" && entry.text === mode)?.outcome,
    reply,
    status,
  };
}

try {
  const executable = join(root, "bin", "hermes");
  const workspace = join(root, "workspace");
  const flags = join(root, "flags");
  const log = join(root, "agent.jsonl");
  await mkdir(workspace);
  await mkdir(flags);
  await installFakeAgent(executable, "permission-stop-waiting");

  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id: "fakehermes",
      name: "Fake Hermes",
      command: executable,
      args: ["acp"],
      env: [
        { name: "FAKE_LOG", value: log },
        { name: "FAKE_FLAGS", value: flags },
      ],
      usagePrompt: null,
    }),
  );
  const driver = requireProviderDriver("acp");
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(
    cli,
    20_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [], customAgents: () => store.configs() },
    undefined,
  );
  clients.push(client);
  client.start();
  const thread = await startThread(client, { model: "fakehermes/fake", cwd: workspace });

  const answered = await runCase(client, thread, flags, log, "answer");
  assert.equal(answered.method, "item/commandExecution/requestApproval");
  assert.equal(answered.aborted, false, "An answered card must not close by itself.");
  assert.equal(answered.agentOutcome, "allow_once", "The agent must get the user's answer.");
  report.cases.answer = answered;

  const gaveUp = await runCase(client, thread, flags, log, "give up");
  assert.equal(gaveUp.abortReason, PROVIDER_STOPPED_WAITING, "A failed tool step must close its card.");
  assert.equal(gaveUp.agentOutcome, "cancelled");
  assert.equal(gaveUp.status, "completed");
  report.cases["give up"] = gaveUp;

  const cancelled = await runCase(client, thread, flags, log, "cancel");
  assert.equal(cancelled.abortReason, PROVIDER_STOPPED_WAITING, "A cancelled request must close its card.");
  assert.equal(cancelled.agentOutcome, "cancelled");
  assert.equal(cancelled.status, "completed");
  report.cases.cancel = cancelled;

  const shown: AppServerRequest[] = [];
  const watch = (request: AppServerRequest) => {
    if (request.method.endsWith("/requestApproval")) shown.push(request);
  };
  client.on("request", watch);
  const atOnceEnded = turnEnd(client, thread);
  await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text: "cancel at once", text_elements: [] }] },
      (value) => value,
    ),
  );
  const atOnce = await within(atOnceEnded, "the cancel at once turn");
  client.off("request", watch);
  const atOnceOutcome = (await readJsonl<LogEntry>(log)).find(
    (entry) => entry.event === "outcome" && entry.text === "cancel at once",
  )?.outcome;
  assert.equal(atOnceOutcome, "cancelled", "An early cancel must still answer the agent.");
  assert.ok(
    shown.every((request) => request.signal?.aborted === true),
    "An early cancel must not leave a card open.",
  );
  report.cases["cancel at once"] = {
    method: shown[0]?.method ?? "none",
    command: null,
    aborted: shown.every((request) => request.signal?.aborted === true),
    abortReason: shown[0]?.signal?.reason === undefined ? null : String(shown[0].signal.reason),
    agentOutcome: atOnceOutcome,
    reply: atOnce.reply,
    status: atOnce.status,
  };

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
if (!report.passed) process.exitCode = 1;
