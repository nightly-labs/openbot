import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { WorkflowGraph, WorkflowNode, WorkflowRunDetail } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { MessagingTelegramMention, MessagingTelegramSend } from "../src/backend/messaging/messaging-threads";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { EXTERNAL_EVENT_START } from "../src/backend/webhook-trigger";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-telegram-e2e");
const CONNECTION = "messaging-telegram-e2e";
const CHAT = "-1001234567890";
const DIRECT_CONNECTION = "messaging-telegram-e2e-direct";
const DIRECT_CHAT = "500000002";
const WAIT_MS = 5_000;

interface Report {
  checks: string[];
  sends: { connectionId: string; action: string; threadKey: string | null; messageId: string | null }[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], sends: [], passed: false };
const sends: MessagingTelegramSend[] = [];
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

let answer: "posted" | "hang" = "posted";

const node = (id: string, kind: WorkflowNode["kind"], fields: WorkflowNode["fields"], x: number): WorkflowNode => ({
  id,
  kind,
  at: { x, y: 0 },
  fields,
});
const graphOf = (trigger: WorkflowNode): WorkflowGraph => ({
  nodes: [
    trigger,
    node("reply", "output", { target: "telegram", connectionId: "trigger", action: "reply" }, 300),
    node("react", "output", { target: "telegram", connectionId: "trigger", action: "react", emoji: "👀" }, 300),
  ],
  edges: [
    { id: "to-reply", from: trigger.id, to: "reply", type: "text" },
    { id: "to-react", from: trigger.id, to: "react", type: "text" },
  ],
  strokes: [],
});
const telegramTrigger = node(
  "trigger",
  "trigger",
  { trigger: "telegram", event: "mention", connectionId: CONNECTION, text: "deploy" },
  0,
);
const webhookTrigger = node("trigger", "trigger", { trigger: "webhook" }, 0);

let nextMessage = 4000;
const mentionOf = (text: string, direct = false): MessagingTelegramMention => {
  nextMessage += 1;
  return {
    connectionId: direct ? DIRECT_CONNECTION : CONNECTION,
    chatName: "Nightly",
    chatId: direct ? DIRECT_CHAT : CHAT,
    threadKey: direct ? "dm" : String(nextMessage),
    messageId: String(nextMessage),
    authorId: "500000002",
    authorName: "Bob",
    text,
    direct,
    receivedAt: new Date().toISOString(),
  };
};

const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-telegram-"));
const database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;

async function open() {
  await Effect.runPromise(database.initialize());
  service = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => null,
      turnAnswer: () => null,
      sendHandoff: () => Effect.fail({ cause: new Error("No agent step runs in this test.") }),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.fail({ message: "No model step runs in this test." }),
      notify: () => {},
      connectionOn: (connectionId) =>
        database.connection
          .prepare("SELECT 1 FROM projection_messaging_connections WHERE connection_id = ? AND enabled = 1")
          .get(connectionId) !== undefined,
      post: () => Effect.succeed({ failure: "refused" as const }),
      telegramSend: (connectionId, send) =>
        Effect.suspend(() => {
          sends.push(send);
          report.sends.push({
            connectionId,
            action: send.action,
            threadKey: send.action === "reply" ? send.threadKey : null,
            messageId: send.action === "post" ? null : send.messageId,
          });
          return answer === "hang" ? Effect.never : Effect.succeed({ posted: true as const });
        }),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  return service;
}

async function close() {
  if (service) await Effect.runPromise(service.close());
  service = null;
  database.close();
}

async function workflowWith(workflows: WorkflowsHandle, title: string, graph: WorkflowGraph) {
  const created = await runCauseEffect(workflows.create({ title }));
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId: created.summary.id, baseRevision: created.revision, graph }),
  );
  assert.ok(saved.ok);
  return created.summary.id;
}

async function newestRun(
  workflows: WorkflowsHandle,
  workflowId: string,
  until: (run: WorkflowRunDetail) => boolean,
): Promise<WorkflowRunDetail> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const newest = (await runCauseEffect(workflows.runs({ workflowId, limit: 1 }))).runs[0];
    if (newest && until(newest)) return newest;
    if (Date.now() > deadline) throw new Error(`The run did not reach the state: ${JSON.stringify(newest?.run)}`);
    await new Promise((done) => setImmediate(done));
  }
}
const ended = (detail: WorkflowRunDetail) => detail.run.status !== "running" && detail.run.status !== "stopping";
const stepOf = (detail: WorkflowRunDetail, nodeId: string) => detail.steps.find((step) => step.nodeId === nodeId);

try {
  const workflows = await open();
  const now = new Date().toISOString();
  database.connection
    .prepare(
      `INSERT INTO projection_messaging_connections
         (connection_id, platform, workspace_id, workspace_name, enabled, created_at, updated_at)
       VALUES (?, 'telegram', ?, 'Nightly', 1, ?, ?)`,
    )
    .run(CONNECTION, CHAT, now, now);
  database.connection
    .prepare(
      `INSERT INTO projection_messaging_connections
         (connection_id, platform, workspace_id, workspace_name, enabled, created_at, updated_at)
       VALUES (?, 'telegram', ?, 'Bob', 1, ?, ?)`,
    )
    .run(DIRECT_CONNECTION, DIRECT_CHAT, now, now);

  const deploy = await workflowWith(workflows, "Deploy", graphOf(telegramTrigger));

  check(
    "a message that no trigger matches stays with the agents",
    (await runCauseEffect(workflows.receiveTelegram(mentionOf("hello")))) === "none",
  );

  const first = mentionOf("please deploy now");
  check("a matching message starts a run", (await runCauseEffect(workflows.receiveTelegram(first))) === "started");
  const firstRun = await newestRun(workflows, deploy, ended);
  check(
    "the reaction acts on the message",
    report.sends.some((send) => send.action === "react" && send.messageId === first.messageId),
    report.sends,
  );
  const reply = stepOf(firstRun, "reply");
  check(
    "a reply with only the trigger's event fails and posts nothing",
    reply?.status === "failed" &&
      reply.error === sourceText("error.workflow.githubEventText") &&
      !sends.some((send) => send.action === "reply"),
    reply,
  );
  check(
    "no send carries the trigger's raw event",
    sends.every((send) => send.action === "react" || !send.text.includes(EXTERNAL_EVENT_START)),
  );

  answer = "hang";
  const repeated = mentionOf("deploy again");
  check("a second message starts a run", (await runCauseEffect(workflows.receiveTelegram(repeated))) === "started");
  await newestRun(workflows, deploy, (detail) => detail.run.id !== firstRun.run.id);
  check(
    "the same message again, while its run is open, is not skipped",
    (await runCauseEffect(workflows.receiveTelegram(repeated))) === "started",
  );
  check(
    "another message, while the run is open, is skipped",
    (await runCauseEffect(workflows.receiveTelegram(mentionOf("deploy once more")))) === "skipped",
  );
  check(
    "the repeated message made no second run",
    (await runCauseEffect(workflows.runs({ workflowId: deploy, limit: 10 }))).runs.length === 2,
  );
  answer = "posted";

  const solo = await workflowWith(
    workflows,
    "Solo",
    graphOf(node("trigger", "trigger", { trigger: "telegram", event: "mention", text: "solo" }, 0)),
  );
  const anyText = await workflowWith(
    workflows,
    "Any text",
    graphOf(node("trigger", "trigger", { trigger: "telegram", event: "mention" }, 0)),
  );
  check(
    "a direct message without the trigger text stays with the agents",
    (await runCauseEffect(workflows.receiveTelegram(mentionOf("hello there", true)))) === "none",
  );
  const direct = mentionOf("solo look at this photo", true);
  check(
    "a direct message with the trigger text starts a run",
    (await runCauseEffect(workflows.receiveTelegram(direct))) === "started",
  );
  const directRun = await newestRun(workflows, solo, ended);
  check(
    "the run of a direct message reacts on that message in the direct chat",
    report.sends.some(
      (send) =>
        send.connectionId === DIRECT_CONNECTION && send.action === "react" && send.messageId === direct.messageId,
    ),
    report.sends,
  );
  check(
    "a trigger with no text does not start from a direct message",
    (await runCauseEffect(workflows.runs({ workflowId: anyText, limit: 10 }))).runs.length === 0,
  );
  const directAgain = mentionOf("solo again", true);
  check(
    "a later direct message in the same chat with the trigger text starts a new run",
    (await runCauseEffect(workflows.receiveTelegram(directAgain))) === "started",
  );
  await newestRun(workflows, solo, (detail) => detail.run.id !== directRun.run.id && ended(detail));

  const hook = await workflowWith(workflows, "Hook", graphOf(webhookTrigger));
  const before = sends.length;
  const received = await runCauseEffect(
    workflows.receiveWebhook({
      workflowId: hook,
      nodeId: "trigger",
      event: {
        deliveryId: "delivery-1",
        eventType: "telegram.mention",
        data: { connectionId: CONNECTION, chatId: CHAT, threadKey: first.threadKey, messageId: first.messageId },
        occurredAt: now,
        receivedAt: now,
      },
    }),
  );
  check("the webhook starts a run", received.kind === "started");
  const hookRun = await newestRun(workflows, hook, ended);
  const noMessage = sourceText("error.workflow.telegramNoMessage");
  check(
    "a webhook event shaped as a Telegram message cannot reply or react in Telegram",
    sends.length === before &&
      stepOf(hookRun, "reply")?.error === noMessage &&
      stepOf(hookRun, "react")?.error === noMessage,
    hookRun.steps,
  );

  const posting = await workflowWith(workflows, "Post", {
    nodes: [
      node("manual", "trigger", { trigger: "manual" }, 0),
      node("note", "prompt", { text: "Deploy done." }, 150),
      node("post", "output", { target: "telegram", connectionId: CONNECTION, action: "post" }, 300),
    ],
    edges: [{ id: "to-post", from: "note", to: "post", type: "text" }],
    strokes: [],
  });
  const beforePost = sends.length;
  await runCauseEffect(workflows.startRun({ workflowId: posting, requestId: "post-1" }));
  const postRun = await newestRun(workflows, posting, ended);
  check(
    "a post in a chosen chat needs no trigger message",
    stepOf(postRun, "post")?.status === "done" &&
      sends.slice(beforePost).some((send) => send.action === "post" && send.text === "Deploy done."),
    postRun.steps,
  );

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  await close().catch(() => {});
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${report.checks.length} checks; ${OUT}/report.json\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
}
