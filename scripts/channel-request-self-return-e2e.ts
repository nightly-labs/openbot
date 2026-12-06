import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTask, ChannelTaskState } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { deliveryPromptInput } from "../src/backend/agent/delivery-content";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelRequestReturns } from "../src/backend/channel-request-returns";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-request-self-return-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;
const RETURN_MARK = "This answers your openbot.send_to_channel request.";

interface CaseReport {
  name: string;
  ownerAgentId: string | null;
  state: ChannelTaskState;
  returned: number;
  text?: string;
}

interface Report {
  cases: CaseReport[];
  chatCards?: { incoming: number; outgoing: number };
  promptFraming?: { channelResult: boolean; startTask: boolean };
  otherMemberReturned?: number;
  requeuedAfterRestart?: boolean;
  sideThread?: { queuedInSideThread: number; movedToMainChat: number; leftInSideThread: number };
  failedAgain?: { afterFirst: number; afterContinue: number; afterRestart: number; afterCompleted: number };
  passed: boolean;
  failure?: string;
}
const report: Report = { cases: [], passed: false };

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "xhigh",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});
const lead = agent("agent-lead", "Lead");
const writer = agent("agent-writer", "Writer");
const agents = [lead, writer];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-self-return-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}`);
    await new Promise((done) => setImmediate(done));
  }
}

try {
  await Effect.runPromise(database.initialize());
  const mailbox = new MailboxStore(directory, join(directory, "shared"), database);
  const service = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
    agents: () => agents,
    generate: () => Effect.never,
    schedule: () => {},
    interrupt: () => Effect.void,
    busy: () => false,
    changed: () => {},
    error: (error) => {
      throw error;
    },
  });
  channels = service;
  const openTasks = new Set<string>();
  const returns = new ChannelRequestReturns(service, mailbox, {
    agentExists: (agentId) => agents.some((item) => item.id === agentId),
    taskOpen: (taskId) => openTasks.has(taskId),
    delivered: () => Effect.void,
    error: (error) => {
      throw error;
    },
  });
  const channelId = randomUUID();
  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Team",
          title: "Self return",
          instructions: "",
          members: agents.map((item) => ({ agentId: item.id })),
          leadAgentId: lead.id,
        },
      },
      PERSON,
    ),
  );
  returns.restore();

  const returnsTo = (agentId: string) =>
    mailbox
      .listQueue(agentId)
      .deliveries.filter((delivery) => delivery.replyToMessageId !== null && delivery.text.includes(RETURN_MARK));

  const finish = async (
    name: string,
    requester: AgentSummary,
    recipientAgentIds: string[],
    ownerAgentId: string | null,
    state: ChannelTaskState,
  ): Promise<CaseReport> => {
    const before = returnsTo(requester.id).length;
    const text = `E2E request ${name}`;
    await runCauseEffect(
      service.handoff({
        operationId: randomUUID(),
        channelId,
        senderAgentId: requester.id,
        text,
        recipientAgentIds,
        sourcePaths: [],
      }),
    );
    const task: ChannelTask = await until(
      () => service.store.tasks(channelId).find((item) => item.parentTaskId === null && item.instruction === text),
      `the task of ${name}`,
    );
    const current = service.store.tasks(channelId).find((item) => item.id === task.id) ?? task;
    service.store.update(service.store.get(channelId), {
      tasks: [
        {
          ...current,
          ownerAgentId,
          state,
          revision: current.revision + 1,
          error: state === "completed" ? null : "E2E stop",
        },
      ],
    });
    await Effect.runPromise(returns.reconcile(channelId));
    const added = returnsTo(requester.id).slice(before);
    const entry: CaseReport = {
      name,
      ownerAgentId,
      state,
      returned: added.length,
      ...(added[0] ? { text: added[0].text } : {}),
    };
    report.cases.push(entry);
    return entry;
  };

  const self = await finish("lead names itself, completed", lead, [lead.id], lead.id, "completed");
  assert.equal(self.returned, 1, "A completed task that the requester did itself sent no result.");
  const failed = await finish("lead names itself, failed", lead, [lead.id], lead.id, "failed");
  assert.equal(failed.returned, 1, "A failed task that the requester did itself sent no note.");
  assert.match(failed.text ?? "", /Status: blocked/);
  const paused = await finish("lead names itself, paused", lead, [lead.id], lead.id, "paused");
  assert.equal(paused.returned, 1, "A paused task that the requester did itself sent no note.");
  assert.match(paused.text ?? "", /Status: paused/);
  const unowned = await finish("lead with no owner, completed", lead, [], null, "completed");
  assert.equal(unowned.returned, 1, "A lead request that ended with no owner sent no result.");
  const other = await finish("writer does the lead's request", lead, [writer.id], writer.id, "completed");
  report.otherMemberReturned = other.returned;
  assert.equal(other.returned, 1, "A result from another member stopped coming back.");

  const cards = mailbox
    .conversationMessages(lead.id)
    .filter((message) => message.exchange && message.text.includes(RETURN_MARK));
  report.chatCards = {
    incoming: cards.filter((message) => message.exchange?.direction === "incoming").length,
    outgoing: cards.filter((message) => message.exchange?.direction === "outgoing").length,
  };
  assert.equal(report.chatCards.incoming, 5, "Each returned result needs one card in the chat that asked.");
  assert.equal(report.chatCards.outgoing, 0, "A result that the agent sent to itself also showed as a sent message.");

  const selfDelivery = returnsTo(lead.id).find(
    (delivery) => delivery.sender.kind === "agent" && delivery.sender.agentId === lead.id,
  );
  assert.ok(selfDelivery, "No self-sent result is queued.");
  const prompt = deliveryPromptInput(
    { delivery: selfDelivery, managedAttachments: [] },
    {
      agentNames: new Map(agents.map((item) => [item.id, item.name])),
      snapshot: { agentId: lead.id, threadId: null, activeTurnId: null, revision: 0, messages: [] },
      routineRun: null,
    },
  )
    .map((item) => ("text" in item ? item.text : ""))
    .join("\n");
  report.promptFraming = {
    channelResult: prompt.includes("You did that channel work yourself"),
    startTask: prompt.includes("openbot.start_task"),
  };
  assert.ok(report.promptFraming.channelResult, "The self-sent result is not framed as a channel result.");
  assert.ok(!report.promptFraming.startTask, "The self-sent result is framed as a start_task brief.");
  await Effect.runPromise(mailbox.markStarting(selfDelivery.id));
  report.requeuedAfterRestart = await Effect.runPromise(mailbox.requeueAfterRestart(selfDelivery.id, false));
  assert.ok(report.requeuedAfterRestart, "A restart dropped the self-sent result instead of queuing it again.");

  const sideThreadId = "side-thread-e2e";
  const sideText = "E2E request from a side thread";
  openTasks.add(sideThreadId);
  await runCauseEffect(
    service.handoff({
      operationId: randomUUID(),
      channelId,
      senderAgentId: lead.id,
      text: sideText,
      recipientAgentIds: [lead.id],
      sourcePaths: [],
      senderTaskId: sideThreadId,
    }),
  );
  const sideTask = await until(
    () => service.store.tasks(channelId).find((item) => item.parentTaskId === null && item.instruction === sideText),
    "the task of the side thread request",
  );
  service.store.update(service.store.get(channelId), {
    tasks: [{ ...sideTask, state: "completed", revision: sideTask.revision + 1, error: null }],
  });
  await Effect.runPromise(returns.reconcile(channelId));
  const inSideThread = () =>
    mailbox.queuedTaskMessages(lead.id, sideThreadId).filter((message) => message.text.includes(RETURN_MARK)).length;
  const queuedInSideThread = inSideThread();
  openTasks.delete(sideThreadId);
  const moved = await Effect.runPromise(mailbox.returnTaskAnswers(lead.id, sideThreadId));
  report.sideThread = { queuedInSideThread, movedToMainChat: moved, leftInSideThread: inSideThread() };
  assert.equal(queuedInSideThread, 1, "The self-sent result of a side thread request did not go to that side thread.");
  assert.equal(moved, 1, "Closing the side thread did not move its self-sent result to the main chat.");
  assert.equal(report.sideThread.leftInSideThread, 0, "The self-sent result stayed in the closed side thread.");

  const retryText = "E2E request that fails again after each Continue";
  await runCauseEffect(
    service.handoff({
      operationId: randomUUID(),
      channelId,
      senderAgentId: writer.id,
      text: retryText,
      recipientAgentIds: [lead.id],
      sourcePaths: [],
    }),
  );
  const retryTaskId = (
    await until(
      () => service.store.tasks(channelId).find((item) => item.parentTaskId === null && item.instruction === retryText),
      "the task that fails again",
    )
  ).id;
  const move = async (into: ChannelRequestReturns, state: ChannelTaskState, nextRevision: boolean) => {
    const current = service.store.tasks(channelId).find((item) => item.id === retryTaskId);
    if (!current) throw new Error("The task that fails again is gone.");
    service.store.update(service.store.get(channelId), {
      tasks: [
        {
          ...current,
          state,
          revision: nextRevision ? current.revision + 1 : current.revision,
          error: state === "failed" ? "E2E lost session" : null,
        },
      ],
    });
    await Effect.runPromise(into.reconcile(channelId));
  };
  const continueThenEnd = async (into: ChannelRequestReturns, state: ChannelTaskState) => {
    await move(into, "queued", true);
    await move(into, state, false);
    return returnsTo(writer.id).length;
  };
  await move(returns, "failed", false);
  const afterFirst = returnsTo(writer.id);
  const afterContinue = await continueThenEnd(returns, "failed");
  const restarted = new ChannelRequestReturns(service, mailbox, {
    agentExists: (agentId) => agents.some((item) => item.id === agentId),
    taskOpen: (taskId) => openTasks.has(taskId),
    delivered: () => Effect.void,
    error: (error) => {
      throw error;
    },
  });
  restarted.restore();
  const afterRestart = await continueThenEnd(restarted, "failed");
  const afterCompleted = await continueThenEnd(restarted, "completed");
  report.failedAgain = { afterFirst: afterFirst.length, afterContinue, afterRestart, afterCompleted };
  assert.equal(afterFirst.length, 1, "The first failure of a channel task sent no note.");
  assert.match(afterFirst[0]?.text ?? "", /Status: blocked/);
  assert.match(afterFirst[0]?.text ?? "", /Do not send the request again\. A person can continue the task/);
  assert.equal(afterContinue, 1, "A failure after Continue sent one more note about the same request.");
  assert.equal(afterRestart, 1, "A failure after a restart sent one more note about the same request.");
  assert.equal(afterCompleted, 2, "The result after a failed task did not come back.");
  const cancelled = await finish("writer asks, cancelled", writer, [lead.id], lead.id, "cancelled");
  assert.equal(cancelled.returned, 1, "A cancelled task sent no note.");
  assert.match(cancelled.text ?? "", /send the request again if you still need the result/);
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  if (channels) await Effect.runPromise(channels.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
