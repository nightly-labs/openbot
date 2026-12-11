import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { deliveryPromptInput } from "../src/backend/agent/delivery-content";
import type { OpenBotToolResponse } from "../src/backend/agent/routine-tools";
import { AgentStore } from "../src/backend/agent-store";
import { AgentTasks } from "../src/backend/agent-tasks/agent-tasks";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { promptMessage } from "../src/backend/conversation-snapshots";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "agent-task-report-e2e");
const REPORT_TOOL = "report_to_agent";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function answer(response: OpenBotToolResponse | null): { success: boolean; text: string } {
  assert.ok(response, "AgentTasks answers report_to_agent.");
  const item = response.contentItems[0];
  return { success: response.success, text: item && item.type === "inputText" ? item.text : "" };
}

const root = await mkdtemp(join(tmpdir(), "openbot-agent-task-report-"));
const database = new OpenBotDatabase(join(root, "state"));
const store = new AgentStore(join(root, "state"), join(root, "home"), database);
const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const queued: string[] = [];
const tasks = new AgentTasks({
  store: new AgentThreadStore(database),
  mailbox,
  conversation,
  hooks: {
    emit: () => {},
    agent: (agentId) => store.list().find((agent) => agent.id === agentId),
    defaultTaskLimit: () => 4,
    hold: () => null,
    queued: (agentId) => queued.push(agentId),
    turnActive: () => true,
    archived: () => Effect.void,
    turnAnswer: () => null,
    closeTask: () => Effect.void,
    fork: (work) => {
      Effect.runFork(work);
    },
  },
});

function callReport(
  agentId: string,
  threadId: string,
  caller: { inExecutionThread: boolean; taskId: string | null },
  args: unknown,
) {
  return Effect.runPromise(
    tasks.handleTool(
      {
        threadId,
        turnId: crypto.randomUUID(),
        callId: crypto.randomUUID(),
        namespace: "openbot",
        tool: REPORT_TOOL,
        arguments: args,
      },
      { agentId, requesterIds: [], ...caller },
    ),
  );
}

function selfUpdates(agentId: string, taskId: string) {
  return mailbox
    .listQueue(agentId)
    .deliveries.filter(
      (delivery) =>
        delivery.sender.kind === "agent" &&
        delivery.sender.agentId === agentId &&
        mailbox.getDelivery(delivery.id)?.senderTaskId === taskId,
    );
}

function promptText(agentId: string, deliveryId: string): string {
  const context = mailbox.getDelivery(deliveryId);
  assert.ok(context, "The update is stored.");
  return deliveryPromptInput(context, {
    agentNames: new Map(store.list().map((agent) => [agent.id, agent.name])),
    snapshot: { agentId, threadId: null, activeTurnId: null, revision: 0, messages: [] },
    routineRun: null,
    taskReport: tasks.taskReport(context.senderTaskId ?? ""),
  })
    .flatMap((item) => (item.type === "text" ? [item.text] : []))
    .join("\n");
}

try {
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agent = await runCauseEffect(
    store.createAgent({ name: "Lead", description: "Starts tasks", avatarSeed: "task-report", avatarHue: null }),
  );
  const started = tasks.create(agent.id, "Review the release notes", "agent");
  const side = tasks.create(agent.id, "Look at the logs", "user");

  await step("A task that the agent started reports a question to the agent's own chat", async () => {
    const result = answer(
      await callReport(
        agent.id,
        started.threadId,
        { inExecutionThread: true, taskId: started.taskId },
        { kind: "question", text: "Should the notes cover the beta too?" },
      ),
    );
    assert.equal(result.success, true, `report_to_agent failed: ${result.text}`);
    const updates = selfUpdates(agent.id, started.taskId);
    assert.equal(updates.length, 1, "One update is queued in the agent's own chat.");
    const update = updates[0];
    assert.ok(update);
    assert.equal(mailbox.taskIdForDelivery(update.id), null, "The update goes to the main chat, not the task.");
    assert.ok(queued.includes(agent.id), "The update starts a drain of the agent's chat.");
    const prompt = promptText(agent.id, update.id);
    assert.ok(prompt.includes("Task update from OpenBot"), "The update is framed as a task update.");
    assert.ok(prompt.includes("its question to you"), "The framing names the kind question.");
    assert.ok(!prompt.includes("ended its turn"), "A mid-turn update does not say that the task ended its turn.");
    assert.ok(prompt.includes("Should the notes cover the beta too?"), "The prompt carries the question.");
    const context = mailbox.getDelivery(update.id);
    assert.ok(context);
    const shown = promptMessage(context, { id: update.id, text: update.text, createdAt: update.createdAt });
    assert.equal(shown.text, "Should the notes cover the beta too?", "The chat shows the text without the mark.");
    assert.equal(shown.exchange?.senderTaskId, started.taskId, "The chat card links to the task.");
    return { deliveryId: update.id };
  });

  await step("A result and a blocker get their own framing", async () => {
    for (const [kind, phrase] of [
      ["result", "a result that it sends before its turn ends"],
      ["blocker", "says what blocks it"],
    ] as const) {
      const before = selfUpdates(agent.id, started.taskId).length;
      const result = answer(
        await callReport(
          agent.id,
          started.threadId,
          { inExecutionThread: true, taskId: started.taskId },
          { kind, text: `E2E ${kind}` },
        ),
      );
      assert.equal(result.success, true, `report_to_agent ${kind} failed: ${result.text}`);
      const update = selfUpdates(agent.id, started.taskId)[before];
      assert.ok(update, `The ${kind} update is queued.`);
      assert.ok(promptText(agent.id, update.id).includes(phrase), `The ${kind} framing is missing.`);
    }
    return { updates: selfUpdates(agent.id, started.taskId).length };
  });

  await step("Only a task that the agent started can report", async () => {
    const before = mailbox.listQueue(agent.id).deliveries.length;
    const fromMainChat = answer(
      await callReport(
        agent.id,
        agent.threadId ?? "",
        { inExecutionThread: false, taskId: null },
        { kind: "result", text: "x" },
      ),
    );
    const fromSideThread = answer(
      await callReport(
        agent.id,
        side.threadId,
        { inExecutionThread: true, taskId: side.taskId },
        { kind: "result", text: "x" },
      ),
    );
    const badKind = answer(
      await callReport(
        agent.id,
        started.threadId,
        { inExecutionThread: true, taskId: started.taskId },
        { kind: "done", text: "x" },
      ),
    );
    assert.equal(fromMainChat.success, false, "The agent's own chat cannot report to itself.");
    assert.equal(fromSideThread.success, false, "A thread that the user started cannot report.");
    assert.equal(badKind.success, false, "An unknown kind is refused.");
    assert.equal(mailbox.listQueue(agent.id).deliveries.length, before, "A refused call queues nothing.");
    return { fromMainChat: fromMainChat.text };
  });

  report.passed = true;
} catch (error) {
  process.exitCode = 1;
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
} finally {
  conversation.dispose();
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}
