import assert from "node:assert/strict";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, type ConversationMessage } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { deliveryPromptInput } from "../src/backend/agent/delivery-content";
import type { OpenBotToolResponse } from "../src/backend/agent/routine-tools";
import { toolGuidance } from "../src/backend/agent/tool-guidance";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { AgentTasks, DELETE_TASK_TOOL, LIST_TASKS_TOOL } from "../src/backend/agent-tasks/agent-tasks";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { databaseRow, requiredNumberColumn } from "../src/backend/database/database-rows";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "task-delete-compaction-e2e");

interface StepReport {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: StepReport[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const detail = await run();
    report.steps.push({ name, passed: true, detail });
    return detail;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function body(response: OpenBotToolResponse | null): { success: boolean; value: DynamicRecord } {
  assert.ok(response, "AgentTasks returns a tool response.");
  const item = response.contentItems[0];
  assert.ok(item && item.type === "inputText", "The tool response is text.");
  const value = JSON.parse(item.text);
  assert.ok(isDynamicRecord(value), "The tool response is a JSON object.");
  return { success: response.success, value };
}

function countQuery(database: OpenBotDatabase, sql: string, ...params: Array<string | number>): number {
  const row = databaseRow(database.connection.prepare(sql).get(...params));
  return row ? requiredNumberColumn(row, "total") : 0;
}

function pragmaNumber(database: OpenBotDatabase, pragma: "auto_vacuum" | "freelist_count"): number {
  const row = databaseRow(database.connection.prepare(`PRAGMA ${pragma}`).get());
  return row ? requiredNumberColumn(row, pragma) : 0;
}

function heavyMessages(prefix: string, count: number): ConversationMessage[] {
  const payload = `${prefix}-chunk-`.padEnd(16_000, "x");
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-msg-${index}`,
    author: "assistant",
    source: "assistant",
    text: `${payload}-${index}`,
    createdAt: new Date(Date.parse("2026-12-01T10:00:00.000Z") + index * 1000).toISOString(),
    status: "completed",
  }));
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

const root = await mkdtemp(join(tmpdir(), "openbot-task-delete-compaction-"));
const stateDir = join(root, "state");
const homeDir = join(root, "home");
const database = new OpenBotDatabase(stateDir);
const store = new AgentStore(stateDir, homeDir, database);
const mailbox = new MailboxStore(stateDir, store.sharedRoot, database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  requestTimeoutMs: 5_000,
  preferredProvider: "codex",
  offProviders: [...AGENT_PROVIDERS],
});
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const threads = new AgentThreadStore(database);
const events: AgentEvent[] = [];
const tasks = new AgentTasks({
  store: threads,
  mailbox,
  conversation,
  hooks: {
    emit: (event) => events.push(event),
    agent: (agentId) => store.list().find((agent) => agent.id === agentId),
    defaultTaskLimit: () => 4,
    hold: () => null,
    queued: () => {},
    turnActive: () => false,
    archived: () => Effect.void,
    turnAnswer: () => null,
    closeTask: (agentId, taskId) => agents.closeTask({ agentId, taskId }),
    deleteTask: (agentId, taskId) => agents.deleteTask({ agentId, taskId }),
    fork: (work) => {
      Effect.runFork(work);
    },
  },
});

async function callTaskTool(
  agentId: string,
  tool: string,
  args: unknown,
  options: { callerTaskId?: string | null; inExecutionThread?: boolean } = {},
) {
  const response = await runCauseEffect(
    tasks.handleTool(
      {
        threadId: `thread-${agentId}`,
        turnId: `turn-${crypto.randomUUID()}`,
        callId: crypto.randomUUID(),
        namespace: "openbot",
        tool,
        arguments: args,
      },
      {
        agentId,
        taskId: options.callerTaskId ?? null,
        inExecutionThread: options.inExecutionThread ?? false,
        requesterIds: [],
      },
    ),
  );
  return body(response);
}

try {
  await runCauseEffect(agents.initialize());

  await step("New databases open with PRAGMA auto_vacuum = INCREMENTAL", async () => {
    const mode = pragmaNumber(database, "auto_vacuum");
    assert.equal(mode, 2);
    return { mode };
  });

  const alpha = await runCauseEffect(
    store.createAgent({
      name: "Coordinator",
      description: "Deletes finished tasks across agents.",
      avatarSeed: "alpha",
      avatarHue: null,
    }),
  );
  const beta = await runCauseEffect(
    store.createAgent({
      name: "Worker",
      description: "Runs started tasks.",
      avatarSeed: "beta",
      avatarHue: null,
    }),
  );

  const alphaTask = threads.create({ agentId: alpha.id, origin: "agent", title: "Alpha task", titleSource: "agent" });
  threads.setOutcome(alphaTask.taskId, "completed");
  threads.close(alphaTask.taskId);

  const betaDoneA = threads.create({ agentId: beta.id, origin: "agent", title: "Beta done A", titleSource: "agent" });
  const betaDoneB = threads.create({ agentId: beta.id, origin: "agent", title: "Beta done B", titleSource: "agent" });
  const betaInterrupted = threads.create({
    agentId: beta.id,
    origin: "agent",
    title: "Beta interrupted",
    titleSource: "agent",
  });
  const betaRunning = threads.create({
    agentId: beta.id,
    origin: "agent",
    title: "Beta running",
    titleSource: "agent",
  });
  const betaUserSide = threads.create({
    agentId: beta.id,
    origin: "user",
    title: "User side thread",
    titleSource: "auto",
  });
  const betaRoutine = threads.create({
    agentId: beta.id,
    origin: "agent",
    title: "Routine thread",
    titleSource: "agent",
    routineId: "routine-1",
  });

  for (const [index, record] of [betaDoneA, betaDoneB].entries()) {
    database.persistConversationChanges({
      agentId: beta.id,
      threadId: record.threadId,
      activeTurnId: null,
      changedMessages: heavyMessages(`heavy-${index}`, 90),
      eventType: "conversation.snapshot-updated",
    });
    threads.setOutcome(record.taskId, "completed");
    threads.close(record.taskId);
  }
  threads.setOutcome(betaInterrupted.taskId, "interrupted");
  threads.close(betaInterrupted.taskId);

  const runningReceipt = await runCauseEffect(
    mailbox.enqueue({
      sender: { kind: "agent", agentId: beta.id },
      taskId: betaRunning.taskId,
      recipientAgentIds: [beta.id],
      text: "Still working",
    }),
  );
  const runningDelivery = runningReceipt.deliveries[0];
  assert.ok(runningDelivery, "The running task has a delivery.");
  await runCauseEffect(mailbox.markStarting(runningDelivery.id));
  await runCauseEffect(mailbox.markRunning(runningDelivery.id, "running-turn-1"));

  await step("list_tasks scopes by agentId, state, outcome, and excludes user/routine threads", async () => {
    const own = await callTaskTool(alpha.id, LIST_TASKS_TOOL, {});
    assert.equal(own.success, true);
    assert.equal(own.value.total, 1);
    assert.ok(Array.isArray(own.value.tasks));
    assert.equal(own.value.tasks.length, 1);
    assert.equal(isDynamicRecord(own.value.tasks[0]) ? own.value.tasks[0].taskId : null, alphaTask.taskId);

    const page1 = await callTaskTool(alpha.id, LIST_TASKS_TOOL, {
      agentId: beta.id,
      state: "archived",
      outcome: "completed",
      limit: 1,
      offset: 0,
    });
    assert.equal(page1.success, true);
    assert.equal(page1.value.total, 2);
    assert.equal(page1.value.returned, 1);
    assert.equal(page1.value.hasMore, true);

    const allBeta = await callTaskTool(alpha.id, LIST_TASKS_TOOL, { agentId: beta.id, state: "all" });
    assert.equal(allBeta.success, true);
    assert.equal(allBeta.value.total, 4);
    assert.ok(Array.isArray(allBeta.value.tasks));
    const listedIds = allBeta.value.tasks.map((entry) => (isDynamicRecord(entry) ? String(entry.taskId) : ""));
    assert.ok(!listedIds.includes(betaUserSide.taskId), "User side threads are omitted.");
    assert.ok(!listedIds.includes(betaRoutine.taskId), "Routine threads are omitted.");
    const runningItem = allBeta.value.tasks.find(
      (entry) => isDynamicRecord(entry) && entry.taskId === betaRunning.taskId,
    );
    assert.ok(isDynamicRecord(runningItem));
    assert.equal(runningItem.state, "running");
    assert.equal(runningItem.deletable, false);
    return { alphaTotal: own.value.total, betaStartedTotal: allBeta.value.total };
  });

  await step("delete_task refuses user threads, routine threads, self-deletion, and active tasks", async () => {
    const userRefusal = await callTaskTool(alpha.id, DELETE_TASK_TOOL, {
      agentId: beta.id,
      taskId: betaUserSide.taskId,
    });
    assert.equal(userRefusal.success, false);

    const routineRefusal = await callTaskTool(alpha.id, DELETE_TASK_TOOL, {
      agentId: beta.id,
      taskId: betaRoutine.taskId,
    });
    assert.equal(routineRefusal.success, false);

    const selfRefusal = await callTaskTool(
      beta.id,
      DELETE_TASK_TOOL,
      { taskId: betaDoneA.taskId },
      { callerTaskId: betaDoneA.taskId, inExecutionThread: true },
    );
    assert.equal(selfRefusal.success, false);

    const runningRefusal = await callTaskTool(alpha.id, DELETE_TASK_TOOL, {
      agentId: beta.id,
      taskId: betaRunning.taskId,
    });
    assert.equal(runningRefusal.success, false);
    return {
      userRefusal: userRefusal.success,
      routineRefusal: routineRefusal.success,
      selfRefusal: selfRefusal.success,
      runningRefusal: runningRefusal.success,
    };
  });

  await step(
    "delete_task removes completed tasks across agents and incremental compaction shrinks openbot.db",
    async () => {
      database.connection.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      const sizeBefore = statSync(database.path).size;

      const deletedA = await callTaskTool(alpha.id, DELETE_TASK_TOOL, {
        agentId: beta.id,
        taskId: betaDoneA.taskId,
      });
      assert.equal(deletedA.success, true);
      assert.equal(deletedA.value.state, "deleted");

      const deletedB = await callTaskTool(alpha.id, DELETE_TASK_TOOL, {
        agentId: beta.id,
        taskId: betaDoneB.taskId,
      });
      assert.equal(deletedB.success, true);
      assert.equal(deletedB.value.state, "deleted");

      for (const removed of [betaDoneA, betaDoneB]) {
        assert.equal(
          countQuery(
            database,
            "SELECT COUNT(*) AS total FROM projection_agent_threads WHERE thread_id = ?",
            removed.threadId,
          ),
          0,
        );
        assert.equal(
          countQuery(
            database,
            "SELECT COUNT(*) AS total FROM projection_threads WHERE thread_id = ?",
            removed.threadId,
          ),
          0,
        );
        assert.equal(
          countQuery(
            database,
            "SELECT COUNT(*) AS total FROM projection_thread_messages WHERE thread_id = ?",
            removed.threadId,
          ),
          0,
        );
        assert.equal(
          countQuery(
            database,
            "SELECT COUNT(*) AS total FROM orchestration_events WHERE aggregate_type = 'thread' AND aggregate_id = ?",
            removed.threadId,
          ),
          0,
        );
        assert.equal(
          countQuery(
            database,
            "SELECT COUNT(*) AS total FROM orchestration_events WHERE aggregate_type = 'agent-thread' AND aggregate_id = ?",
            removed.threadId,
          ),
          0,
        );
      }

      let freelist = pragmaNumber(database, "freelist_count");
      for (let pass = 0; pass < 10 && freelist > 0; pass++) {
        const reclaimed = database.reclaimFreePages(4096);
        freelist = reclaimed.freelistAfter;
        if (reclaimed.reclaimedPages === 0) break;
      }
      assert.equal(freelist, 0);
      database.connection.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      const sizeAfter = statSync(database.path).size;
      assert.ok(sizeAfter < sizeBefore, `Expected ${sizeAfter} to be smaller than ${sizeBefore}.`);
      return { sizeBefore, sizeAfter, reclaimedBytes: sizeBefore - sizeAfter };
    },
  );

  await step("Task report prompt and tool guidance teach openbot.delete_task and openbot.list_tasks", async () => {
    const dummyReceipt = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: alpha.id },
        senderTaskId: alphaTask.taskId,
        recipientAgentIds: [alpha.id],
        text: "Finished checking.",
        expectsReply: false,
      }),
    );
    const deliveryId = dummyReceipt.deliveries[0]?.id;
    assert.ok(deliveryId);
    const context = mailbox.getDelivery(deliveryId);
    assert.ok(context);
    const promptItems = deliveryPromptInput(context, {
      agentNames: new Map([[alpha.id, alpha.name]]),
      snapshot: { agentId: alpha.id, threadId: null, activeTurnId: null, revision: 0, messages: [] },
      routineRun: null,
      taskReport: {
        taskId: alphaTask.taskId,
        title: alphaTask.title,
        outcome: "completed",
        closed: false,
        stillRunning: [],
      },
      taskReportWaiting: [],
    });
    const promptText = promptItems.map((item) => (item.type === "text" ? item.text : "")).join("\n");
    assert.ok(promptText.includes("openbot.delete_task"), "Task report prompt teaches openbot.delete_task.");
    const deleteGuidance = toolGuidance("openbot", DELETE_TASK_TOOL).join("\n");
    const listGuidance = toolGuidance("openbot", LIST_TASKS_TOOL).join("\n");
    assert.ok(deleteGuidance.includes("openbot.delete_task"));
    assert.ok(listGuidance.includes("openbot.list_tasks"));
    return { hasPromptInstruction: true, hasGuidance: true };
  });

  report.passed = true;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  conversation.dispose();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }).catch(() => {});
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
