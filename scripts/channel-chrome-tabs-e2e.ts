import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTask } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-chrome-tabs-e2e");
const PERSON = { id: "member-chrome", name: "Owner" };
const WAIT_MS = 5_000;

interface Report {
  chromeSend: string | null;
  assignedSubtask: string | null;
  transferredTask: string | null;
  plainSend: string | null;
  passed: boolean;
  failure?: string;
}
const report: Report = {
  chromeSend: null,
  assignedSubtask: null,
  transferredTask: null,
  plainSend: null,
  passed: false,
};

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
const worker = agent("agent-worker", "Ana");
const agents = [lead, worker];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-chrome-tabs-"));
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
  const chromeDeliveries = new Map<string, string>();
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
      fromChrome: (deliveryId, memberId) => chromeDeliveries.set(deliveryId, memberId),
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;
  const channelId = randomUUID();
  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Research",
          title: "Read the open page",
          instructions: "",
          members: agents.map((item) => ({ agentId: item.id })),
          leadAgentId: lead.id,
        },
      },
      PERSON,
    ),
  );
  const send = (text: string, recipientAgentId: string, fromChrome: boolean) =>
    runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
        undefined,
        fromChrome,
      ),
    );
  const startedDelivery = (taskId: string, agentId: string, known: ReadonlySet<string>) =>
    until(
      () =>
        service.store
          .assignments(channelId)
          .find(
            (item: ChannelAssignment) =>
              item.taskId === taskId &&
              item.agentId === agentId &&
              item.deliveryId !== null &&
              !known.has(item.deliveryId),
          ),
      `a delivery of task ${taskId} to ${agentId}`,
    );
  const seen = new Set<string>();
  const markOf = (assignment: ChannelAssignment) => {
    const deliveryId = assignment.deliveryId ?? "";
    seen.add(deliveryId);
    return chromeDeliveries.get(deliveryId) ?? null;
  };

  await send("Summarize the page that I have open.", lead.id, true);
  const root = await until(
    () => service.store.tasks(channelId).find((task) => task.parentTaskId === null),
    "the Chrome request",
  );
  const leadTurn = await startedDelivery(root.id, lead.id, seen);
  report.chromeSend = markOf(leadTurn);

  const subtask: ChannelTask = {
    ...root,
    id: randomUUID(),
    parentTaskId: root.id,
    rootTaskId: root.rootTaskId,
    ownerAgentId: worker.id,
    instruction: "Read the open page.",
    sourceMessageIds: [],
    dependencies: [],
    state: "queued",
    revision: 1,
    assignmentCount: 0,
  };
  service.store.update(service.store.get(channelId), {
    tasks: [{ ...root, state: "waiting", dependencies: [subtask.id] }, subtask],
    assignments: [{ ...leadTurn, state: "completed" }],
  });
  await runCauseEffect(service.wake(channelId));
  const workerTurn = await startedDelivery(subtask.id, worker.id, seen);
  report.assignedSubtask = markOf(workerTurn);

  const waiting = service.store.tasks(channelId).find((task) => task.id === root.id);
  assert.ok(waiting);
  service.store.update(service.store.get(channelId), {
    tasks: [
      { ...subtask, state: "completed" },
      { ...waiting, ownerAgentId: worker.id, state: "queued", dependencies: [], revision: waiting.revision + 1 },
    ],
    assignments: [{ ...workerTurn, state: "completed" }],
  });
  await runCauseEffect(service.wake(channelId));
  report.transferredTask = markOf(await startedDelivery(root.id, worker.id, seen));

  const transferred = service.store.tasks(channelId).find((task) => task.id === root.id);
  assert.ok(transferred);
  service.store.update(service.store.get(channelId), {
    tasks: [{ ...transferred, state: "completed" }],
    assignments: service.store
      .assignments(channelId)
      .filter((item) => item.taskId === root.id && item.state !== "completed")
      .map((item) => ({ ...item, state: "completed" as const })),
  });
  await send("Now check the launch date.", worker.id, false);
  const plain = await until(
    () =>
      service.store
        .tasks(channelId)
        .find((task) => task.parentTaskId === null && task.id !== root.id && task.ownerAgentId === worker.id),
    "the plain request",
  );
  report.plainSend = markOf(await startedDelivery(plain.id, worker.id, seen));

  assert.deepEqual(
    {
      chromeSend: report.chromeSend,
      assignedSubtask: report.assignedSubtask,
      transferredTask: report.transferredTask,
      plainSend: report.plainSend,
    },
    { chromeSend: PERSON.id, assignedSubtask: null, transferredTask: null, plainSend: null },
  );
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
