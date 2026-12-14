import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTask, ChannelTaskState } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const logger = createOpenBotLogger("channel-update-gate-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-update-gate-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };

interface CaseReport {
  name: string;
  expected: boolean;
  holdsUpdate: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; failure?: string } = { cases: [], passed: false };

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

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-update-gate-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;
let liveAgents = agents;
const failedOver = new Set<string>();

try {
  await Effect.runPromise(database.initialize());
  const mailbox = new MailboxStore(directory, join(directory, "shared"), database);
  const service = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
    agents: () => liveAgents,
    failedOver: (agentId) => failedOver.has(agentId),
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

  const createChannel = async (title: string): Promise<string> => {
    const channelId = randomUUID();
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: title.toLowerCase().replaceAll(" ", "-"),
            title,
            instructions: "",
            members: agents.map((item) => ({ agentId: item.id })),
            leadAgentId: lead.id,
          },
        },
        PERSON,
      ),
    );
    return channelId;
  };

  const task = (
    channelId: string,
    state: ChannelTaskState,
    change: Partial<ChannelTask> = {},
  ): ChannelTask & { id: string } => {
    const id = change.id ?? randomUUID();
    return {
      id,
      channelId,
      parentTaskId: null,
      rootTaskId: id,
      ownerAgentId: writer.id,
      requestMessageId: randomUUID(),
      instruction: "E2E task",
      attachmentDraftIds: [],
      expectedResult: "",
      sourceMessageIds: [],
      dependencies: [],
      resources: [],
      state,
      revision: 0,
      assignmentCount: 0,
      error: null,
      ...change,
    };
  };

  const check = async (
    name: string,
    tasks: (channelId: string) => ChannelTask[],
    expected: boolean,
    options: {
      assignment?: boolean;
      archive?: boolean;
      waitsForLimitReset?: (agentId: string) => boolean;
      liveAgents?: AgentSummary[];
      failedOver?: string;
    } = {},
  ) => {
    const channelId = await createChannel(`Gate ${report.cases.length + 1}`);
    liveAgents = options.liveAgents ?? agents;
    if (options.failedOver) failedOver.add(options.failedOver);
    const seeded = tasks(channelId);
    const assignments: ChannelAssignment[] = [];
    const [first] = seeded;
    if (options.assignment && first)
      assignments.push({
        id: randomUUID(),
        channelId,
        taskId: first.id,
        agentId: writer.id,
        taskRevision: first.revision,
        requestMessageId: first.requestMessageId,
        resources: [],
        deliveryId: null,
        turnId: null,
        state: "running",
        throughSequence: 0,
        summaryVersion: 0,
        awaitedTaskIds: [],
        pendingRevision: null,
        pendingOutcome: null,
      });
    service.store.update(service.store.get(channelId), { tasks: seeded, assignments });
    if (options.archive)
      await runCauseEffect(service.command({ type: "archive", operationId: randomUUID(), channelId }, PERSON));
    const holdsUpdate = service.hasActiveWork(options.waitsForLimitReset);
    liveAgents = agents;
    failedOver.clear();
    report.cases.push({ name, expected, holdsUpdate });
    service.store.update(service.store.get(channelId), {
      tasks: seeded.map((item) => ({ ...item, state: "cancelled", revision: item.revision + 1 })),
      assignments: assignments.map((item) => ({ ...item, state: "completed" })),
    });
    assert.equal(service.hasActiveWork(), false, `${name}: the gate is open after the tasks end`);
  };

  assert.equal(service.hasActiveWork(), false, "A new database has no channel work");

  await check("queued task that can start", (channelId) => [task(channelId, "queued")], true);
  await check("running task with a live assignment", (channelId) => [task(channelId, "running")], true, {
    assignment: true,
  });
  await check(
    "unowned task that waits for the lead",
    (channelId) => [task(channelId, "queued", { ownerAgentId: null })],
    true,
  );
  await check(
    "queued task under a paused root (assignment limit)",
    (channelId) => {
      const root = task(channelId, "paused");
      return [root, task(channelId, "queued", { parentTaskId: root.id, rootTaskId: root.id })];
    },
    false,
  );
  for (const rootState of ["failed", "cancelled"] as const)
    await check(
      `queued task under a ${rootState} root`,
      (channelId) => {
        const root = task(channelId, rootState);
        return [root, task(channelId, "queued", { parentTaskId: root.id, rootTaskId: root.id })];
      },
      false,
    );
  await check(
    "queued task after a running dependency with a live assignment",
    (channelId) => {
      const dependency = task(channelId, "running");
      return [dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
    },
    true,
    { assignment: true },
  );
  await check(
    "queued task after a running dependency with no assignment",
    (channelId) => {
      const dependency = task(channelId, "running");
      return [dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
    },
    false,
  );
  await check(
    "queued task after a waiting task whose subtask can start",
    (channelId) => {
      const child = task(channelId, "queued", { ownerAgentId: lead.id });
      const waiting = task(channelId, "waiting", { dependencies: [child.id] });
      return [waiting, task(channelId, "queued", { dependencies: [waiting.id] }), child];
    },
    true,
  );
  await check(
    "queued task after a waiting task whose subtask waits for a usage-limit reset",
    (channelId) => {
      const child = task(channelId, "queued", { ownerAgentId: lead.id });
      const waiting = task(channelId, "waiting", { dependencies: [child.id] });
      return [waiting, task(channelId, "queued", { dependencies: [waiting.id] }), child];
    },
    false,
    { waitsForLimitReset: (agentId) => agentId === lead.id },
  );
  await check(
    "queued task after a queued dependency whose agent waits for a usage-limit reset",
    (channelId) => {
      const dependency = task(channelId, "queued", { ownerAgentId: lead.id });
      return [dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
    },
    false,
    { waitsForLimitReset: (agentId) => agentId === lead.id },
  );
  await check(
    "queued task after a waiting task whose subtasks all ended",
    (channelId) => {
      const child = task(channelId, "completed");
      const waiting = task(channelId, "waiting", { dependencies: [child.id] });
      return [waiting, task(channelId, "queued", { dependencies: [waiting.id] }), child];
    },
    false,
  );
  await check(
    "queued task after a waiting task whose subtask is under a paused root",
    (channelId) => {
      const root = task(channelId, "paused");
      const child = task(channelId, "queued", { parentTaskId: root.id, rootTaskId: root.id });
      const waiting = task(channelId, "waiting", { dependencies: [child.id] });
      return [root, waiting, task(channelId, "queued", { dependencies: [waiting.id] }), child];
    },
    false,
  );
  await check(
    "queued tasks with a deep diamond of dependencies",
    (channelId) => {
      const layers = [task(channelId, "completed")];
      for (let index = 0; index < 40; index++) {
        const previous = layers.slice(-2).map((item) => item.id);
        layers.push(
          task(channelId, "queued", { dependencies: previous }),
          task(channelId, "queued", { dependencies: previous }),
        );
      }
      return layers;
    },
    true,
  );
  await check(
    "queued task after a queued dependency that can start",
    (channelId) => {
      const dependency = task(channelId, "queued");
      return [dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
    },
    true,
  );
  for (const dependencyState of ["cancelled", "paused", "failed"] as const)
    await check(
      `queued task after a ${dependencyState} dependency`,
      (channelId) => {
        const dependency = task(channelId, dependencyState);
        return [dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
      },
      false,
    );
  await check(
    "queued task after a queued dependency under a paused root",
    (channelId) => {
      const root = task(channelId, "paused");
      const dependency = task(channelId, "queued", { parentTaskId: root.id, rootTaskId: root.id });
      return [root, dependency, task(channelId, "queued", { dependencies: [dependency.id] })];
    },
    false,
  );
  await check(
    "queued task after a missing dependency",
    (channelId) => [task(channelId, "queued", { dependencies: [randomUUID()] })],
    false,
  );
  await check("running task row with no assignment", (channelId) => [task(channelId, "running")], false);
  await check("queued task in an archived channel", (channelId) => [task(channelId, "queued")], false, {
    archive: true,
  });
  await check(
    "queued task whose agent waits for a usage-limit reset",
    (channelId) => [task(channelId, "queued")],
    false,
    {
      waitsForLimitReset: (agentId) => agentId === writer.id,
    },
  );
  await check(
    "unowned task whose lead waits for a usage-limit reset",
    (channelId) => [task(channelId, "queued", { ownerAgentId: null })],
    false,
    { waitsForLimitReset: (agentId) => agentId === lead.id },
  );
  await check(
    "unowned task while the lead has failed over",
    (channelId) => [task(channelId, "queued", { ownerAgentId: null })],
    false,
    { failedOver: lead.id },
  );
  await check(
    "unowned task in a channel with one live member that can run",
    (channelId) => [task(channelId, "queued", { ownerAgentId: null })],
    true,
    { liveAgents: [writer], waitsForLimitReset: (agentId) => agentId === lead.id },
  );
  await check(
    "unowned task in a channel with one live member that waits for a usage-limit reset",
    (channelId) => [task(channelId, "queued", { ownerAgentId: null })],
    false,
    { liveAgents: [writer], waitsForLimitReset: (agentId) => agentId === writer.id },
  );
  await check("queued task whose agent can still run", (channelId) => [task(channelId, "queued")], true, {
    waitsForLimitReset: (agentId) => agentId === lead.id,
  });

  for (const item of report.cases) assert.equal(item.holdsUpdate, item.expected, item.name);
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  if (channels) await Effect.runPromise(channels.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`${report.passed ? "Passed" : "Failed"}. Report: ${join(OUT, "report.json")}`);
}
