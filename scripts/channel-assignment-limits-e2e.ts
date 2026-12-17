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
  CHANNEL_ASSIGNMENT_LIMIT_MAX,
  CHANNEL_PARALLEL_LIMIT,
  CHANNEL_PARALLEL_LIMIT_MAX,
  type ChannelTask,
  decodeHostChannelAssignmentLimits,
  type HostChannelAssignmentLimits,
  parseHostChannelAssignmentLimitsInput,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  HostChannelAssignmentLimitsPreferenceStore,
  hostChannelAssignmentLimitsSetting,
} from "../src/main/host-channel-assignment-limits-preference-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-assignment-limits-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

interface Report {
  defaults?: HostChannelAssignmentLimits;
  refusedInputs: number;
  stored?: { running: number; perRequest: number; cleared: boolean; changes: number };
  channelDefault?: { waits: string[]; active: number };
  channelRaised?: { active: number; waits: string[]; fifthQueued: boolean };
  channelLowered?: { activeBefore: number; activeAfterOne: number; afterLast: number };
  otherChannelRemainsDefault?: boolean;
  perRequest?: { raisedAccepted: boolean; raisedCount: number; refusedState: string; refusedError: string };
  perRequestDefault?: { refusedState: string; refusedError: string };
  passed: boolean;
  failure?: string;
}

const report: Report = { refusedInputs: 0, passed: false };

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

function refuses(run: () => unknown): boolean {
  try {
    run();
    return false;
  } catch {
    report.refusedInputs++;
    return true;
  }
}

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-assignment-limits-"));
const storePath = join(directory, "host-channel-assignment-limits.json");
const database = new OpenBotDatabase(directory);
let service: ChannelService | null = null;

try {
  const hostLimits = new HostChannelAssignmentLimitsPreferenceStore(storePath);
  await runCauseEffect(hostLimits.load());

  const leadA = agent("lead-a", "Lead A");
  const leadB = agent("lead-b", "Lead B");
  const leadC = agent("lead-c", "Lead C");
  const leadD = agent("lead-d", "Lead D");
  const workersA = ["a1", "a2", "a3", "a4", "a5"].map((id) => agent(id, `Worker ${id}`));
  const workersB = ["b1", "b2", "b3"].map((id) => agent(id, `Worker ${id}`));
  const workersC = ["c1", "c2"].map((id) => agent(id, `Worker ${id}`));
  const workersD = [agent("d1", "Worker d1")];
  const agents = [leadA, leadB, leadC, leadD, ...workersA, ...workersB, ...workersC, ...workersD];

  const channels: Array<{ id: string; name: string; archived: boolean }> = [];
  const setting = hostChannelAssignmentLimitsSetting(hostLimits, () => channels);
  report.defaults = setting.get();
  assert.equal(report.defaults.defaultRunning, CHANNEL_PARALLEL_LIMIT);
  assert.equal(report.defaults.defaultPerRequest, CHANNEL_ASSIGNMENT_LIMIT);
  assert.equal(report.defaults.maxRunning, CHANNEL_PARALLEL_LIMIT_MAX);
  assert.equal(report.defaults.maxPerRequest, CHANNEL_ASSIGNMENT_LIMIT_MAX);
  assert.deepEqual(report.defaults.channels, []);

  for (const input of [
    { channelId: "x", running: 0, perRequest: 8 },
    { channelId: "x", running: 17, perRequest: 8 },
    { channelId: "x", running: 2, perRequest: 0 },
    { channelId: "x", running: 2, perRequest: 65 },
    { channelId: "x", running: 2.5, perRequest: 8 },
    { channelId: "x", running: "2", perRequest: 8 },
    { channelId: "", running: 2, perRequest: 8 },
    { running: 2, perRequest: 8 },
  ])
    assert.ok(refuses(() => parseHostChannelAssignmentLimitsInput(input)));
  assert.deepEqual(parseHostChannelAssignmentLimitsInput({ channelId: "x", running: null, perRequest: null }), {
    channelId: "x",
    running: null,
    perRequest: null,
  });
  assert.deepEqual(
    parseHostChannelAssignmentLimitsInput({
      channelId: "x",
      running: CHANNEL_PARALLEL_LIMIT_MAX,
      perRequest: CHANNEL_ASSIGNMENT_LIMIT_MAX,
    }),
    { channelId: "x", running: CHANNEL_PARALLEL_LIMIT_MAX, perRequest: CHANNEL_ASSIGNMENT_LIMIT_MAX },
  );
  assert.ok(refuses(() => decodeHostChannelAssignmentLimits({ ...report.defaults, defaultRunning: 0 })));
  assert.ok(refuses(() => decodeHostChannelAssignmentLimits({ ...report.defaults, maxPerRequest: 65 })));
  assert.ok(
    refuses(() =>
      decodeHostChannelAssignmentLimits({
        ...report.defaults,
        channels: [{ id: "x", name: "X", archived: false, running: 17, perRequest: null }],
      }),
    ),
  );
  assert.ok(refuses(() => decodeHostChannelAssignmentLimits({ ...report.defaults, channels: "none" })));

  let changes = 0;
  hostLimits.onChange(() => {
    changes++;
  });

  await Effect.runPromise(database.initialize());
  const serviceInstance = new ChannelService(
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
      channelAssignmentLimits: (channelId) => hostLimits.limits(channelId),
    },
  );
  service = serviceInstance;

  async function createChannel(name: string, lead: AgentSummary, members: AgentSummary[]) {
    const id = randomUUID();
    channels.push({ id, name, archived: false });
    await runCauseEffect(
      serviceInstance.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId: id,
          draft: {
            name,
            title: name,
            instructions: "",
            members: [lead, ...members].map((item) => ({ agentId: item.id })),
            leadAgentId: lead.id,
          },
        },
        PERSON,
      ),
    );
    await runCauseEffect(
      serviceInstance.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId: id,
          text: `Request for ${name}.`,
          recipientAgentId: lead.id,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
    return id;
  }

  async function rootTask(channelId: string): Promise<ChannelTask> {
    const task = await until(
      () => serviceInstance.store.tasks(channelId).find((item) => item.parentTaskId === null),
      "the root task",
    );
    return task;
  }

  async function runningTurn(channelId: string, turnId: string) {
    const root = await rootTask(channelId);
    const assignment = await until(
      () => serviceInstance.store.assignments(channelId).find((item) => item.taskId === root.id && active(item)),
      "the lead assignment",
    );
    const task: ChannelTask = { ...root, state: "running", revision: root.revision + 1 };
    serviceInstance.store.update(serviceInstance.store.get(channelId), {
      tasks: [task],
      assignments: [{ ...assignment, state: "running", turnId, taskRevision: task.revision }],
    });
    return { task, assignment };
  }

  const channelA = await createChannel("Alpha", leadA, workersA);
  const rootA = await rootTask(channelA);
  const leadAssignmentA = await until(
    () => serviceInstance.store.assignments(channelA).find((item) => item.taskId === rootA.id && active(item)),
    "the lead assignment in Alpha",
  );
  const subtasksA: ChannelTask[] = workersA.map((worker, index) => ({
    ...rootA,
    id: randomUUID(),
    parentTaskId: rootA.id,
    ownerAgentId: worker.id,
    requestMessageId: randomUUID(),
    instruction: `Write part ${index + 1}.`,
    sourceMessageIds: [],
    dependencies: [],
    state: "queued",
    revision: 1,
    assignmentCount: 0,
    error: null,
  }));
  const workA: ChannelAssignment[] = subtasksA.slice(0, 2).map(
    (task): ChannelAssignment => ({
      ...leadAssignmentA,
      id: randomUUID(),
      taskId: task.id,
      agentId: task.ownerAgentId ?? "",
      taskRevision: task.revision,
      requestMessageId: task.requestMessageId,
      deliveryId: null,
      turnId: null,
      state: "running",
    }),
  );
  serviceInstance.store.update(serviceInstance.store.get(channelA), {
    tasks: [{ ...rootA, state: "waiting", dependencies: subtasksA.map((task) => task.id) }, ...subtasksA],
    assignments: [{ ...leadAssignmentA, state: "completed" }, ...workA],
  });
  const firstWaits = serviceInstance.taskWaits(channelA, serviceInstance.store.tasks(channelA));
  report.channelDefault = {
    waits: firstWaits.map((wait) => wait.reason),
    active: serviceInstance.store.assignments(channelA).filter(active).length,
  };
  assert.deepEqual(report.channelDefault, { waits: ["channel-full", "channel-full", "channel-full"], active: 2 });
  await runCauseEffect(serviceInstance.wake(channelA));
  assert.equal(serviceInstance.store.assignments(channelA).filter(active).length, 2);
  assert.ok(!serviceInstance.store.assignments(channelA).some((item) => item.taskId === subtasksA[2]?.id));

  assert.equal(changes, 0);
  await runCauseEffect(setting.set({ channelId: channelA, running: 4, perRequest: null }));
  assert.equal(changes, 1);
  assert.deepEqual(hostLimits.limits(channelA), { running: 4, perRequest: CHANNEL_ASSIGNMENT_LIMIT });
  await runCauseEffect(serviceInstance.wake(channelA));
  const raisedUntil = Date.now() + WAIT_MS;
  while (serviceInstance.store.assignments(channelA).filter(active).length < 4 && Date.now() < raisedUntil)
    await new Promise((done) => setImmediate(done));
  const activeRaised = serviceInstance.store.assignments(channelA).filter(active);
  const raisedWaits = serviceInstance.taskWaits(channelA, serviceInstance.store.tasks(channelA));
  report.channelRaised = {
    active: activeRaised.length,
    waits: raisedWaits.map((wait) => wait.reason),
    fifthQueued: !activeRaised.some((item) => item.taskId === subtasksA[4]?.id),
  };
  assert.deepEqual(report.channelRaised, { active: 4, waits: ["channel-full"], fifthQueued: true });
  const lastWait = raisedWaits[0];
  assert.ok(lastWait && lastWait.reason === "channel-full");
  assert.equal(lastWait.workingAgentIds?.length, 4);

  await runCauseEffect(setting.set({ channelId: channelA, running: 1, perRequest: null }));
  assert.equal(changes, 2);
  await runCauseEffect(serviceInstance.wake(channelA));
  const activeBeforeLower = serviceInstance.store.assignments(channelA).filter(active).length;
  const completedA = new Set(activeRaised.slice(0, 3).map((item) => item.taskId));
  const currentAssignmentsA = serviceInstance.store.assignments(channelA);
  serviceInstance.store.update(serviceInstance.store.get(channelA), {
    tasks: serviceInstance.store
      .tasks(channelA)
      .map((task) => (completedA.has(task.id) ? { ...task, state: "completed" } : task)),
    assignments: currentAssignmentsA.map((item) =>
      completedA.has(item.taskId) ? { ...item, state: "completed" } : item,
    ),
  });
  await runCauseEffect(serviceInstance.wake(channelA));
  const afterOne = serviceInstance.store.assignments(channelA).filter(active).length;
  const remaining = currentAssignmentsA.filter((item) => !completedA.has(item.taskId));
  const remainingIds = new Set(remaining.map((item) => item.taskId));
  serviceInstance.store.update(serviceInstance.store.get(channelA), {
    tasks: serviceInstance.store
      .tasks(channelA)
      .map((task) => (remainingIds.has(task.id) ? { ...task, state: "completed" } : task)),
    assignments: serviceInstance.store
      .assignments(channelA)
      .map((item) => (remainingIds.has(item.taskId) ? { ...item, state: "completed" } : item)),
  });
  await runCauseEffect(serviceInstance.wake(channelA));
  const afterLast = await until(() => {
    const started = serviceInstance.store.assignments(channelA).filter(active);
    return started.length === 1 && started[0]?.taskId === subtasksA[4]?.id ? started.length : undefined;
  }, "the fifth subtask to start after the others completed");
  report.channelLowered = { activeBefore: activeBeforeLower, activeAfterOne: afterOne, afterLast };
  assert.deepEqual(report.channelLowered, { activeBefore: 4, activeAfterOne: 1, afterLast: 1 });

  const channelB = await createChannel("Beta", leadB, workersB);
  const rootB = await rootTask(channelB);
  const leadAssignmentB = await until(
    () => serviceInstance.store.assignments(channelB).find((item) => item.taskId === rootB.id && active(item)),
    "the lead assignment in Beta",
  );
  const subtasksB: ChannelTask[] = workersB.map((worker, index) => ({
    ...rootB,
    id: randomUUID(),
    parentTaskId: rootB.id,
    ownerAgentId: worker.id,
    requestMessageId: randomUUID(),
    instruction: `Beta part ${index + 1}.`,
    sourceMessageIds: [],
    dependencies: [],
    state: "queued",
    revision: 1,
    assignmentCount: 0,
    error: null,
  }));
  const workB: ChannelAssignment[] = subtasksB.slice(0, 2).map(
    (task): ChannelAssignment => ({
      ...leadAssignmentB,
      id: randomUUID(),
      taskId: task.id,
      agentId: task.ownerAgentId ?? "",
      taskRevision: task.revision,
      requestMessageId: task.requestMessageId,
      deliveryId: null,
      turnId: null,
      state: "running",
    }),
  );
  serviceInstance.store.update(serviceInstance.store.get(channelB), {
    tasks: [{ ...rootB, state: "waiting", dependencies: subtasksB.map((task) => task.id) }, ...subtasksB],
    assignments: [{ ...leadAssignmentB, state: "completed" }, ...workB],
  });
  const waitsB = serviceInstance.taskWaits(channelB, serviceInstance.store.tasks(channelB));
  report.otherChannelRemainsDefault =
    hostLimits.limits(channelB).running === CHANNEL_PARALLEL_LIMIT &&
    waitsB.length === 1 &&
    waitsB[0]?.reason === "channel-full";
  assert.ok(report.otherChannelRemainsDefault);

  await runCauseEffect(setting.set({ channelId: channelA, running: 2, perRequest: null }));
  await runCauseEffect(setting.set({ channelId: channelA, running: null, perRequest: null }));
  assert.equal(changes, 4);
  await runCauseEffect(setting.set({ channelId: channelA, running: 4, perRequest: 12 }));
  const reloaded = new HostChannelAssignmentLimitsPreferenceStore(storePath);
  await runCauseEffect(reloaded.load());
  assert.deepEqual(reloaded.limits(channelA), { running: 4, perRequest: 12 });
  await runCauseEffect(setting.set({ channelId: channelA, running: null, perRequest: null }));
  const cleared = new HostChannelAssignmentLimitsPreferenceStore(storePath);
  await runCauseEffect(cleared.load());
  assert.deepEqual(cleared.limits(channelA), {
    running: CHANNEL_PARALLEL_LIMIT,
    perRequest: CHANNEL_ASSIGNMENT_LIMIT,
  });
  report.stored = {
    running: 4,
    perRequest: 12,
    cleared: true,
    changes,
  };

  const channelC = await createChannel("Gamma", leadC, workersC);
  const turnC = await runningTurn(channelC, "turn-c");
  serviceInstance.store.update(serviceInstance.store.get(channelC), {
    tasks: [{ ...turnC.task, assignmentCount: 11 }],
    assignments: [{ ...turnC.assignment, state: "running", turnId: "turn-c", taskRevision: turnC.task.revision }],
  });
  await runCauseEffect(setting.set({ channelId: channelC, running: null, perRequest: 12 }));
  const firstAssign = await runCauseEffect(
    serviceInstance.tool(channelC, leadC.id, "turn-c", "call-c-1", "channel_assign", {
      recipientAgentId: workersC[0]?.id,
      task: "Do part one of Gamma.",
      expectedResult: "Part one is done.",
      sourceMessageIds: [turnC.task.requestMessageId],
    }),
  );
  const afterFirst = serviceInstance.store.tasks(channelC).find((item) => item.id === turnC.task.id);
  assert.ok(
    firstAssign &&
      typeof firstAssign === "object" &&
      "accepted" in firstAssign &&
      firstAssign.accepted === true &&
      afterFirst?.assignmentCount === 12,
  );
  const freshAssignment = await until(
    () => serviceInstance.store.assignments(channelC).find((item) => item.taskId === turnC.task.id && active(item)),
    "the lead assignment after the first assignment",
  );
  const currentRoot = serviceInstance.store.tasks(channelC).find((item) => item.id === turnC.task.id);
  assert.ok(currentRoot);
  serviceInstance.store.update(serviceInstance.store.get(channelC), {
    tasks: [{ ...currentRoot, state: "running", revision: currentRoot.revision + 1 }],
    assignments: [{ ...freshAssignment, state: "running", turnId: "turn-c", taskRevision: currentRoot.revision + 1 }],
  });
  const secondAssign = await runCauseEffect(
    serviceInstance.tool(channelC, leadC.id, "turn-c", "call-c-2", "channel_assign", {
      recipientAgentId: workersC[1]?.id,
      task: "Do part two of Gamma.",
      expectedResult: "Part two is done.",
      sourceMessageIds: [turnC.task.requestMessageId],
    }),
  );
  const pausedC = serviceInstance.store.tasks(channelC).find((item) => item.id === turnC.task.id);
  assert.ok(
    secondAssign &&
      typeof secondAssign === "object" &&
      "accepted" in secondAssign &&
      secondAssign.accepted === false &&
      pausedC?.state === "paused" &&
      pausedC.error === CHANNEL_ASSIGNMENT_LIMIT_ERROR &&
      pausedC.assignmentCount === 12,
  );
  report.perRequest = {
    raisedAccepted: true,
    raisedCount: 12,
    refusedState: pausedC.state,
    refusedError: pausedC.error ?? "",
  };

  const channelD = await createChannel("Delta", leadD, workersD);
  const turnD = await runningTurn(channelD, "turn-d");
  serviceInstance.store.update(serviceInstance.store.get(channelD), {
    tasks: [{ ...turnD.task, assignmentCount: CHANNEL_ASSIGNMENT_LIMIT }],
  });
  const refusedD = await runCauseEffect(
    serviceInstance.tool(channelD, leadD.id, "turn-d", "call-d-1", "channel_assign", {
      recipientAgentId: workersD[0]?.id,
      task: "Do part one of Delta.",
      expectedResult: "Part one is done.",
      sourceMessageIds: [turnD.task.requestMessageId],
    }),
  );
  const pausedD = serviceInstance.store.tasks(channelD).find((item) => item.id === turnD.task.id);
  assert.ok(
    refusedD &&
      typeof refusedD === "object" &&
      "accepted" in refusedD &&
      refusedD.accepted === false &&
      pausedD?.state === "paused" &&
      pausedD.error === CHANNEL_ASSIGNMENT_LIMIT_ERROR,
  );
  report.perRequestDefault = { refusedState: pausedD.state, refusedError: pausedD.error ?? "" };

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  if (service) await Effect.runPromise(service.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
