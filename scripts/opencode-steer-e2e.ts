import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentSteersTurns } from "@openbot/contracts/agent-providers";
import { Effect } from "effect";
import { ModelCatalog } from "../src/backend/agent/model-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-steer-e2e");
const TURN_TIMEOUT_MS = 20_000;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

interface LogEntry {
  event: string;
  sessionId?: string;
  text?: string;
  content?: string[];
}

interface CatalogSteering {
  models: { id: string; steersTurns: boolean }[];
  listedModel: boolean;
  unlistedModel: boolean;
}

interface ShownReply {
  id: string;
  text: string;
  phase: string | null;
  steersBefore: number;
}

interface Report {
  passed: boolean;
  answerAfterSteer?: { status: string | null; replies: ShownReply[] };
  workAfterSteer?: { status: string | null; replies: ShownReply[] };
  steerDuringToolStep?: { status: string | null; replies: ShownReply[] };
  twoSteersDuringToolStep?: { status: string | null; replies: ShownReply[] };
  twoSteers?: { status: string | null; replies: ShownReply[] };
  heldReplyAtSteer?: { status: string | null; replies: ShownReply[] };
  catalog?: { withMethod: CatalogSteering; withoutMethod: CatalogSteering };
  steered?: { turnId: string; reply: string; status: string | null; steering: LogEntry };
  wrongTurn?: { refused: string; requests: number };
  afterTurn?: { refused: string; requests: number };
  promptRequired?: { refused: string; status: string | null; reply: string; cancelSent: boolean };
  withoutMethod?: { refused: string; requests: number; cancelSent: boolean };
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-steer-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

async function open(
  name: string,
  env: Readonly<Record<string, string>>,
  version = "2.3.0",
): Promise<{ client: AgentClient; log: string }> {
  const executable = join(root, name, "bin", "opencode");
  const log = join(root, name, "agent.jsonl");
  await installFakeAgent(executable, "opencode-steer", { FAKE_LOG: log, ...env });
  const client = requireProviderDriver("opencode").createClient(
    { executable, version, source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  return { client, log };
}

async function waitForEntry(log: string, match: (entry: LogEntry) => boolean, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await readJsonl<LogEntry>(log)).some(match)) {
    if (Date.now() > deadline) throw new Error("The fake agent did not log the expected request.");
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

interface RunningTurn {
  id: string;
  done: Promise<{ reply: string; status: string | null }>;
}

async function startWork(client: AgentClient, thread: string, log: string): Promise<RunningTurn> {
  let reply = "";
  let listener: ((notification: AppServerNotification) => void) | undefined;
  const done = new Promise<{ reply: string; status: string | null }>((finish, fail) => {
    const timer = setTimeout(() => fail(new Error("The turn did not complete.")), TURN_TIMEOUT_MS);
    listener = (notification) => {
      if (getString(notification.params, "threadId") !== thread) return;
      if (notification.method === "item/completed" && isRecord(notification.params))
        reply += getString(notification.params.item, "text") ?? "";
      if (notification.method === "turn/completed") {
        clearTimeout(timer);
        if (listener) client.off("notification", listener);
        finish({ reply, status: getString(getRecord(notification.params, "turn"), "status") });
      }
    };
    client.on("notification", listener);
  });
  done.catch(() => undefined);
  const response = await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text: "work", text_elements: [] }] },
      (value) => value,
    ),
  );
  const id = getString(getRecord(response, "turn"), "id");
  if (!id) throw new Error("turn/start answers no turn id.");
  await waitForEntry(log, (entry) => entry.event === "prompt" && entry.text === "work");
  return { id, done };
}

function steer(
  client: AgentClient,
  thread: string,
  turnId: string,
  input: readonly Record<string, string | readonly never[]>[],
): Promise<string | null> {
  return runCauseEffect(
    client.request(
      "turn/steer",
      { threadId: thread, expectedTurnId: turnId, clientUserMessageId: "delivery-1", input },
      (value) => getString(value, "turnId"),
    ),
  );
}

async function refusal(operation: Promise<string | null>): Promise<string> {
  const outcome = await operation.then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  assert.ok(outcome !== null, "The steer must be refused.");
  return outcome;
}

async function catalogSteering(client: AgentClient): Promise<CatalogSteering> {
  const catalog = new ModelCatalog({
    client: () => client,
    isSignedOut: () => false,
    requestTimeoutMs: 10_000,
    recordProviderError: () => undefined,
    startSettingsChanged: () => Effect.void,
  });
  const { models } = await runCauseEffect(catalog.read(client, requireProviderDriver("opencode").catalog, 10_000));
  assert.ok(models.length > 0, "The catalog must list an OpenCode model.");
  return {
    models: models.map((model) => ({ id: model.id, steersTurns: model.steersTurns === true })),
    listedModel: agentSteersTurns({ provider: "opencode", model: models[0]?.id ?? "" }, models),
    unlistedModel: agentSteersTurns({ provider: "opencode", model: "openai/not-listed" }, models),
  };
}

const requests = async (log: string) =>
  (await readJsonl<LogEntry>(log)).filter((entry) => entry.event === "steering").length;

async function steerDuringReply(
  client: AgentClient,
  thread: string,
  log: string,
  messages: readonly string[],
  options: { steerAfterMethod?: string; prompt?: "ask" | "work" } = {},
) {
  const { steerAfterMethod, prompt = "ask" } = options;
  const started = new Map<string, number>();
  const completed: { id: string; text: string; phase: string | null }[] = [];
  const methods = new Set<string>();
  let events = 0;
  let listener: ((notification: AppServerNotification) => void) | undefined;
  const waiting: (() => void)[] = [];
  const replyStarted = (count: number) =>
    new Promise<void>((resolve) => {
      if (started.size >= count) resolve();
      else waiting.push(() => started.size >= count && resolve());
    });
  const methodSeen = (method: string) =>
    new Promise<void>((resolve) => {
      if (methods.has(method)) resolve();
      else waiting.push(() => methods.has(method) && resolve());
    });
  const done = new Promise<string | null>((finish, fail) => {
    const timer = setTimeout(() => fail(new Error("The turn did not complete.")), TURN_TIMEOUT_MS);
    listener = (notification) => {
      if (getString(notification.params, "threadId") !== thread) return;
      events += 1;
      methods.add(notification.method);
      const item = getRecord(notification.params, "item");
      const id = getString(item, "id");
      if (id && getString(item, "type") === "agentMessage") {
        if (notification.method === "item/started" && !started.has(id)) started.set(id, events);
        if (notification.method === "item/completed")
          completed.push({ id, text: getString(item, "text") ?? "", phase: getString(item, "phase") });
      }
      for (const check of waiting) check();
      if (notification.method === "turn/completed") {
        clearTimeout(timer);
        if (listener) client.off("notification", listener);
        finish(getString(getRecord(notification.params, "turn"), "status"));
      }
    };
    client.on("notification", listener);
  });
  done.catch(() => undefined);
  const response = await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text: prompt, text_elements: [] }] },
      (value) => value,
    ),
  );
  const turnId = getString(getRecord(response, "turn"), "id");
  if (!turnId) throw new Error("turn/start answers no turn id.");
  await waitForEntry(log, (entry) => entry.event === "prompt" && entry.text === prompt);
  if (steerAfterMethod)
    await Promise.race([
      methodSeen(steerAfterMethod),
      done.then(() => {
        throw new Error(`The turn ended before ${steerAfterMethod}.`);
      }),
    ]);
  const steerTimes: number[] = [];
  for (const [index, message] of messages.entries()) {
    if (prompt === "ask") await replyStarted(index + 1);
    else if (index > 0) await replyStarted(index);
    steerTimes.push(events);
    await steer(client, thread, turnId, [{ type: "text", text: message, text_elements: [] }]);
  }
  const status = await done;
  const replies = completed.map((reply) => {
    const at = started.get(reply.id) ?? Number.POSITIVE_INFINITY;
    return { ...reply, steersBefore: steerTimes.filter((time) => time < at).length };
  });
  return { status, replies };
}

async function stop(client: AgentClient, thread: string, turn: RunningTurn): Promise<void> {
  await runCauseEffect(client.request("turn/interrupt", { threadId: thread, turnId: turn.id }, (value) => value));
  await turn.done;
}

try {
  const image = join(root, "screen.png");
  await writeFile(image, PNG);

  const { client, log } = await open("native", {});
  const withMethod = await catalogSteering(client);
  assert.equal(withMethod.listedModel, true, "An OpenCode with the request must steer.");
  assert.equal(withMethod.unlistedModel, true, "Each model of an OpenCode with the request must steer.");
  const thread = await startThread(client, { cwd: root });

  const turn = await startWork(client, thread, log);
  const answer = await steer(client, thread, turn.id, [
    { type: "text", text: "use the other branch", text_elements: [] },
    { type: "localImage", path: image },
  ]);
  assert.equal(answer, turn.id);
  const finished = await turn.done;
  const entries = await readJsonl<LogEntry>(log);
  const steering = entries.find((entry) => entry.event === "steering");
  assert.ok(steering, "The steer must send _session/steering.");
  assert.equal(steering.sessionId, thread);
  assert.equal(steering.text, "use the other branch");
  assert.deepEqual(steering.content, ["text", "image"]);
  assert.equal(finished.status, "completed");
  assert.match(finished.reply, /steered: use the other branch/u);
  assert.equal(entries.filter((entry) => entry.event === "prompt").length, 1, "The steer must not send a prompt.");
  assert.ok(!entries.some((entry) => entry.event === "cancel"), "The steer must not cancel the turn.");
  report.steered = { turnId: turn.id, reply: finished.reply, status: finished.status, steering };

  const second = await startWork(client, thread, log);
  const before = await requests(log);
  const wrongTurn = await refusal(steer(client, thread, "another-turn", [{ type: "text", text: "late" }]));
  assert.equal(await requests(log), before);
  report.wrongTurn = { refused: wrongTurn, requests: (await requests(log)) - before };
  await steer(client, thread, second.id, [{ type: "text", text: "end" }]);
  await second.done;

  const ended = await requests(log);
  const afterTurn = await refusal(steer(client, thread, second.id, [{ type: "text", text: "too late" }]));
  assert.equal(await requests(log), ended);
  report.afterTurn = { refused: afterTurn, requests: (await requests(log)) - ended };

  const ids = await open("reply-ids", { FAKE_REPLY_IDS: "1" });
  const idsThread = await startThread(ids.client, { cwd: root });
  const answerAfterSteer = await steerDuringReply(ids.client, idsThread, ids.log, ["what is the answer"]);
  assert.equal(answerAfterSteer.status, "completed");
  assert.deepEqual(
    answerAfterSteer.replies.map(({ text, phase, steersBefore }) => ({ text, phase, steersBefore })),
    [
      { text: "Ready.", phase: "final_answer", steersBefore: 0 },
      { text: "answer: what is the answer", phase: "final_answer", steersBefore: 1 },
    ],
    "The reply open at the steer stays whole, and the answer to the steer is a new reply that starts after it.",
  );
  assert.notEqual(answerAfterSteer.replies[0]?.id, answerAfterSteer.replies[1]?.id);
  report.answerAfterSteer = answerAfterSteer;

  const work = await open("work-after-steer", { FAKE_REPLY_IDS: "1", FAKE_WORK_AFTER_STEER: "1" });
  const workThread = await startThread(work.client, { cwd: root });
  const workAfterSteer = await steerDuringReply(work.client, workThread, work.log, ["switch the branch"]);
  assert.equal(workAfterSteer.status, "completed");
  assert.deepEqual(
    workAfterSteer.replies.map(({ text, phase, steersBefore }) => ({ text, phase, steersBefore })),
    [
      { text: "Ready.", phase: "commentary", steersBefore: 0 },
      { text: "answer: switch the branch", phase: "final_answer", steersBefore: 1 },
      { text: "done", phase: "final_answer", steersBefore: 1 },
    ],
    "When work follows the steer, the reply before it stays a step note, and the answer to the steer still shows as a reply.",
  );
  report.workAfterSteer = workAfterSteer;

  const duringTool = await open("steer-during-tool-step", { FAKE_ANSWER_DURING_TOOL: "1" });
  const duringToolThread = await startThread(duringTool.client, { cwd: root });
  const steerDuringToolStep = await steerDuringReply(
    duringTool.client,
    duringToolThread,
    duringTool.log,
    ["which branch"],
    { prompt: "work" },
  );
  assert.equal(steerDuringToolStep.status, "completed");
  assert.deepEqual(
    steerDuringToolStep.replies.map(({ text, phase, steersBefore }) => ({ text, phase, steersBefore })),
    [
      { text: "answer: which branch", phase: "final_answer", steersBefore: 1 },
      { text: "Checking the build.", phase: "commentary", steersBefore: 1 },
      { text: "done", phase: "final_answer", steersBefore: 1 },
    ],
    "A steer during a tool step gets its answer as a reply, and only the first text after the steer is that answer.",
  );
  report.steerDuringToolStep = steerDuringToolStep;

  const twiceDuringTool = await open("two-steers-during-tool-step", {
    FAKE_ANSWER_DURING_TOOL: "1",
    FAKE_STEERS_PER_TURN: "2",
  });
  const twiceDuringToolThread = await startThread(twiceDuringTool.client, { cwd: root });
  const twoSteersDuringToolStep = await steerDuringReply(
    twiceDuringTool.client,
    twiceDuringToolThread,
    twiceDuringTool.log,
    ["which branch", "which build"],
    { prompt: "work" },
  );
  assert.equal(twoSteersDuringToolStep.status, "completed");
  assert.deepEqual(
    twoSteersDuringToolStep.replies.map(({ text, phase }) => ({ text, phase })),
    [
      { text: "answer: which branch", phase: "final_answer" },
      { text: "answer: which build", phase: "final_answer" },
      { text: "Checking the build.", phase: "commentary" },
      { text: "done", phase: "final_answer" },
    ],
    "A second steer while the first answer is still open keeps that answer as a reply, and the second steer gets its own reply.",
  );
  report.twoSteersDuringToolStep = twoSteersDuringToolStep;

  const twice = await open("two-steers", { FAKE_REPLY_IDS: "1", FAKE_STEERS_PER_TURN: "2" });
  const twiceThread = await startThread(twice.client, { cwd: root });
  const twoSteers = await steerDuringReply(twice.client, twiceThread, twice.log, ["first question", "second question"]);
  assert.equal(twoSteers.status, "completed");
  assert.deepEqual(
    twoSteers.replies.map(({ text, phase, steersBefore }) => ({ text, phase, steersBefore })),
    [
      { text: "Ready.", phase: "final_answer", steersBefore: 0 },
      { text: "answer: first question", phase: "final_answer", steersBefore: 1 },
      { text: "answer: second question", phase: "final_answer", steersBefore: 2 },
    ],
    "Each steer in one turn gets its own reply below it, and each earlier reply completes.",
  );
  report.twoSteers = twoSteers;

  const held = await open("held-reply-at-steer", { FAKE_REPLY_IDS: "1", FAKE_HELD_REPLY: "1" });
  const heldThread = await startThread(held.client, { cwd: root });
  const heldReplyAtSteer = await steerDuringReply(held.client, heldThread, held.log, ["what is the answer"], {
    steerAfterMethod: "thread/tokenUsage/updated",
  });
  assert.equal(heldReplyAtSteer.status, "completed");
  assert.deepEqual(
    heldReplyAtSteer.replies
      .filter(({ id }) => !id.includes(":thought"))
      .map(({ text, phase, steersBefore }) => ({ text, phase, steersBefore })),
    [
      { text: "Before.\n\nReady.", phase: "final_answer", steersBefore: 0 },
      { text: "answer: what is the answer", phase: "final_answer", steersBefore: 1 },
    ],
    "A reply whose thinking block is still open at the steer stays above the steer.",
  );
  report.heldReplyAtSteer = heldReplyAtSteer;

  const idle = await open("prompt-required", { FAKE_NEVER_RUNNING: "1" });
  const idleThread = await startThread(idle.client, { cwd: root });
  const idleTurn = await startWork(idle.client, idleThread, idle.log);
  const promptRequired = await refusal(steer(idle.client, idleThread, idleTurn.id, [{ type: "text", text: "steer" }]));
  const idleFinished = await idleTurn.done;
  const idleCancel = (await readJsonl<LogEntry>(idle.log)).some((entry) => entry.event === "cancel");
  assert.equal(idleFinished.status, "completed");
  assert.match(idleFinished.reply, /done without steering/u);
  assert.equal(idleCancel, false);
  report.promptRequired = {
    refused: promptRequired,
    status: idleFinished.status,
    reply: idleFinished.reply,
    cancelSent: idleCancel,
  };

  const old = await open("without-method", { FAKE_NO_STEERING: "1" }, "2.2.6");
  const withoutMethod = await catalogSteering(old.client);
  assert.equal(withoutMethod.listedModel, false, "An OpenCode without the request must not steer.");
  assert.equal(withoutMethod.unlistedModel, false, "An OpenCode without the request must not steer.");
  report.catalog = { withMethod, withoutMethod };
  const oldThread = await startThread(old.client, { cwd: root });
  const oldTurn = await startWork(old.client, oldThread, old.log);
  const oldRefusal = await refusal(steer(old.client, oldThread, oldTurn.id, [{ type: "text", text: "steer" }]));
  const oldEntries = await readJsonl<LogEntry>(old.log);
  const cancelSent = oldEntries.some((entry) => entry.event === "cancel");
  assert.equal(await requests(old.log), 0, "An OpenCode without the request must not get it.");
  assert.equal(cancelSent, false);
  report.withoutMethod = { refused: oldRefusal, requests: await requests(old.log), cancelSent };
  await stop(old.client, oldThread, oldTurn);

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
