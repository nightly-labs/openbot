import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentTaskOutcome, type ConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const out = resolve(import.meta.dirname, "../.openbot-build/recovered-thread-outcome-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-recovered-thread-"));
const home = join(root, "home");
const data = join(root, "data");
mkdirSync(home);
process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = join(root, "codex");

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { AgentThreadStore } = await import("../src/backend/agent-threads/agent-thread-store");
const { HistoryTools } = await import("../src/backend/agent/history-tools");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

writeFileSync(
  process.env.OPENBOT_CODEX_PATH,
  `#!/usr/bin/env node
if (process.argv.includes("--version")) {
  console.log("codex-cli 0.178.0");
  process.exit(0);
}
require("node:readline").createInterface({ input: process.stdin }).on("line", line => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) return;
  const answers = {
    "account/read": { account: { type: "chatgpt", email: "test@example.com" } },
    "account/rateLimits/read": { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null },
    "model/list": { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] },
    "plugin/list": { marketplaces: [] },
    "config/read": { config: { mcp_servers: {} }, layers: [] },
    "thread/turns/list": { data: [{ id: params?.threadId, status: params?.threadId === "completed" ? "completed" : "failed" }], nextCursor: null },
    "thread/items/list": { data: params?.threadId?.startsWith("starting:") ? [{
      turnId: params.turnId, item: { type: "userMessage", id: "prompt", clientId: params.threadId.slice("starting:".length), content: [] }
    }] : [], nextCursor: null }
  };
  console.log(JSON.stringify({ id, result: answers[method] ?? {} }));
});
`,
  { mode: 0o755 },
);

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

function open() {
  const database = new OpenBotDatabase(data);
  const store = new AgentStore(data, home, database);
  const mailbox = new MailboxStore(data, store.sharedRoot, database);
  return { database, store, mailbox, threads: new AgentThreadStore(database) };
}

async function seed() {
  const { database, store, mailbox, threads } = open();
  try {
    await runCauseEffect(store.initialize());
    await runCauseEffect(mailbox.initialize());
    const { id: agentId } = await runCauseEffect(
      store.createAgent({
        name: "Recovery",
        description: "",
        avatarSeed: "recovery",
        avatarHue: null,
        provider: "codex",
      }),
    );
    const main = store.ensureThreadIdNow(agentId);
    const cases = [];
    const expectedOutcomes = {
      failed: "failed",
      completed: "completed",
      interrupted: "interrupted",
      background: "completed",
      older: "completed",
      late: "completed",
      starting: "failed",
      unrecorded: "failed",
      superseded: "completed",
    } satisfies Record<string, AgentTaskOutcome>;
    for (const [turnId, expected] of Object.entries(expectedOutcomes)) {
      const { threadId, taskId } = threads.create({ agentId, title: turnId, origin: "user", titleSource: "auto" });
      threads.setOutcome(taskId, turnId === "completed" ? "failed" : "completed");
      const missing = turnId === "starting" || turnId === "unrecorded" || turnId === "superseded";
      const active = !missing && turnId !== "background" && turnId !== "older";
      const createdAt = new Date().toISOString();
      const message: ConversationMessage = {
        id: `${turnId}:plan`,
        turnId,
        author: "assistant",
        source: "assistant",
        text: "Check work",
        itemType: "plan",
        createdAt,
        status: active ? "streaming" : "failed",
      };
      if (turnId === "background") {
        message.itemType = "subagents";
        message.status = "completed";
        message.subagents = [
          {
            id: "child",
            title: "Work",
            agentType: null,
            prompt: null,
            status: "running",
            startedAt: createdAt,
            endedAt: null,
            steps: [],
            error: null,
            background: true,
          },
        ];
      }
      database.persistConversation(
        { agentId, threadId, revision: 0, activeTurnId: active ? turnId : null, messages: missing ? [] : [message] },
        "conversation.snapshot-updated",
      );
      if (turnId === "late" || turnId === "superseded" || turnId === "unrecorded") {
        const otherTurnId = `${turnId}:recorded`;
        database.persistConversationChanges({
          agentId,
          threadId,
          activeTurnId: otherTurnId,
          changedMessages: [],
          eventType: "turn.started",
        });
        database.persistConversationChanges({
          agentId,
          threadId,
          activeTurnId: null,
          changedMessages: [],
          eventType: "turn.completed",
          detail: { turnId: otherTurnId, status: "completed" },
        });
      }
      if (turnId === "failed" || turnId === "completed" || turnId === "late" || missing) {
        const receipt = await runCauseEffect(
          mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agentId], taskId, text: "Check work" }),
        );
        const delivery = receipt.deliveries[0];
        assert.ok(delivery);
        database.bindProviderSession({
          threadId,
          provider: "codex",
          externalSessionId: turnId === "starting" ? `starting:${delivery.id}` : turnId,
          model: "gpt-5.5",
          effort: "high",
        });
        await runCauseEffect(mailbox.markStarting(delivery.id));
        if (turnId !== "starting") {
          const startedAt = new Date(Date.now() + (turnId === "superseded" ? -10_000 : 1)).toISOString();
          await runCauseEffect(mailbox.markRunning(delivery.id, turnId, startedAt));
        }
      }
      cases.push({ turnId, taskId, expected, updatedAt: threads.task(taskId)?.updatedAt });
    }
    return { agentId, main, cases };
  } finally {
    database.close();
  }
}

async function check() {
  const { agentId, main, cases } = await seed();
  const { database, store, mailbox, threads } = open();
  const service = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((p) => p !== "codex"),
  });
  let completions = 0;
  const published = new Map<string, AgentTaskOutcome | null>();
  service.on("event", (event) => {
    if (event.type === "thread-turn-completed") completions++;
    if (event.type === "agent-tasks-changed" && event.snapshot.agentId === agentId)
      for (const task of event.snapshot.tasks) published.set(task.id, task.outcome);
  });
  try {
    await runCauseEffect(service.initialize());
    const history = new HistoryTools({
      store,
      recentThreads: threads.recent.bind(threads),
      redact: (text) => text,
      capturedSteps: () => Effect.succeed(null),
      pageText: () => Effect.succeed(null),
    });
    const result = await runCauseEffect(history.threads(agentId, main, { limit: 10 }));
    const item = result.contentItems[0];
    assert.ok(item?.type === "inputText");
    const page = JSON.parse(item.text);
    assert.ok(isDynamicRecord(page) && Array.isArray(page.threads));
    const rows = page.threads.filter(isDynamicRecord);
    const tasks = service.listTasks(agentId).tasks;
    const checks = cases.map(({ turnId, taskId, expected, updatedAt }) => {
      const task = tasks.find((t) => t.id === taskId);
      const outcome = rows.find((row) => row.taskId === taskId)?.outcome;
      assert.equal(outcome, expected, `${turnId} history`);
      assert.equal(task?.outcome, expected, `${turnId} task`);
      assert.equal(published.get(taskId), expected, `${turnId} published`);
      assert.equal(task?.state, "idle");
      assert.equal(task?.updatedAt, updatedAt);
      return { turnId, outcome };
    });
    assert.equal(completions, 0);
    assert.equal(mailbox.unresolvedDeliveries().length, 0);
    assert.equal(rows.find((row) => row.taskId === "main")?.outcome, undefined);
    return { checks, completions };
  } finally {
    await runCauseEffect(service.stop());
    database.close();
  }
}

try {
  const report = await check();
  mkdirSync(out, { recursive: true });
  const json = `${JSON.stringify(report, null, 2)}\n`;
  writeFileSync(join(out, "report.json"), json);
  process.stdout.write(json);
} finally {
  await rm(root, { recursive: true, force: true });
}
