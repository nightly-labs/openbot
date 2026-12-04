import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect, Exit, Scope } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import type { MessagingActivity } from "../src/backend/messaging/messaging-threads";
import { MessagingThreads } from "../src/backend/messaging/messaging-threads";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-stop-late-output-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-messaging-stop-late-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(home, { recursive: true });
const AUTHOR = "U-requester";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const report: { steps: Step[]; passed: boolean; unverified: string[] } = {
  steps: [],
  passed: false,
  unverified: [
    "The real Slack Web API: the check reads the activity that the Slack poster gets, not a Slack post.",
    "The real Claude process: the check sends the turn events that a stopped Claude query and its later output make.",
  ],
};

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const interrupts: string[] = [];
const activities: MessagingActivity[] = [];
const waiters: { match: (activity: MessagingActivity) => boolean; done: (activity: MessagingActivity) => void }[] = [];

function activityMatching(match: (activity: MessagingActivity) => boolean): Promise<MessagingActivity> {
  const found = activities.find(match);
  if (found) return Promise.resolve(found);
  return new Promise((done) => waiters.push({ match, done }));
}

function originOf(activity: MessagingActivity): string | null {
  return "origin" in activity ? (activity.origin?.platformMessageId ?? null) : null;
}

try {
  await runCauseEffect(store.initialize());
  const agent = await runCauseEffect(
    store.createAgent({ name: "Slack Helper", description: "", avatarSeed: "seed", avatarHue: null }),
  );
  const connection = new MessagingThreads(database, mailbox, {
    schedule: () => {},
    queueChanged: () => {},
    busy: () => false,
    laneBusy: () => false,
    interrupt: (_agentId, turnId) => Effect.sync(() => void interrupts.push(turnId)),
    forgetThread: () => Effect.void,
    ownChat: () => false,
    appendSystemMessage: () => {},
    contextSession: () => null,
    progressUpdates: () => null,
  });
  connection.onActivity((activity) => {
    activities.push(activity);
    for (const waiter of waiters.splice(0))
      if (waiter.match(activity)) waiter.done(activity);
      else waiters.push(waiter);
  });
  const scope = Effect.runSync(Scope.make());
  const slack = connection.store.ensureConnection("slack", "T-stop-e2e", "Workspace");

  const request = async (messageId: string) => {
    const received = await runCauseEffect(
      connection.receive({
        connectionId: slack.connectionId,
        agentId: agent.id,
        platformChannelId: "C-private",
        threadKey: "1700000000.000100",
        isDirect: false,
        title: "#private · thread",
        text: "Summarize the plan.",
        sourcePaths: [],
        origin: { authorId: AUTHOR, authorName: "Requester", platformMessageId: messageId },
        idempotencyKey: `slack:${messageId}`,
      }),
    );
    assert.equal(received.status, "queued");
    if (received.status !== "queued") throw new Error("The request was not queued.");
    return received;
  };

  const runTurn = async (threadId: string, turnId: string, origin: "user" | "unknown") => {
    connection.event({ type: "turn-started", agentId: agent.id, threadId, turnId, origin }, scope);
    return activityMatching((activity) => activity.type === "started" && activity.turnId === turnId);
  };

  const endTurn = async (threadId: string, turnId: string, status: "completed" | "interrupted") => {
    connection.event({ type: "turn-completed", agentId: agent.id, threadId, turnId, status }, scope);
    return activityMatching((activity) => activity.type === "finished" && activity.turnId === turnId);
  };

  const first = await request("1700000000.000200");
  const threadId = first.link.threadId;
  await runCauseEffect(mailbox.markStarting(first.deliveryId));
  await runCauseEffect(mailbox.markRunning(first.deliveryId, "turn-request"));
  const started = await runTurn(threadId, "turn-request", "user");
  assert.equal(originOf(started), "1700000000.000200", "The request turn lost its Slack message.");

  const stopped = await runCauseEffect(connection.stop(first.link.linkId, AUTHOR));
  assert.ok(stopped, "The stop did not find the running request.");
  assert.deepEqual(interrupts, ["turn-request"], "The stop did not interrupt the running turn.");
  await runCauseEffect(mailbox.markTerminal(first.deliveryId, "interrupted"));
  const interrupted = await endTurn(threadId, "turn-request", "interrupted");
  assert.ok(interrupted.type === "finished" && interrupted.status === "interrupted");
  report.steps.push({ name: "stop posts Stopped for the request", passed: true, detail: interrupts });

  const late = await runTurn(threadId, "turn-late-output", "unknown");
  const lateFinished = await endTurn(threadId, "turn-late-output", "completed");
  assert.equal(originOf(late), null, "Output after the stop started a turn that posts in the stopped thread.");
  assert.equal(originOf(lateFinished), null, "Output after the stop posted its answer in the stopped thread.");
  report.steps.push({
    name: "output after the stop posts nothing in the stopped thread",
    passed: true,
    detail: { started: originOf(late), finished: originOf(lateFinished) },
  });

  const second = await request("1700000000.000300");
  await runCauseEffect(mailbox.markStarting(second.deliveryId));
  await runCauseEffect(mailbox.markRunning(second.deliveryId, "turn-new-request"));
  const next = await runTurn(threadId, "turn-new-request", "user");
  assert.equal(originOf(next), "1700000000.000300", "A new request after the stop lost its Slack message.");
  await runCauseEffect(mailbox.markTerminal(second.deliveryId, "completed"));
  await endTurn(threadId, "turn-new-request", "completed");
  const background = await runTurn(threadId, "turn-background-result", "unknown");
  assert.equal(
    originOf(background),
    "1700000000.000300",
    "A background result of a request that was not stopped no longer reaches its thread.",
  );
  assert.ok(background.type === "started" && background.followUp, "The background result is not a follow-up.");
  report.steps.push({
    name: "a new request clears the stop, and its background result still reaches the thread",
    passed: true,
    detail: originOf(background),
  });
  await runCauseEffect(Scope.close(scope, Exit.void));
  report.passed = true;
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Messaging stop late output check passed. Report: ${REPORT}\n`);
