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

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-follow-up-budget-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;
const PARENT_CHANGED = "The parent request changed.";

interface CaseReport {
  rootAssignmentCountBefore: number;
  rootAssignmentCountAfter: number;
  rootRevisionBefore?: number;
  rootRevisionAfter?: number;
  subtaskStates: string[];
  subtaskErrors: (string | null)[];
}
interface Report {
  cases: Record<string, CaseReport>;
  guard: {
    acceptedHandoffs: number;
    ninthAccepted: boolean | null;
    rootState: string;
    rootError: string | null;
  } | null;
  passed: boolean;
  failure?: string;
}
const report: Report = { cases: {}, guard: null, passed: false };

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
const writer = agent("agent-writer", "Ana");
const reviewer = agent("agent-reviewer", "Ben");
const agents = [lead, writer, reviewer];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-follow-up-budget-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;
let routingAnswer = "";
let routingCalls = 0;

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
      generate: () =>
        Effect.sync(() => {
          routingCalls += 1;
          return routingAnswer;
        }),
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: () => false,
      channelTurnLimit: () => 10,
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;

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

  const agentMessage = (channelId: string, taskId: string, author: AgentSummary, text: string): ChannelMessage => {
    const id = randomUUID();
    return {
      id,
      channelId,
      taskId,
      author: { kind: "agent", id: author.id, name: author.name },
      sequence: 0,
      superseded: false,
      message: { id, text, author: "system", createdAt: new Date().toISOString(), status: "completed" },
    };
  };

  const startTask = async (name: string) => {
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
    return { channelId, root, leadTurn };
  };

  const withSubtasks = async (name: string, rootPatch: Partial<ChannelTask>) => {
    const { channelId, root, leadTurn } = await startTask(name);
    const subtask = (owner: AgentSummary, instruction: string): ChannelTask => ({
      ...root,
      id: randomUUID(),
      parentTaskId: root.id,
      ownerAgentId: owner.id,
      instruction,
      sourceMessageIds: [],
      dependencies: [],
      state: "queued",
      error: null,
      revision: 1,
      assignmentCount: 0,
    });
    const subtasks = [subtask(writer, "Write the launch notes."), subtask(reviewer, "Check the launch date.")];
    const rootMessage = agentMessage(channelId, root.id, lead, "I gave the notes and the date check to the team.");
    const subtaskMessage = agentMessage(channelId, subtasks[0]?.id ?? "", writer, "I started the launch notes.");
    const storedRoot: ChannelTask = {
      ...root,
      state: "waiting",
      dependencies: subtasks.map((item) => item.id),
      ...rootPatch,
    };
    service.store.update(service.store.get(channelId), {
      tasks: [storedRoot, ...subtasks],
      assignments: [{ ...leadTurn, state: "completed" }],
      messages: [rootMessage, subtaskMessage],
    });
    return { channelId, root: storedRoot, subtasks, rootMessage, subtaskMessage };
  };

  const settle = (channelId: string) =>
    service.store.update(service.store.get(channelId), {
      assignments: service.store
        .assignments(channelId)
        .filter(active)
        .map((item) => ({ ...item, state: "completed" as const })),
    });

  const outcome = (
    channelId: string,
    before: ChannelTask,
    subtaskIds: readonly string[],
    after = service.store.tasks(channelId),
  ): CaseReport => {
    const root = after.find((task) => task.id === before.id);
    assert.ok(root, "The root task is gone.");
    const subtasks = subtaskIds.map((id) => after.find((task) => task.id === id));
    return {
      rootAssignmentCountBefore: before.assignmentCount,
      rootAssignmentCountAfter: root.assignmentCount,
      rootRevisionBefore: before.revision,
      rootRevisionAfter: root.revision,
      subtaskStates: subtasks.map((task) => task?.state ?? "missing"),
      subtaskErrors: subtasks.map((task) => task?.error ?? null),
    };
  };

  const limitStopped = await withSubtasks("Typed continue", {
    state: "paused",
    error: CHANNEL_ASSIGNMENT_LIMIT_ERROR,
    assignmentCount: CHANNEL_ASSIGNMENT_LIMIT,
  });
  await send(limitStopped.channelId, "continue", null);
  await until(
    () =>
      service.store
        .tasks(limitStopped.channelId)
        .find((task) => task.id === limitStopped.root.id && task.state !== "paused"),
    "the root to continue",
  );
  report.cases.typedContinue = outcome(limitStopped.channelId, limitStopped.root, []);
  assert.equal(report.cases.typedContinue.rootAssignmentCountAfter, 0, "A typed continue kept the assignment count.");
  settle(limitStopped.channelId);

  const replyRoot = await withSubtasks("Reply to the lead", { assignmentCount: 3 });
  await send(replyRoot.channelId, "Please also add the pricing.", replyRoot.rootMessage.id);
  await until(
    () =>
      service.store
        .tasks(replyRoot.channelId)
        .find((task) => task.id === replyRoot.root.id && task.state !== "waiting"),
    "the root to take the follow-up",
  );
  report.cases.replyToRoot = outcome(
    replyRoot.channelId,
    replyRoot.root,
    replyRoot.subtasks.map((task) => task.id),
  );
  assert.equal(report.cases.replyToRoot.rootAssignmentCountAfter, 0, "A follow-up to the lead kept the count.");
  assert.deepEqual(report.cases.replyToRoot.subtaskErrors, [PARENT_CHANGED, PARENT_CHANGED]);
  settle(replyRoot.channelId);

  const replySubtask = await withSubtasks("Reply to a member", { assignmentCount: 5 });
  await send(replySubtask.channelId, "Make the notes shorter.", replySubtask.subtaskMessage.id);
  await until(
    () =>
      service.store
        .assignments(replySubtask.channelId)
        .find((item) => item.taskId === replySubtask.subtasks[0]?.id && active(item)),
    "the subtask to take the follow-up",
  );
  report.cases.replyToSubtask = outcome(replySubtask.channelId, replySubtask.root, [
    replySubtask.subtasks[0]?.id ?? "",
  ]);
  assert.equal(report.cases.replyToSubtask.rootAssignmentCountAfter, 0, "A follow-up to a member kept the count.");
  assert.equal(
    report.cases.replyToSubtask.rootRevisionAfter,
    replySubtask.root.revision,
    "The reset changed the revision of the root, so its running turn would be stale.",
  );
  settle(replySubtask.channelId);

  const routed = await withSubtasks("Routed follow-up", { assignmentCount: 6 });
  routingAnswer = JSON.stringify({ taskId: routed.root.id });
  const routedCalls = routingCalls;
  await send(routed.channelId, "Add a pricing table too.", null);
  const routedTasks = await until(() => {
    const tasks = service.store.tasks(routed.channelId);
    return tasks.find((task) => task.id === routed.root.id)?.state === "queued" ? tasks : undefined;
  }, "the lead to route the follow-up to the open task");
  assert.equal(routingCalls, routedCalls + 1, "The follow-up did not go through lead routing.");
  report.cases.leadRouting = outcome(
    routed.channelId,
    routed.root,
    routed.subtasks.map((task) => task.id),
    routedTasks,
  );
  assert.equal(report.cases.leadRouting.rootAssignmentCountAfter, 0, "A routed follow-up kept the count.");
  assert.deepEqual(report.cases.leadRouting.subtaskErrors, [PARENT_CHANGED, PARENT_CHANGED]);
  settle(routed.channelId);

  const routine = await withSubtasks("Routine request", { assignmentCount: 4 });
  routingAnswer = JSON.stringify({ taskId: routine.root.id });
  const routineCalls = routingCalls;
  await runCauseEffect(
    service.command(
      {
        type: "request",
        operationId: randomUUID(),
        channelId: routine.channelId,
        text: "Check the launch notes again.",
        recipientAgentId: null,
        requestMessageId: randomUUID(),
        origin: { kind: "routine", routineId: "routine-e2e", routineName: "Daily check", runId: randomUUID() },
      },
      PERSON,
    ),
  );
  const routineTasks = await until(() => {
    const tasks = service.store.tasks(routine.channelId);
    return routingCalls > routineCalls && tasks.find((task) => task.id === routine.root.id)?.state === "queued"
      ? tasks
      : undefined;
  }, "the lead to route the routine request to the open task");
  report.cases.routineRequest = outcome(routine.channelId, routine.root, [], routineTasks);
  assert.equal(report.cases.routineRequest.rootAssignmentCountAfter, 4, "A routine request reset the count.");
  settle(routine.channelId);

  const guarded = await startTask("Limit still stops a loop");
  const turnId = randomUUID();
  const runLead = () => {
    const root = service.store.tasks(guarded.channelId).find((task) => task.id === guarded.root.id);
    assert.ok(root);
    service.store.update(service.store.get(guarded.channelId), {
      tasks: [{ ...root, state: "running", error: null }],
      assignments: [{ ...guarded.leadTurn, state: "running", turnId, taskRevision: root.revision }],
    });
  };
  const sourceMessageId = guarded.root.requestMessageId;
  let acceptedHandoffs = 0;
  let ninthAccepted: unknown = null;
  for (let attempt = 0; attempt <= CHANNEL_ASSIGNMENT_LIMIT; attempt++) {
    runLead();
    const answer = await runCauseEffect(
      service.tool(guarded.channelId, lead.id, turnId, randomUUID(), "channel_assign", {
        recipientAgentId: attempt % 2 ? reviewer.id : writer.id,
        task: `Part ${attempt + 1} of the launch notes.`,
        expectedResult: "A short draft.",
        sourceMessageIds: [sourceMessageId],
      }),
    );
    const accepted = typeof answer === "object" && answer !== null && "accepted" in answer ? answer.accepted : null;
    if (attempt < CHANNEL_ASSIGNMENT_LIMIT) {
      assert.equal(accepted, true, `Handoff ${attempt + 1} was refused.`);
      acceptedHandoffs += 1;
    } else ninthAccepted = accepted;
  }
  const guardedRoot = service.store.tasks(guarded.channelId).find((task) => task.id === guarded.root.id);
  assert.ok(guardedRoot);
  report.guard = {
    acceptedHandoffs,
    ninthAccepted: typeof ninthAccepted === "boolean" ? ninthAccepted : null,
    rootState: guardedRoot.state,
    rootError: guardedRoot.error,
  };
  assert.equal(ninthAccepted, false, "The handoff after the limit was accepted.");
  assert.equal(guardedRoot.state, "paused");
  assert.equal(guardedRoot.error, CHANNEL_ASSIGNMENT_LIMIT_ERROR);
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
