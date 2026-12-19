import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { messagingStatusChanges } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type {
  TelegramCallMethod,
  TelegramCallParams,
  TelegramCallResult,
} from "@openbot/contracts/signal-protocol/telegram-route";
import { sourceTranslateFor } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import { MessagingThreads } from "../src/backend/messaging/messaging-threads";
import {
  MessagingAdapterError,
  type MessagingIngress,
  TelegramCallError,
} from "../src/backend/messaging/messaging-types";
import { telegramDriver } from "../src/backend/messaging/telegram/telegram-driver";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-place-history-e2e");
const REPORT = join(OUT, "telegram-sent-history.json");
const root = await mkdtemp(join(tmpdir(), "openbot-telegram-sent-history-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const BOT = "7000000001";
const BOT_USERNAME = "openbot_e2e_bot";
const CHAT = "-1001234567890";
const AGENT = "agent-telegram-sent-history-e2e";
const ROUTINE_TURN = { threadId: "thread-routine-e2e", turnId: "turn-routine-e2e" };

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { steps: Step[]; passed: boolean; unverified: string[] } = {
  steps: [],
  passed: false,
  unverified: [
    "Telegram itself: a fake relay answers the Bot API calls, so no real chat receives the posts.",
    "An agent turn: the check calls the tools as the tool router does, and no provider runs.",
  ],
};

async function step(name: string, run: () => Promise<unknown>): Promise<void> {
  const entry: Step = { name, passed: false };
  report.steps.push(entry);
  try {
    entry.detail = await run();
    entry.passed = true;
  } catch (error) {
    entry.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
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

const sent: { method: TelegramCallMethod; text: string }[] = [];
let nextMessageId = 900;
let refuseNextPost = false;

const ingress: MessagingIngress = {
  acquire: () => () => {},
  state: () => "online",
  onState: () => () => {},
  handle: () => {},
  reconnect: () => {},
  discord: unused,
  onDiscordRoutes: () => () => {},
  onLinkedRoutes: () => () => {},
  telegram: {
    available: () => true,
    call<M extends TelegramCallMethod>(
      botId: string,
      method: M,
      params: TelegramCallParams[M],
    ): Effect.Effect<TelegramCallResult, MessagingAdapterError> {
      assert.equal(botId, BOT);
      if (method !== "sendMessage") return Effect.succeed({});
      if (refuseNextPost) {
        refuseNextPost = false;
        return Effect.fail(
          new MessagingAdapterError({ cause: new TelegramCallError(400, "Bad Request: chat not found", null) }),
        );
      }
      sent.push({ method, text: "text" in params ? (params.text ?? "") : "" });
      nextMessageId += 1;
      return Effect.succeed({ messageId: nextMessageId });
    },
    download: unused,
    upload: unused,
  },
};

const values = new Map<string, Record<string, string>>();
const credentials: MessagingCredentials = {
  keys: () => [...values.keys()],
  status: (connectionId) => (values.has(connectionId) ? "saved" : "missing"),
  get: (connectionId) => values.get(connectionId) ?? null,
  set: (connectionId, value) => Effect.sync(() => void values.set(connectionId, value)),
  clear: (connectionId) => Effect.sync(() => void values.delete(connectionId)),
  retain: () => Effect.void,
};

async function boot<T>(use: (threads: MessagingThreads, messaging: MessagingService) => Promise<T>): Promise<T> {
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agents = new AgentService({ store, mailbox, browser, sidebarLayout: sidebar });
  const threads = new MessagingThreads(store.database, mailbox, {
    schedule: () => {},
    wakeProvider: () => {},
    queueChanged: () => {},
    busy: () => false,
    laneBusy: () => false,
    interrupt: unused,
    forgetThread: () => Effect.void,
    ownChat: () => false,
    appendSystemMessage: () => {},
    contextSession: () => null,
    progressUpdates: () => null,
  });
  const messaging = new MessagingService({
    threads,
    locale: () => "pt",
    statusPath: join(userData, "messaging-status.json"),
    agents: {
      listAgents: () => agents.listAgents(),
      respondToApproval: (input) => agents.respondToApproval(input),
      approvalExecutionThreadId: (requestId) => agents.approvalExecutionThreadId(requestId),
      onEvent: () => () => {},
      createAgentProfile: (input) => agents.createAgentProfile(input),
      createMemory: (input) => agents.createMemory(input),
      ensureDeletable: (agentId) => agents.ensureAgentDeletable(agentId),
      deleteAgent: (agentId) => agents.deleteAgent(agentId),
      sidebarChatIds: () => agents.sidebarChatIds(),
    },
    credentials,
    drivers: [telegramDriver({ ingress, history: threads.history })],
    downloadsRoot: join(userData, "messaging-downloads"),
    ingress,
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use(threads, messaging);
  } finally {
    await runCauseEffect(messaging.stop());
    await runCauseEffect(agents.stop());
    database.close();
  }
}

function record(value: unknown): DynamicRecord {
  assert.ok(isDynamicRecord(value), "The tool result is not an object.");
  return value;
}

async function call(threads: MessagingThreads, tool: string, args: DynamicRecord) {
  const response = await runCauseEffect(
    threads.outboundTool(AGENT, ROUTINE_TURN, tool, args, () => Effect.succeed([])),
  );
  return { success: response.success, result: record(JSON.parse(response.contentItems[0]?.text ?? "{}")) };
}

function messagesOf(result: DynamicRecord): DynamicRecord[] {
  const messages = result.messages;
  assert.ok(Array.isArray(messages), `The history has no message list: ${JSON.stringify(result)}`);
  return messages.map(record);
}

const connectionOf = (threads: MessagingThreads) => threads.store.connections()[0]?.connectionId ?? "";

try {
  await boot(async (threads) => {
    const connection = threads.store.ensureConnection("telegram", CHAT, "E2E group");
    threads.store.updateConnection(connection.connectionId, { enabled: true });
    await runCauseEffect(
      credentials.set(connection.connectionId, {
        botId: BOT,
        chatId: CHAT,
        botUsername: BOT_USERNAME,
        chatTitle: "E2E group",
      }),
    );
  });

  const input = { platform: "telegram", workspaceId: CHAT } as const;
  const custom = "Já estou vendo isso, chefe…";
  let reportId = "";
  let replyId = "";
  let chainId = "";
  await boot(async (threads, messaging) => {
    const { defaults, texts } = await runCauseEffect(messaging.statusMessages(input));
    assert.equal(defaults.working, sourceTranslateFor("pt")("status.messaging.working"));
    await runCauseEffect(messaging.statusMessages({ ...input, texts: { failed: "Tente de novo." } }));
    const updated = await runCauseEffect(
      messaging.statusMessages({ ...input, texts: messagingStatusChanges(texts, { ...texts, working: custom }) }),
    );
    assert.equal(updated.texts.failed, "Tente de novo.");
    const other = threads.store.ensureConnection("telegram", "-999", "Another group");
    assert.equal(
      (await runCauseEffect(messaging.statusMessages({ ...input, workspaceId: other.workspaceId }))).texts.working,
      "",
    );
    const connection = connectionOf(threads);
    assert.ok(connection, "The Telegram connection is missing.");

    await step("a routine post reaches the chat and shows in messaging_history", async () => {
      const posted = await call(threads, "messaging_post", {
        connection,
        place: CHAT,
        text: "Daily report: 3 tasks done.",
      });
      assert.ok(posted.success, JSON.stringify(posted.result));
      reportId = String(posted.result.messageId ?? "");
      assert.ok(reportId, "The post has no message id.");
      const read = await call(threads, "messaging_history", { connection, place: CHAT });
      assert.ok(read.success, JSON.stringify(read.result));
      const messages = messagesOf(read.result);
      const own = messages.find((message) => message.id === reportId);
      assert.ok(own, `The sent post is missing from the history: ${JSON.stringify(messages)}`);
      assert.equal(own.text, "Daily report: 3 tasks done.");
      assert.equal(own.author, "OpenBot");
      return { messages };
    });

    await step("a reply post shows after the post it answers", async () => {
      const posted = await call(threads, "messaging_post", {
        connection,
        place: CHAT,
        text: "Follow-up: the last task is done too.",
        replyTo: reportId,
      });
      assert.ok(posted.success, JSON.stringify(posted.result));
      replyId = String(posted.result.messageId ?? "");
      const read = await call(threads, "messaging_history", { connection, place: CHAT });
      const ids = messagesOf(read.result).map((message) => message.id);
      assert.deepEqual(ids, [reportId, replyId]);
      return { ids };
    });

    await step("a reply to a reply stays in the thread of the first post", async () => {
      const posted = await call(threads, "messaging_post", {
        connection,
        place: CHAT,
        text: "Last note for today.",
        replyTo: replyId,
      });
      assert.ok(posted.success, JSON.stringify(posted.result));
      chainId = String(posted.result.messageId ?? "");
      const thread = threads.history.recent(connection, CHAT, reportId, 10).map((message) => message.id);
      assert.deepEqual(thread, [reportId, replyId, chainId], "A reply post left the thread of the first post.");
      return { thread };
    });

    await step("a post that Telegram refuses does not show in messaging_history", async () => {
      refuseNextPost = true;
      const posted = await call(threads, "messaging_post", { connection, place: CHAT, text: "This never arrives." });
      assert.equal(posted.success, false, "A refused post was reported as sent.");
      const read = await call(threads, "messaging_history", { connection, place: CHAT });
      const texts = messagesOf(read.result).map((message) => message.text);
      assert.ok(!texts.includes("This never arrives."), "A refused post is in the history.");
      return { texts };
    });
  });

  await boot(async (threads, messaging) => {
    await step("a custom status belongs to one chat and survives a restart", async () => {
      const { texts } = await runCauseEffect(messaging.statusMessages(input));
      assert.equal(texts.working, custom);
      const reset = await runCauseEffect(messaging.statusMessages({ ...input, texts: { ...texts, working: "  " } }));
      assert.equal(reset.texts.working, "");
      return { custom, default: reset.defaults.working };
    });
    await step("the sent posts are still in messaging_history after a restart", async () => {
      const read = await call(threads, "messaging_history", { connection: connectionOf(threads), place: CHAT });
      assert.ok(read.success, JSON.stringify(read.result));
      const messages = messagesOf(read.result);
      assert.deepEqual(
        messages.map((message) => message.id),
        [reportId, replyId, chainId],
      );
      return { messages, sent: sent.length };
    });
  });

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Telegram sent history check passed. Report: ${REPORT}\n`);
