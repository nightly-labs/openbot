import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "side-thread-stream-e2e");
const AGENT_ID = "agent-1";
const TASK_ID = "task-1";
const THREAD_ID = "thread-1";
const TURNS = 10;
const MESSAGES_PER_TURN = 100;
const BURSTS = 50;
const DELTAS_PER_BURST = 20;

interface TestWindow {
  window: Window & typeof globalThis;
}
const {
  JSDOM,
}: { JSDOM: new (html: string, options: { pretendToBeVisual: boolean }) => TestWindow } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
  cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
});

const TASKS_MODULE = "../src/renderer/src/features/agent-tasks/agent-tasks-state";
const ROWS_MODULE = "../src/renderer/src/features/conversation/agent-message-rows";

interface ThreadRow {
  id: string;
  kind?: string;
  items?: string[];
  itemIds?: string[];
}

interface ThreadTasks {
  conversation(taskId: string): ConversationSnapshot | undefined;
  openTask(agentId: string, taskId: string): void;
  applyEvent(event: AgentEvent): void;
}

interface ThreadTasksPort {
  listTasks(agentId: string): Promise<{ agentId: string; tasks: never[]; limit: number }>;
  readTask(): Promise<ConversationSnapshot>;
  closeTask(): Promise<never>;
  deleteTask(): Promise<never>;
  markTaskRead(): Promise<never>;
  renameTask(): Promise<never>;
  reopenTask(): Promise<never>;
  startTask(): Promise<never>;
  stopTask(): Promise<never>;
  sendToTask(): Promise<never>;
}

interface ThreadTasksOptions {
  port: () => ThreadTasksPort;
  activeAgentId: () => string | undefined;
  queuedMessageMovable: () => boolean;
  available: () => boolean;
  editable: () => boolean;
  readable: () => boolean;
  branchable: () => boolean;
  filesAccepted: () => boolean;
  repliable: () => boolean;
  messageDeletable: () => boolean;
  pageable: () => boolean;
  aroundReadable: () => boolean;
  archivedPageable: () => boolean;
  queuesListed: () => boolean;
  reloadKey: () => number;
}

interface TasksModule {
  createAgentTasks(options: ThreadTasksOptions): ThreadTasks;
}

interface RowsModule {
  createAgentMessageRows(
    source: () => readonly ConversationMessage[] | undefined,
    ownerAgentId: () => string | undefined,
  ): () => ThreadRow[];
}

const { createEffect, createRoot, flush } = await import("solid-js");
const { createAgentTasks }: TasksModule = await import(TASKS_MODULE);
const { createAgentMessageRows }: RowsModule = await import(ROWS_MODULE);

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
    const detail = await run();
    report.steps.push({ name, passed: true, detail });
    return detail;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function seedMessages(): ConversationMessage[] {
  const messages: ConversationMessage[] = [];
  const createdAt = "2026-12-01T10:00:00.000Z";
  for (let turn = 0; turn < TURNS; turn += 1) {
    const turnId = `turn-${turn}`;
    messages.push({ id: `user-${turn}`, turnId, author: "user", text: `Task ${turn}`, createdAt, status: "completed" });
    for (let index = 1; index < MESSAGES_PER_TURN; index += 1) {
      const commentary = index % 5 !== 0;
      messages.push({
        id: `${turnId}-${index}`,
        turnId,
        author: "assistant",
        text: commentary ? `Step ${index} of turn ${turn}.` : `Reply ${index} of turn ${turn}.`,
        createdAt,
        status: "completed",
        ...(commentary ? { itemType: "commentary" } : {}),
      });
    }
  }
  return messages;
}

function nextFrame(): Promise<void> {
  return new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
}

function nextTask(): Promise<void> {
  return new Promise((done) => setTimeout(done));
}

async function waitFor(label: string, check: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    flush();
    if (check()) return;
    await nextTask();
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function refuse(): Promise<never> {
  return Promise.reject(new Error("Not used in this test."));
}

const seeded = seedMessages();
const snapshot: ConversationSnapshot = {
  agentId: AGENT_ID,
  threadId: THREAD_ID,
  activeTurnId: "turn-live",
  revision: 1,
  messages: seeded,
};

try {
  mkdirSync(OUT, { recursive: true });
  await createRoot(async (dispose) => {
    const tasks = createAgentTasks({
      port: () => ({
        listTasks: (agentId: string) => Promise.resolve({ agentId, tasks: [], limit: 50 }),
        readTask: () => Promise.resolve(structuredClone(snapshot)),
        closeTask: refuse,
        deleteTask: refuse,
        markTaskRead: refuse,
        renameTask: refuse,
        reopenTask: refuse,
        startTask: refuse,
        stopTask: refuse,
        sendToTask: refuse,
      }),
      activeAgentId: () => undefined,
      queuedMessageMovable: () => false,
      available: () => true,
      editable: () => false,
      readable: () => false,
      branchable: () => false,
      filesAccepted: () => false,
      repliable: () => false,
      messageDeletable: () => false,
      pageable: () => false,
      aroundReadable: () => false,
      archivedPageable: () => false,
      queuesListed: () => false,
      reloadKey: () => 0,
    });
    const rows = createAgentMessageRows(
      () => tasks.conversation(TASK_ID)?.messages,
      () => AGENT_ID,
    );
    let viewUpdates = 0;
    createEffect(
      () => rows(),
      () => {
        viewUpdates += 1;
      },
    );
    let revision = snapshot.revision;
    const delta = (messageId: string, text: string, itemType?: string, at = ++revision) => {
      tasks.applyEvent({
        type: "agent-task-conversation-delta",
        taskId: TASK_ID,
        agentId: AGENT_ID,
        threadId: THREAD_ID,
        turnId: "turn-live",
        messageId,
        delta: text,
        createdAt: "2026-12-01T11:00:00.000Z",
        revision: at,
        ...(itemType === undefined ? {} : { itemType }),
      });
      flush();
    };
    const stored = (messageId: string) =>
      tasks.conversation(TASK_ID)?.messages.find((message) => message.id === messageId);
    const liveThinking = () => rows().find((row) => row.id === "thinking:turn-live");

    await step("open a side thread with 1,000 stored messages", async () => {
      tasks.openTask(AGENT_ID, TASK_ID);
      await waitFor("the thread to load", () => tasks.conversation(TASK_ID)?.messages.length === seeded.length);
      const shown = rows();
      assert.equal(shown.filter((row) => row.kind === "thinking").length, TURNS);
      assert.equal(shown.find((row) => row.id === "thinking:turn-0")?.items?.length, 80);
      return { messages: seeded.length, rows: shown.length };
    });

    const firstRow = rows()[0];
    const replyRow = rows().find((row) => row.id === "turn-9-5");
    const streamed: string[] = [];
    const commentaryIds: string[] = [];

    const stream = await step("stream 1,000 deltas in bursts that arrive between two frames", async () => {
      const updatesBefore = viewUpdates;
      const started = performance.now();
      let mostUpdatesInBurst = 0;
      for (let burst = 0; burst < BURSTS; burst += 1) {
        const burstStart = viewUpdates;
        const commentaryId = `live-commentary-${burst}`;
        commentaryIds.push(commentaryId);
        delta(commentaryId, `Checking part ${burst}.`, "commentary");
        for (let index = 1; index < DELTAS_PER_BURST; index += 1) {
          const piece = `w${burst}.${index} `;
          streamed.push(piece);
          delta("live-reply", piece);
        }
        mostUpdatesInBurst = Math.max(mostUpdatesInBurst, viewUpdates - burstStart);
        await nextFrame();
        flush();
      }
      const elapsedMs = Math.round(performance.now() - started);
      assert.equal(mostUpdatesInBurst, 0, "the view must not update before the next frame");
      const updates = viewUpdates - updatesBefore;
      assert.ok(updates <= BURSTS, `the view updated ${updates} times for ${BURSTS} frames`);
      return { deltas: BURSTS * DELTAS_PER_BURST, frames: BURSTS, viewUpdates: updates, elapsedMs };
    });

    await step("keep every streamed piece once and in order", async () => {
      assert.equal(stored("live-reply")?.text, streamed.join(""));
      assert.equal(stored("live-reply")?.status, "streaming");
      assert.deepEqual(liveThinking()?.itemIds, commentaryIds);
      assert.deepEqual(
        liveThinking()?.items,
        commentaryIds.map((_, burst) => `Checking part ${burst}.`),
      );
      return { replyLength: streamed.join("").length, commentaryItems: commentaryIds.length };
    });

    await step("reuse the converted rows of messages that did not change", async () => {
      const after = rows();
      assert.equal(after[0], firstRow, "the first row must be the same object");
      assert.equal(
        after.find((row) => row.id === "turn-9-5"),
        replyRow,
        "an old reply row must be the same object",
      );
      const before = new Map(after.map((row) => [row.id, row]));
      delta("live-reply", "end");
      await nextFrame();
      flush();
      const changed = rows().filter((row) => before.get(row.id) !== row);
      const changedMessages = changed.filter((row) => row.kind !== "thinking");
      assert.deepEqual(
        changedMessages.map((row) => row.id),
        ["live-reply"],
      );
      streamed.push("end");
      return {
        rows: after.length,
        changedMessageRows: changedMessages.length,
        refoldedCommentaryGroups: changed.length - changedMessages.length,
      };
    });

    await step("ignore a delta that is older than the stored revision", async () => {
      const text = stored("live-reply")?.text;
      delta("live-reply", "stale", undefined, revision - 1);
      delta("live-reply", "!");
      await nextFrame();
      flush();
      assert.equal(stored("live-reply")?.text, `${text}!`);
      streamed.push("!");
      return { revision };
    });

    await step("apply queued deltas before a full thread update", async () => {
      delta("live-reply", " more");
      const settled: ConversationSnapshot = {
        ...structuredClone(snapshot),
        revision: revision + 1,
        messages: [
          ...structuredClone(seeded),
          {
            id: "live-reply",
            turnId: "turn-live",
            author: "assistant",
            text: "Final reply.",
            createdAt: "2026-12-01T11:00:00.000Z",
            status: "completed",
          },
        ],
      };
      revision += 1;
      tasks.applyEvent({ type: "agent-task-conversation", taskId: TASK_ID, snapshot: settled });
      flush();
      assert.equal(stored("live-reply")?.text, "Final reply.");
      await nextFrame();
      flush();
      assert.equal(stored("live-reply")?.text, "Final reply.");
      delta("live-reply", " Next.");
      await nextFrame();
      flush();
      assert.equal(stored("live-reply")?.text, "Final reply. Next.");
      return { revision };
    });

    await step("apply deltas while the window is hidden", async () => {
      Object.defineProperty(dom.window.document, "visibilityState", { configurable: true, value: "hidden" });
      delta("live-reply", " Hidden.");
      await waitFor("the hidden delta", () => stored("live-reply")?.text === "Final reply. Next. Hidden.");
      Object.defineProperty(dom.window.document, "visibilityState", { configurable: true, value: "visible" });
      return { text: stored("live-reply")?.text };
    });

    await step("drop queued deltas when the thread view closes", async () => {
      const text = stored("live-reply")?.text;
      delta("live-reply", " Lost.");
      dispose();
      await nextFrame();
      flush();
      assert.equal(stored("live-reply")?.text, text);
      return { text };
    });

    return stream;
  });
  report.passed = true;
} finally {
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"}: ${join(OUT, "report.json")}\n`);
  dom.window.close();
}
