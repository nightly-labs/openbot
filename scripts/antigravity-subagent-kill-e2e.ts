import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-subagent-kill-e2e");
const WAIT_MS = 60_000;
const CONTROL_LISTS = 2;

interface Chat {
  name: string;
  client: AgentClient;
  log: string;
  thread: string;
  completed: number;
  listsAtEnd: number;
}

interface ChatResult {
  listsAfterTurn: number;
  holdsProcess: boolean;
  canReleaseProcess: boolean | null;
}

interface Report {
  passed: boolean;
  stopped?: ChatResult;
  liveControl?: ChatResult;
  restarted?: ChatResult;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-subagent-kill-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

async function waitFor(check: () => boolean | Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}.`);
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

const lists = async (log: string) =>
  (await readJsonl<{ event: string }>(log)).filter((entry) => entry.event === "list").length;

async function open(name: string): Promise<Chat> {
  const executable = join(root, name, "bin", "antigravity");
  const log = join(root, name, "agent.jsonl");
  await installFakeAgent(executable, "antigravity-subagent-kill", { FAKE_LOG: log });
  const client = requireProviderDriver("antigravity").createClient(
    { executable, version: "1.5.30", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.on("request", (request) =>
    client.respondError(request.id, { code: -32601, message: `The test does not answer ${request.method}.` }),
  );
  client.start();
  const thread = await startThread(client, { cwd: join(root, name) });
  const chat: Chat = { name, client, log, thread, completed: 0, listsAtEnd: 0 };
  client.on("notification", (notification: AppServerNotification) => {
    if (notification.method === "turn/completed" && getString(notification.params, "threadId") === thread)
      chat.completed += 1;
  });
  return chat;
}

async function send(chat: Chat, text: string): Promise<void> {
  await runCauseEffect(
    chat.client.request(
      "turn/start",
      { threadId: chat.thread, input: [{ type: "text", text, text_elements: [] }] },
      (value) => value,
    ),
  );
}

async function result(chat: Chat): Promise<ChatResult> {
  return {
    listsAfterTurn: (await lists(chat.log)) - chat.listsAtEnd,
    holdsProcess: chat.client.backgroundWorkThreads?.().includes(chat.thread) ?? false,
    canReleaseProcess: chat.client.canReleaseProcess?.() ?? null,
  };
}

try {
  const stopped = await open("stopped");
  const live = await open("live");
  const restarted = await open("restarted");
  await Promise.all([send(stopped, "stop"), send(live, "keep"), send(restarted, "restart")]);
  for (const chat of [stopped, live, restarted]) {
    await waitFor(() => chat.completed === 1, `the ${chat.name} turn completes`);
    chat.listsAtEnd = await lists(chat.log);
  }
  await waitFor(
    async () => (await lists(live.log)) - live.listsAtEnd >= CONTROL_LISTS,
    "the chat with a live subagent checks its session for a wake",
  );
  await waitFor(
    async () => (await lists(restarted.log)) - restarted.listsAtEnd >= CONTROL_LISTS,
    "the chat that started a subagent after the stop checks its session for a wake",
  );
  report.stopped = await result(stopped);
  report.liveControl = await result(live);
  report.restarted = await result(restarted);
  assert.equal(report.stopped.listsAfterTurn, 0, "A chat that stopped all its subagents must not poll for a wake.");
  assert.equal(report.stopped.holdsProcess, false, "A chat that stopped all its subagents must not hold the process.");
  assert.equal(report.stopped.canReleaseProcess, true, "An idle chat with no subagents must let its process close.");
  assert.equal(report.liveControl.holdsProcess, true, "A chat with a live subagent must keep its process.");
  assert.equal(report.liveControl.canReleaseProcess, false, "A chat with a live subagent must keep its process.");
  assert.equal(report.restarted.holdsProcess, true, "A subagent started after the stop must keep its process.");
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
