import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { AcpAgentClient } from "../src/backend/acp-client";
import { OPENCODE_ACP_FLAVOR } from "../src/backend/acp-flavor-opencode";
import { type AgentClient, ProviderTurnActiveError } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-background-turn-e2e");
const WAIT_MS = 60_000;
const HELD_READ_MS = 1_000;
const HELD_STALL_MS = 3_000;

interface Event {
  method: string;
  turnId: string | null;
  unprompted: boolean;
  status: string | null;
  item: {
    id: string | null;
    type: string | null;
    phase: string | null;
    text: string | null;
    status: string | null;
  } | null;
  subagents: string[] | null;
}

interface Report {
  passed: boolean;
  events: Record<string, Event[]>;
  heldRead: { reply: string; elapsedMs: number } | null;
  heldReopen: { failure: string; elapsedMs: number } | null;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-background-turn-e2e-"));
const release = join(root, "release");
const log = join(root, "fake.jsonl");
const report: Report = { passed: false, events: {}, heldRead: null, heldReopen: null };
const clients: AgentClient[] = [];

function record(client: AgentClient, thread: string) {
  const events: Event[] = [];
  report.events[thread] = events;
  const waiters = new Set<() => void>();
  client.on("notification", (notification: AppServerNotification) => {
    const params = notification.params;
    if (getString(params, "threadId") !== thread) return;
    const turn = getRecord(params, "turn");
    const item = isRecord(params) && isRecord(params.item) ? params.item : null;
    events.push({
      method: notification.method,
      turnId: getString(params, "turnId") ?? getString(turn, "id"),
      unprompted: isRecord(params) && params.unprompted === true,
      status: getString(turn, "status"),
      item: item && {
        id: getString(item, "id"),
        type: getString(item, "type"),
        phase: getString(item, "phase"),
        text: getString(item, "text"),
        status: getString(item, "status"),
      },
      subagents:
        isRecord(params) && Array.isArray(params.subagents)
          ? params.subagents.map((subagent) => getString(subagent, "status") ?? "")
          : null,
    });
    for (const waiter of waiters) waiter();
  });
  const until = (label: string, find: (event: Event) => boolean): Promise<Event> =>
    new Promise((found, fail) => {
      const check = () => {
        const event = events.find(find);
        if (!event) return;
        waiters.delete(check);
        clearTimeout(timer);
        found(event);
      };
      const timer = setTimeout(() => {
        waiters.delete(check);
        fail(new Error(`Timed out waiting for ${label}.`));
      }, WAIT_MS);
      waiters.add(check);
      check();
    });
  const items = (turnId: string) =>
    events
      .filter((event) => event.method === "item/completed" && event.turnId === turnId && event.item)
      .map((event) => event.item);
  return { events, until, items };
}

function lastTurnId(events: readonly Event[]): string {
  const started = events.filter((event) => event.method === "turn/started").at(-1);
  assert.ok(started?.turnId, "A turn started.");
  return started.turnId;
}

function causes(error: unknown): unknown[] {
  const chain: unknown[] = [];
  for (
    let current = error;
    current !== undefined && chain.length < 8;
    current = isRecord(current) ? current.cause : undefined
  )
    chain.push(current);
  return chain;
}

async function loadedAfterEnd(session: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const entries = await readJsonl<{ event: string; session: string }>(log);
    const ended = entries.findIndex((entry) => entry.event === "background-ended" && entry.session === session);
    if (ended >= 0 && entries.slice(ended).some((entry) => entry.event === "load" && entry.session === session)) return;
    if (Date.now() > deadline) throw new Error("The fake did not reload the session after the background turn ended.");
    await new Promise((next) => setTimeout(next, 200));
  }
}

async function logged(path: string, event: string, session: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const entries = await readJsonl<{ event: string; session: string }>(path);
    if (entries.some((entry) => entry.event === event && entry.session === session)) return;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for the fake to log ${event}.`);
    await new Promise((next) => setTimeout(next, 200));
  }
}

async function heldReadThread(
  name: string,
  workspace: string,
  env: Readonly<Record<string, string>>,
): Promise<{ client: AgentClient; thread: string; log: string }> {
  const executable = join(root, name, "bin", "opencode");
  const heldLog = join(root, `${name}.jsonl`);
  await installFakeAgent(executable, "opencode-background-turn", { FAKE_LOG: heldLog, FAKE_HANG_LOAD: "1", ...env });
  const client = new AcpAgentClient({ executable, version: "2.2.0", source: "managed" }, HELD_READ_MS, {
    provider: "opencode",
    flavor: OPENCODE_ACP_FLAVOR,
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    turnStallMs: HELD_STALL_MS,
  });
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace });
  assert.equal((await runTurn(client, thread, { text: "background" })).status, "completed");
  await logged(heldLog, "load-held", thread);
  return { client, thread, log: heldLog };
}

async function stopWindowlessClient(): Promise<AgentClient> {
  const executable = join(root, "stop-windowless", "bin", "opencode");
  await installFakeAgent(executable, "opencode-background-turn", { FAKE_RELEASE: release, FAKE_LOG: log });
  const client = new AcpAgentClient({ executable, version: "2.2.0", source: "managed" }, 10_000, {
    provider: "opencode",
    flavor: OPENCODE_ACP_FLAVOR,
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    stoppedOutputMs: 0,
  });
  clients.push(client);
  client.start();
  return client;
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  await mkdir(release);
  const executable = join(root, "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-background-turn", { FAKE_RELEASE: release, FAKE_LOG: log });
  const cli: AgentCliInfo = { executable, version: "2.2.0", source: "managed" };
  const client = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();

  const first = await startThread(client, { cwd: workspace });
  const one = record(client, first);
  assert.equal((await runTurn(client, first, { text: "steps" })).status, "completed");
  const stepped = one.items(lastTurnId(one.events));
  assert.deepEqual(
    stepped.filter((item) => item?.type === "agentMessage").map((item) => [item?.phase, item?.text]),
    [
      ["commentary", "I will check the file."],
      ["final_answer", "The file is fine.\n\nNothing to change."],
    ],
    "The text before the tool call is thinking, and the answer keeps the text of both last steps.",
  );

  assert.equal((await runTurn(client, first, { text: "background" })).status, "completed");
  const own = await one.until("the background turn", (event) => event.method === "turn/started" && event.unprompted);
  assert.ok(own.turnId);
  await one.until(
    "the background turn's open tool call",
    (event) => event.turnId === own.turnId && event.method === "item/started" && event.item?.id === "tool_bg_check",
  );
  const refused = await runTurn(client, first, { text: "ping", timeoutMs: WAIT_MS }).then(
    () => null,
    (error: unknown) => error,
  );
  assert.ok(
    causes(refused).some((cause) => cause instanceof ProviderTurnActiveError),
    `A prompt during the agent's own turn fails with ProviderTurnActiveError: ${String(refused)}`,
  );
  await writeFile(join(release, first), "");
  const ended = await one.until(
    "the background turn's end",
    (event) => event.method === "turn/completed" && event.turnId === own.turnId,
  );
  assert.equal(ended.status, "completed");
  assert.deepEqual(
    one.items(own.turnId).map((item) => [item?.type, item?.phase ?? item?.status, item?.text ?? item?.id]),
    [
      ["agentMessage", "commentary", "The subagent is done."],
      ["agentMessage", "commentary", "Checking its file."],
      ["toolCall", "completed", "tool_bg_check"],
      ["agentMessage", "final_answer", "The background task finished: DONE."],
    ],
    "The background turn has its thought, its note, its tool call and its answer, each once.",
  );
  const after = await runTurn(client, first, { text: "ping" });
  assert.equal(after.status, "completed");
  assert.equal(after.reply, "pong");
  assert.equal(
    one.events.filter((event) => event.method === "turn/started" && event.unprompted).length,
    1,
    "The replay after the prompt finds nothing new.",
  );

  const second = await startThread(client, { cwd: workspace });
  const two = record(client, second);
  assert.equal((await runTurn(client, second, { text: "background" })).status, "completed");
  const stopped = await two.until(
    "the second background turn",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  await two.until(
    "the second background turn's open tool call",
    (event) => event.turnId === stopped.turnId && event.method === "item/started" && event.item?.id === "tool_bg_check",
  );
  await runCauseEffect(
    client.request("turn/interrupt", { threadId: second, turnId: stopped.turnId }, (value) => value),
  );
  const interrupted = await two.until(
    "the stopped background turn's end",
    (event) => event.method === "turn/completed" && event.turnId === stopped.turnId,
  );
  assert.equal(interrupted.status, "interrupted");
  await writeFile(join(release, second), "");
  await loadedAfterEnd(second);
  const pong = await runTurn(client, second, { text: "ping" });
  assert.equal(pong.reply, "pong");
  assert.equal(
    two.events.filter((event) => event.method === "turn/started" && event.unprompted).length,
    1,
    "The rest of the stopped turn does not start another turn.",
  );
  assert.ok(
    !two.events.some((event) => event.item?.text === "The background task finished: DONE."),
    "The rest of the stopped turn is not shown.",
  );

  const third = await startThread(client, { cwd: workspace });
  const three = record(client, third);
  assert.equal((await runTurn(client, third, { text: "background shell" })).status, "completed");
  const shell = await three.until(
    "the background shell command's turn",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  await writeFile(join(release, third), "");
  const shellEnded = await three.until(
    "the background shell command's turn end",
    (event) => event.method === "turn/completed" && event.turnId === shell.turnId,
  );
  assert.equal(shellEnded.status, "completed");
  assert.deepEqual(
    three
      .items(shell.turnId ?? "")
      .filter((item) => item?.type === "agentMessage" && item.phase === "final_answer")
      .map((item) => item?.text),
    ["The background task finished: DONE."],
    "The answer after the background shell command shows in the chat.",
  );

  const fourth = await startThread(client, { cwd: workspace });
  const four = record(client, fourth);
  assert.equal((await runTurn(client, fourth, { text: "child" })).status, "completed");
  await four.until("the running background subagent", (event) => event.subagents?.[0] === "running");
  await four.until("the background subagent's end", (event) => event.subagents?.[0] === "completed");
  assert.equal(
    client.canReleaseProcess?.(),
    false,
    "The idle release keeps the process while the background watch runs, also after the subagent record ends.",
  );
  const answer = await four.until(
    "the turn after the background subagent",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  await writeFile(join(release, fourth), "");
  const answered = await four.until(
    "the end of the turn after the background subagent",
    (event) => event.method === "turn/completed" && event.turnId === answer.turnId,
  );
  assert.equal(answered.status, "completed");
  assert.deepEqual(
    four
      .items(answer.turnId ?? "")
      .filter((item) => item?.type === "agentMessage" && item.phase === "final_answer")
      .map((item) => item?.text),
    ["The background task finished: DONE."],
    "The answer after the background subagent shows in the chat.",
  );
  const fifth = await startThread(client, { cwd: workspace });
  const five = record(client, fifth);
  assert.equal((await runTurn(client, fifth, { text: "background shell tagged" })).status, "completed");
  const tagged = await five.until(
    "the tagged background turn",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  await writeFile(join(release, fifth), "");
  const taggedEnded = await five.until(
    "the tagged background turn end",
    (event) => event.method === "turn/completed" && event.turnId === tagged.turnId,
  );
  assert.equal(taggedEnded.status, "completed");
  const taggedItems = five.items(tagged.turnId ?? "").filter((item) => item?.type === "agentMessage");
  assert.deepEqual(
    taggedItems.filter((item) => item?.phase === "final_answer").map((item) => item?.text),
    ["The background task finished: DONE."],
    "A background answer that grows across loads moves its leading thinking block.",
  );
  assert.ok(
    taggedItems.some((item) => item?.phase === "commentary" && item.text === "The task is done."),
    "The leading thinking block of a background answer is a thought.",
  );

  const sixth = await startThread(client, { cwd: workspace });
  const six = record(client, sixth);
  assert.equal((await runTurn(client, sixth, { text: "image" })).status, "completed");
  const image = await six.until(
    "the turn after the background image job",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  await writeFile(join(release, sixth), "");
  const imageEnded = await six.until(
    "the end of the turn after the background image job",
    (event) => event.method === "turn/completed" && event.turnId === image.turnId,
  );
  assert.equal(imageEnded.status, "completed");
  assert.deepEqual(
    six
      .items(image.turnId ?? "")
      .filter((item) => item?.type === "agentMessage" && item.phase === "final_answer")
      .map((item) => item?.text),
    ["The background task finished: DONE."],
    "The answer after a background image job shows in the chat.",
  );

  const stopping = await stopWindowlessClient();
  const seventh = await startThread(stopping, { cwd: workspace });
  const seven = record(stopping, seventh);
  const started = await runCauseEffect(
    stopping.request(
      "turn/start",
      { threadId: seventh, input: [{ type: "text", text: "hold", text_elements: [] }] },
      (value) => value,
    ),
  );
  const heldTurnId = getString(getRecord(started, "turn"), "id");
  assert.ok(heldTurnId, "The held turn has an id.");
  await seven.until(
    "the background command of the held turn",
    (event) => event.turnId === heldTurnId && event.method === "item/completed" && event.item?.id === "msg_1_task",
  );
  await runCauseEffect(stopping.request("turn/interrupt", { threadId: seventh, turnId: heldTurnId }, (value) => value));
  const heldEnded = await seven.until(
    "the stopped held turn's end",
    (event) => event.method === "turn/completed" && event.turnId === heldTurnId,
  );
  assert.equal(heldEnded.status, "interrupted");
  await writeFile(join(release, `${seventh}.start`), "");
  await writeFile(join(release, seventh), "");
  await loadedAfterEnd(seventh);
  assert.equal(
    seven.events.filter((event) => event.method === "turn/started" && event.unprompted).length,
    0,
    "A background result after Stop does not start a turn in the stopped chat, also with no stop window.",
  );
  assert.ok(
    !seven.events.some((event) => event.item?.text === "The background task finished: DONE."),
    "A background result after Stop is not shown.",
  );
  const afterStop = await runTurn(stopping, seventh, { text: "ping" });
  assert.equal(afterStop.reply, "pong", "The next message after Stop runs and shows its answer.");
  assert.equal(
    seven.events.filter((event) => event.method === "turn/started" && event.unprompted).length,
    0,
    "The next message does not bring back the hidden background result.",
  );

  const held = await heldReadThread("held-read", workspace, {});
  const heldStart = Date.now();
  const reopened = await runTurn(held.client, held.thread, { text: "ping", timeoutMs: WAIT_MS });
  report.heldRead = { reply: reopened.reply, elapsedMs: Date.now() - heldStart };
  assert.equal(reopened.status, "completed");
  assert.equal(
    reopened.reply,
    "pong",
    "A message after a background read that never ends opens the chat again and runs.",
  );
  assert.ok(
    (await readJsonl<{ event: string; session: string }>(held.log)).some(
      (entry) => entry.event === "resume" && entry.session === held.thread,
    ),
    "OpenBot opens the chat again before it sends the message.",
  );

  const stuck = await heldReadThread("held-reopen", workspace, { FAKE_HANG_RESUME: "1" });
  const stuckStart = Date.now();
  const failure = await runTurn(stuck.client, stuck.thread, { text: "ping", timeoutMs: WAIT_MS }).then(
    () => null,
    (error: unknown) => error,
  );
  report.heldReopen = { failure: String(failure), elapsedMs: Date.now() - stuckStart };
  const failureTexts = [
    sourceText("error.provider.acpSessionOpenTimedOut", { provider: "OpenCode" }),
    sourceText("error.provider.acpUnresponsive", { provider: "OpenCode" }),
  ];
  assert.ok(
    causes(failure).some((cause) =>
      failureTexts.some((text) => (cause instanceof Error ? cause.message : String(cause)).includes(text)),
    ),
    `A message fails with a clear text when the chat also does not open again: ${String(failure)}`,
  );
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`PASS opencode-background-turn-e2e: ${join(OUT, "report.json")}\n`);
