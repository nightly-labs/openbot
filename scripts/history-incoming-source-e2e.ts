import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_EXCHANGE_ITEM_TYPE, type AgentSummary, type ConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { HistoryTools } from "../src/backend/agent/history-tools";
import { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/history-incoming-source-e2e");
const LEAD = "lead";
const BUILDER = "builder";
const GONE = "removed-agent";
const MAIN_THREAD = `openbot-thread-${LEAD}`;

function agent(id: string, name: string): AgentSummary {
  return {
    id,
    provider: "codex",
    name,
    title: name,
    description: "",
    notifications: true,
    model: "gpt-6.3-astra",
    reasoningEffort: "medium",
    threadId: `openbot-thread-${id}`,
    workspacePath: `/tmp/openbot-${id}`,
    preview: "",
    updatedAt: "2026-12-17T05:00:00.000Z",
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  };
}

const at = (minute: number) => new Date(Date.parse("2026-12-17T05:00:00.000Z") + minute * 60_000).toISOString();

function incoming(
  id: string,
  minute: number,
  sender: string,
  text: string,
  extra: { replyTo?: string; senderTaskId?: string; expectsReply?: false } = {},
): ConversationMessage {
  return {
    id,
    turnId: `turn-${id}`,
    author: "agent",
    source: "agent",
    senderAgentId: sender,
    text,
    createdAt: at(minute),
    status: "completed",
    itemType: AGENT_EXCHANGE_ITEM_TYPE,
    exchange: {
      direction: "incoming",
      messageId: `exchange-${id}`,
      senderAgentId: sender,
      recipientAgentIds: [LEAD],
      replyToMessageId: extra.replyTo ?? null,
      deliveries: [],
      ...(extra.expectsReply === false ? { expectsReply: false } : {}),
      ...(extra.senderTaskId ? { senderTaskId: extra.senderTaskId } : {}),
    },
  };
}

const mainMessages: ConversationMessage[] = [
  {
    id: "user-request",
    turnId: "turn-user",
    author: "user",
    source: "user",
    text: "Ask Builder for the QA report.",
    createdAt: at(1),
    status: "completed",
  },
  {
    id: "outbox-request",
    turnId: "turn-user",
    author: "system",
    source: "system",
    text: "Please run QA and send the report.",
    createdAt: at(2),
    status: "completed",
    itemType: AGENT_EXCHANGE_ITEM_TYPE,
    exchange: {
      direction: "outgoing",
      messageId: "exchange-request",
      senderAgentId: LEAD,
      recipientAgentIds: [BUILDER],
      replyToMessageId: null,
      deliveries: [
        { id: "delivery-request", recipientAgentId: BUILDER, status: "completed", position: null, error: null },
      ],
    },
  },
  incoming("teammate-reply", 3, BUILDER, "qareport teammate reply: all checks pass.", { replyTo: "exchange-request" }),
  incoming("task-report", 4, LEAD, "qareport task report: the release build passes.", {
    senderTaskId: "task-qa",
    expectsReply: false,
  }),
  incoming("removed-sender", 5, GONE, "qareport from an agent that was removed."),
  {
    id: "assistant-answer",
    turnId: "turn-answer",
    author: "assistant",
    source: "assistant",
    text: "qareport summary for the user.",
    createdAt: at(6),
    status: "completed",
  },
];

const expected: Record<string, { agentId: string; name: string; taskId?: string } | null> = {
  "user-request": null,
  "outbox-request": null,
  "teammate-reply": { agentId: BUILDER, name: "Builder" },
  "task-report": { agentId: LEAD, name: "Lead", taskId: "task-qa" },
  "removed-sender": { agentId: GONE, name: GONE },
  "assistant-answer": null,
};

interface SeenEntry {
  messageId: string | null;
  from: string;
  shown: boolean;
  chatTaskId: string | null;
}

const report: {
  checks: Record<string, Record<string, SeenEntry | null>>;
  failures: string[];
  passed: boolean;
  error?: string;
} = { checks: {}, failures: [], passed: false };

function entries(result: { contentItems: readonly { type: string; text?: string }[] }): SeenEntry[] {
  const text = result.contentItems
    .flatMap((item) => (item.type === "inputText" && item.text ? [item.text] : []))
    .join("");
  const page = JSON.parse(text);
  if (!isDynamicRecord(page) || !Array.isArray(page.messages)) return [];
  return page.messages.filter(isDynamicRecord).map((item) => ({
    messageId: typeof item.messageId === "string" ? item.messageId : null,
    from: JSON.stringify(item.from ?? null),
    shown: typeof item.shown === "string" && item.shown.length > 0,
    chatTaskId: typeof item.taskId === "string" ? item.taskId : null,
  }));
}

function check(view: string, list: readonly SeenEntry[], ids: readonly string[], chatTaskId?: string) {
  const seen: Record<string, SeenEntry | null> = {};
  for (const id of ids) {
    const entry = list.find((item) => item.messageId === id) ?? null;
    seen[id] = entry;
    if (!entry) {
      report.failures.push(`${view}: ${id} is missing.`);
      continue;
    }
    const want = expected[id] ?? null;
    if (entry.from !== JSON.stringify(want))
      report.failures.push(`${view}: ${id} has from ${entry.from}, not ${JSON.stringify(want)}.`);
    if (entry.shown !== (want !== null))
      report.failures.push(`${view}: ${id} ${want ? "has no" : "has a"} closed-row note.`);
    if (chatTaskId !== undefined && entry.chatTaskId !== chatTaskId)
      report.failures.push(`${view}: ${id} has chat taskId ${String(entry.chatTaskId)}, not ${chatTaskId}.`);
  }
  report.checks[view] = seen;
}

const root = await mkdtemp(join(tmpdir(), "openbot-history-incoming-source-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(userData, { recursive: true });
mkdirSync(home, { recursive: true });
const database = new OpenBotDatabase(userData);
try {
  await runCauseEffect(database.initialize());
  database.replaceAgents(
    "history-incoming-source",
    [agent(LEAD, "Lead"), agent(BUILDER, "Builder")],
    "agents.imported",
  );
  database.persistConversation(
    { agentId: LEAD, threadId: MAIN_THREAD, activeTurnId: null, revision: 0, messages: mainMessages },
    "conversation.seeded",
  );
  const side = new AgentThreadStore(database).create({
    agentId: LEAD,
    origin: "user",
    title: "Find the report",
    titleSource: "auto",
  });
  database.persistConversation(
    {
      agentId: LEAD,
      threadId: side.threadId,
      activeTurnId: null,
      revision: 0,
      messages: [
        {
          id: "side-request",
          turnId: "turn-side",
          author: "user",
          source: "user",
          text: "Find the report.",
          createdAt: at(7),
          status: "completed",
        },
      ],
    },
    "conversation.seeded",
  );
  const store = new AgentStore(userData, home, database);
  await runCauseEffect(store.initialize());
  const history = new HistoryTools({
    store,
    redact: (text) => text,
    capturedSteps: () => Effect.succeed(null),
    pageText: () => Effect.succeed(null),
    recentThreads: () => [],
  });
  const ids = Object.keys(expected);
  check(
    "history_read",
    entries(await runCauseEffect(history.call(LEAD, MAIN_THREAD, "history_read", { limit: 20 }))),
    ids,
  );
  check(
    "history_search",
    entries(await runCauseEffect(history.call(LEAD, MAIN_THREAD, "history_search", { query: "qareport", limit: 10 }))),
    ["teammate-reply", "task-report", "removed-sender", "assistant-answer"],
  );
  check(
    "history_search across chats",
    entries(await runCauseEffect(history.searchAll(LEAD, side.threadId, { query: "qareport", limit: 10 }))),
    ["teammate-reply", "task-report", "removed-sender", "assistant-answer"],
    "main",
  );
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
