import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTaskState } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-ended-turn-release-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

interface CaseReport {
  name: string;
  stuckBefore: boolean;
  assignmentState: ChannelAssignment["state"];
  taskState: ChannelTaskState;
  interrupts: number;
  nextTaskStarted?: boolean;
}

interface Report {
  cases: CaseReport[];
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
  provider: "antigravity",
  model: "gemini-4-neon",
  reasoningEffort: "medium",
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

const active = (assignment: ChannelAssignment) =>
  assignment.state === "starting" || assignment.state === "running" || assignment.state === "queued";

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-ended-turn-"));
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
  const endedTurns = new Set<string>();
  let interrupts = 0;
  const service = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
    agents: () => agents,
    generate: () => Effect.die(new Error("No routing runs in this test.")),
    schedule: () => {},
    interrupt: () =>
      Effect.sync(() => {
        interrupts += 1;
      }),
    turnSettled: (turnId) => endedTurns.has(turnId),
    busy: () => false,
    changed: () => {},
    error: (error) => {
      throw error;
    },
  });
  channels = service;
  const channelId = randomUUID();
  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Team",
          title: "Ended turn release",
          instructions: "",
          members: agents.map((item) => ({ agentId: item.id })),
          leadAgentId: lead.id,
        },
      },
      PERSON,
    ),
  );
  const send = (text: string) =>
    runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId: writer.id,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
  const writerAssignment = () =>
    service.store.assignments(channelId).find((item) => item.agentId === writer.id && active(item));
  const assignmentById = (id: string) => {
    const found = service.store.assignments(channelId).find((item) => item.id === id);
    assert(found);
    return found;
  };
  const taskById = (id: string) => {
    const found = service.store.tasks(channelId).find((item) => item.id === id);
    assert(found);
    return found;
  };

  const failAfterStart = async (text: string) => {
    await send(text);
    const queued = await until(() => {
      const found = writerAssignment();
      return found?.deliveryId ? found : undefined;
    }, "writer delivery");
    const deliveryId = queued.deliveryId;
    assert(deliveryId);
    const turnId = `turn-${randomUUID()}`;
    await Effect.runPromise(mailbox.markStarting(deliveryId));
    await Effect.runPromise(mailbox.markRunning(deliveryId, turnId));
    await Effect.runPromise(mailbox.markTerminal(deliveryId, "failed", "The provider stopped."));
    return { assignmentId: queued.id, taskId: queued.taskId, deliveryId, turnId };
  };
  const reachEndedButRunning = async (text: string, settled: boolean) => {
    const started = await failAfterStart(text);
    if (settled) endedTurns.add(started.turnId);
    await runCauseEffect(service.accepted(started.deliveryId, "session-e2e", started.turnId));
    const stuck = assignmentById(started.assignmentId);
    assert.equal(stuck.state, "running");
    assert.equal(stuck.turnId, started.turnId);
    return started;
  };
  const taskCommand = (type: "stop" | "cancel", taskId: string) =>
    runCauseEffect(
      service.command({ type, taskId, channelId, operationId: randomUUID(), recipientAgentId: null }, PERSON),
    );

  const race = await failAfterStart("Draft the launch post.");
  service.event({
    type: "turn-completed",
    agentId: writer.id,
    threadId: service.store.context(channelId, writer.id).threadId,
    turnId: race.turnId,
    status: "failed",
  });
  await runCauseEffect(service.accepted(race.deliveryId, "session-e2e", race.turnId));
  report.cases.push({
    name: "turn end reported before the start was recorded",
    stuckBefore: false,
    assignmentState: assignmentById(race.assignmentId).state,
    taskState: taskById(race.taskId).state,
    interrupts,
  });
  assert.equal(assignmentById(race.assignmentId).state, "failed");
  assert.equal(taskById(race.taskId).state, "failed");

  const drain = await reachEndedButRunning("Write the release notes.", true);
  await runCauseEffect(service.settleEndedDelivery(drain.deliveryId));
  report.cases.push({
    name: "drain settles an ended turn after the start was recorded",
    stuckBefore: true,
    assignmentState: assignmentById(drain.assignmentId).state,
    taskState: taskById(drain.taskId).state,
    interrupts,
  });
  assert.equal(assignmentById(drain.assignmentId).state, "failed");
  assert.equal(taskById(drain.taskId).state, "failed");

  const stopped = await reachEndedButRunning("Check the launch page.", true);
  const interruptsBeforeStop = interrupts;
  await taskCommand("stop", stopped.taskId);
  await taskCommand("cancel", stopped.taskId);
  await send("Write a short summary.");
  const next = await until(() => {
    const found = writerAssignment();
    return found && found.taskId !== stopped.taskId ? found : undefined;
  }, "next writer task starts after the stop");
  report.cases.push({
    name: "stop and cancel after the turn ended",
    stuckBefore: true,
    assignmentState: assignmentById(stopped.assignmentId).state,
    taskState: taskById(stopped.taskId).state,
    interrupts: interrupts - interruptsBeforeStop,
    nextTaskStarted: true,
  });
  assert.equal(interrupts, interruptsBeforeStop);
  assert.equal(assignmentById(stopped.assignmentId).state, "failed");
  assert.equal(taskById(stopped.taskId).state, "cancelled");
  await taskCommand("stop", next.taskId);
  await taskCommand("cancel", next.taskId);

  const live = await reachEndedButRunning("Plan the next sprint.", false);
  const interruptsBeforeLive = interrupts;
  await taskCommand("stop", live.taskId);
  report.cases.push({
    name: "stop while the turn still runs",
    stuckBefore: true,
    assignmentState: assignmentById(live.assignmentId).state,
    taskState: taskById(live.taskId).state,
    interrupts: interrupts - interruptsBeforeLive,
  });
  assert.equal(interrupts, interruptsBeforeLive + 1);
  assert.equal(assignmentById(live.assignmentId).state, "running");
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
