import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type AgentSummary,
  CHANNEL_ASSIGNMENT_LIMIT,
  CHANNEL_ASSIGNMENT_LIMIT_ERROR,
  type ChannelMessage,
  type ChannelTask,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-limit-chat-continue-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

interface CaseReport {
  rootState: string;
  rootAssignmentCount: number;
  continuedState: string;
  continuedStarted: boolean;
}
interface Report {
  continueRoot: CaseReport | null;
  replyToSubtask: CaseReport | null;
  siblingState: string | null;
  passed: boolean;
  failure?: string;
}
const report: Report = { continueRoot: null, replyToSubtask: null, siblingState: null, passed: false };

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});
const lead = agent("agent-lead", "Chief of Staff");
const worker = agent("agent-one", "Ana");
const agents = [lead, worker];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-limit-chat-continue-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;

const active = (assignment: ChannelAssignment) =>
  assignment.state === "starting" || assignment.state === "running" || assignment.state === "queued";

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
  const service = new ChannelService(
    database,
    new MailboxStore(directory, join(directory, "shared"), database),
    new ChannelImages(join(directory, "channel-images")),
    {
      agents: () => agents,
      generate: () => Effect.die(new Error("No routing runs in this test.")),
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: () => false,
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;

  const stoppedAtLimit = async (name: string) => {
    const channelId = randomUUID();
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name,
            title: "Prepare the launch",
            instructions: "",
            members: agents.map((item) => ({ agentId: item.id })),
            leadAgentId: lead.id,
          },
        },
        PERSON,
      ),
    );
    await runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text: "Prepare the launch notes with the team.",
          recipientAgentId: lead.id,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
    const root = await until(
      () => service.store.tasks(channelId).find((task) => task.parentTaskId === null),
      "the first request",
    );
    const leadTurn = await until(
      () => service.store.assignments(channelId).find((item) => item.taskId === root.id && active(item)),
      "the lead's first turn",
    );
    const subtask: ChannelTask = {
      ...root,
      id: randomUUID(),
      parentTaskId: root.id,
      ownerAgentId: worker.id,
      instruction: "Write the launch notes.",
      sourceMessageIds: [],
      dependencies: [],
      state: "paused",
      error: CHANNEL_ASSIGNMENT_LIMIT_ERROR,
      revision: 1,
      assignmentCount: 0,
    };
    const sibling: ChannelTask = {
      ...subtask,
      id: randomUUID(),
      ownerAgentId: lead.id,
      instruction: "Check the launch date.",
    };
    const messageId = randomUUID();
    const subtaskMessage: ChannelMessage = {
      id: messageId,
      channelId,
      taskId: subtask.id,
      author: { kind: "agent", id: worker.id, name: worker.name },
      sequence: 0,
      superseded: false,
      message: {
        id: messageId,
        text: "I started the launch notes.",
        author: "system",
        createdAt: new Date().toISOString(),
        status: "completed",
      },
    };
    service.store.update(service.store.get(channelId), {
      tasks: [
        {
          ...root,
          state: "paused",
          error: CHANNEL_ASSIGNMENT_LIMIT_ERROR,
          revision: root.revision + 1,
          dependencies: [subtask.id, sibling.id],
          assignmentCount: CHANNEL_ASSIGNMENT_LIMIT,
        },
        subtask,
        sibling,
      ],
      assignments: [{ ...leadTurn, state: "completed" }],
      messages: [subtaskMessage],
    });
    return {
      channelId,
      rootId: root.id,
      subtaskId: subtask.id,
      siblingId: sibling.id,
      subtaskMessageId: messageId,
    };
  };

  const send = (channelId: string, text: string, replyToMessageId: string | null) =>
    runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId: null,
          replyToMessageId,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );

  const outcome = async (channelId: string, rootId: string, continuedId: string): Promise<CaseReport> => {
    await until(
      () => service.store.assignments(channelId).find((item) => item.taskId === continuedId && active(item)),
      "the continued task to start",
    );
    const tasks = service.store.tasks(channelId);
    const root = tasks.find((task) => task.id === rootId);
    const continued = tasks.find((task) => task.id === continuedId);
    assert.ok(root && continued);
    return {
      rootState: root.state,
      rootAssignmentCount: root.assignmentCount,
      continuedState: continued.state,
      continuedStarted: true,
    };
  };

  const first = await stoppedAtLimit("Continue root");
  await send(first.channelId, "continue", null);
  report.continueRoot = await outcome(first.channelId, first.rootId, first.rootId);
  assert.equal(report.continueRoot.rootAssignmentCount, 0, "Continue in chat kept the assignment count.");
  service.store.update(service.store.get(first.channelId), {
    assignments: service.store
      .assignments(first.channelId)
      .filter(active)
      .map((item) => ({ ...item, state: "completed" as const })),
  });

  const second = await stoppedAtLimit("Reply to subtask");
  await send(second.channelId, "Please keep going with the notes.", second.subtaskMessageId);
  report.replyToSubtask = await outcome(second.channelId, second.rootId, second.subtaskId);
  assert.equal(report.replyToSubtask.rootState, "queued", "The root stayed stopped after a reply to its subtask.");
  assert.equal(report.replyToSubtask.rootAssignmentCount, 0, "A reply to a subtask kept the assignment count.");
  report.siblingState =
    service.store.tasks(second.channelId).find((task) => task.id === second.siblingId)?.state ?? null;
  assert.notEqual(report.siblingState, "paused", "A sibling that the limit stopped stayed stopped, so the root waits.");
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
