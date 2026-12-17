import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTask } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelRequestReturns } from "../src/backend/channel-request-returns";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-follow-up-return-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 10_000;
const RETURN_MARK = "This answers your openbot.send_to_channel request.";
const FOLLOW_UPS = 32;

interface Report {
  joinedFollowUps: number;
  sourceMessages?: number;
  firstSourceKept?: boolean;
  requesterWaitedWhileOpen?: boolean;
  returnedToRequester?: number;
  returnedToLead?: number;
  returnedToReviewer?: number;
  repliesToFirstRequest?: boolean;
  passed: boolean;
  failure?: string;
}
const report: Report = { joinedFollowUps: 0, passed: false };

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
const requester = agent("agent-requester", "Planner");
const lead = agent("agent-lead", "Lead");
const writer = agent("agent-writer", "Writer");
const reviewer = agent("agent-reviewer", "Reviewer");
const agents = [requester, lead, writer, reviewer];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-follow-up-return-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;
let routeTo: string | null = null;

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
    generate: () => (routeTo ? Effect.succeed(JSON.stringify({ taskId: routeTo })) : Effect.never),
    schedule: () => {},
    interrupt: () => Effect.void,
    busy: () => false,
    changed: () => {},
    error: (error) => {
      throw error;
    },
  });
  channels = service;
  const returns = new ChannelRequestReturns(service, mailbox, {
    agentExists: (agentId) => agents.some((item) => item.id === agentId),
    taskOpen: () => false,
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
          title: "Follow-up return",
          instructions: "",
          members: [lead, writer].map((item) => ({ agentId: item.id })),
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
  const handoff = (senderAgentId: string, text: string, recipientAgentIds: string[]) =>
    runCauseEffect(
      service.handoff({
        operationId: randomUUID(),
        channelId,
        senderAgentId,
        text,
        recipientAgentIds,
        sourcePaths: [],
      }),
    );
  const requestOf = (text: string) =>
    service.store.messages(channelId).find((message) => message.message.text === text);

  const firstText = "E2E request from the planner";
  await handoff(requester.id, firstText, [lead.id]);
  const task: ChannelTask = await until(
    () => service.store.tasks(channelId).find((item) => item.parentTaskId === null && item.instruction === firstText),
    "the task of the first request",
  );
  const firstRequest = await until(() => requestOf(firstText), "the first request message");
  routeTo = task.id;

  for (let index = 0; index < FOLLOW_UPS; index++) {
    const sender = index === 0 ? reviewer : lead;
    const text = `E2E follow-up ${index + 1} from ${sender.name}`;
    await handoff(sender.id, text, []);
    const followUp = await until(() => requestOf(text), `the message of follow-up ${index + 1}`);
    await until(
      () => service.store.tasks(channelId).find((item) => item.id === task.id && item.requestMessageId === followUp.id),
      `the join of follow-up ${index + 1}`,
    );
    report.joinedFollowUps = index + 1;
  }
  routeTo = null;

  const joined = service.store.tasks(channelId).find((item) => item.id === task.id);
  assert.ok(joined, "The first task is gone.");
  report.sourceMessages = joined.sourceMessageIds.length;
  report.firstSourceKept = joined.sourceMessageIds[0] === firstRequest.id;
  assert.ok(report.firstSourceKept, "The first request dropped out of the task's source messages.");
  report.requesterWaitedWhileOpen = returns.awaitsResult(requester.id, null, null);
  assert.ok(report.requesterWaitedWhileOpen, "The first requester stopped waiting for the result.");

  service.store.update(service.store.get(channelId), {
    tasks: [{ ...joined, state: "completed", revision: joined.revision + 1, error: null }],
  });
  await Effect.runPromise(returns.reconcile(channelId));
  const toRequester = returnsTo(requester.id);
  report.returnedToRequester = toRequester.length;
  report.returnedToLead = returnsTo(lead.id).length;
  report.returnedToReviewer = returnsTo(reviewer.id).length;
  report.repliesToFirstRequest = toRequester[0]?.replyToMessageId === firstRequest.id;
  assert.equal(report.returnedToRequester, 1, "The first requester got no result.");
  assert.equal(report.returnedToLead, 0, "The lead got the result of the first requester's task.");
  assert.equal(
    report.returnedToReviewer,
    0,
    "Another agent's follow-up took the result of the first requester's task.",
  );
  assert.ok(report.repliesToFirstRequest, "The result does not answer the first request.");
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
