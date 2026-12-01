import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  TELEGRAM_FILE_BYTES_LIMIT,
  type TelegramCallMethod,
  type TelegramCallParams,
  type TelegramCallResult,
} from "@openbot/contracts/signal-protocol/telegram-route";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-telegram-upload-reasons-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-messaging-telegram-upload-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const files = join(root, "files");
const BOT = "7000000001";
const CHAT = "424242424";
const TELEGRAM_DESCRIPTION = "Bad Request: wrong file identifier/HTTP URL specified";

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
    "Telegram and Signal: a fake relay gives each upload answer, so the real Bot API answer for a video is not run.",
    "The log lines: the check reads the tool results, not the log file.",
    "An agent turn: the check calls the tool as the tool router does, and no provider runs.",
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

const tickets: string[] = [];
const texts: string[] = [];
let nextMessageId = 900;

const relayRefusal = (errorCode: number, description: string) =>
  Effect.fail(new MessagingAdapterError({ cause: new TelegramCallError(errorCode, description, null) }));

const UPLOAD_ANSWERS: Record<string, () => Effect.Effect<number, MessagingAdapterError>> = {
  "sent.mp4": () => Effect.sync(() => ++nextMessageId),
  "refused.mp4": () => relayRefusal(400, TELEGRAM_DESCRIPTION),
  "offline.mp4": () => relayRefusal(503, "relay_unavailable"),
  "expired.mp4": () => relayRefusal(404, "upload_failed"),
  "lost.mp4": () => Effect.fail(new MessagingAdapterError({ cause: new TypeError("fetch failed") })),
};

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
      if ("file_name" in params) {
        tickets.push(params.file_name);
        return Effect.succeed({ uploadToken: params.file_name });
      }
      if ("text" in params && params.text) texts.push(params.text);
      return Effect.succeed(method === "sendMessage" ? { messageId: ++nextMessageId } : {});
    },
    download: unused,
    upload: (uploadToken) => UPLOAD_ANSWERS[uploadToken]?.() ?? Effect.die(new Error(`No answer for ${uploadToken}`)),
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

async function boot<T>(use: (threads: MessagingThreads) => Promise<T>): Promise<T> {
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
    queueChanged: () => {},
    busy: () => false,
    interrupt: unused,
    forgetThread: () => Effect.void,
    ownChat: () => false,
    appendSystemMessage: () => {},
    contextSession: () => null,
    progressUpdates: () => null,
  });
  const messaging = new MessagingService({
    threads,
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
    drivers: [telegramDriver({ ingress })],
    downloadsRoot: join(userData, "messaging-downloads"),
    ingress,
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use(threads);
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

async function post(threads: MessagingThreads, connection: string, names: string[], text?: string) {
  const before = { tickets: tickets.length, texts: texts.length };
  const response = await runCauseEffect(
    threads.outboundTool(
      "agent-upload-e2e",
      { threadId: "thread-upload-e2e", turnId: "turn-upload-e2e" },
      "messaging_post",
      { connection, place: CHAT, files: names.map((name) => join(files, name)), ...(text ? { text } : {}) },
      (paths) => Effect.succeed(paths.map((path) => ({ name: basename(path), path, mimeType: "video/mp4" }))),
    ),
  );
  return {
    success: response.success,
    result: record(JSON.parse(response.contentItems[0]?.text ?? "{}")),
    tickets: tickets.slice(before.tickets),
    texts: texts.slice(before.texts),
  };
}

try {
  mkdirSync(files, { recursive: true });
  for (const name of Object.keys(UPLOAD_ANSWERS)) await writeFile(join(files, name), "video bytes");
  await writeFile(join(files, "empty.mp4"), "");
  await writeFile(join(files, "big.mp4"), "");
  await truncate(join(files, "big.mp4"), TELEGRAM_FILE_BYTES_LIMIT + 1);

  await boot(async (threads) => {
    const connection = threads.store.ensureConnection("telegram", CHAT, "Owner");
    threads.store.updateConnection(connection.connectionId, { enabled: true });
    await runCauseEffect(
      credentials.set(connection.connectionId, {
        botId: BOT,
        chatId: CHAT,
        botUsername: "openbot_e2e_bot",
        chatTitle: "Owner",
      }),
    );
  });

  await boot(async (threads) => {
    const connection = threads.store.connections()[0]?.connectionId ?? "";
    assert.ok(connection, "The Telegram connection is missing.");

    await step("a files-only post where no file is sent names the reason of each file", async () => {
      const names = ["empty.mp4", "big.mp4", "missing.mp4", "refused.mp4", "offline.mp4", "expired.mp4", "lost.mp4"];
      const sent = await post(threads, connection, names);
      assert.equal(sent.success, false, JSON.stringify(sent.result));
      const error = String(sent.result.error);
      const expected: [string, string][] = [
        ["empty.mp4", "The file is empty."],
        ["big.mp4", "It is larger than 20 MB, the limit for one file on this connection."],
        ["missing.mp4", "OpenBot could not read the file."],
        ["refused.mp4", "The platform refused it: telegram_400."],
        ["offline.mp4", "OpenBot on this computer is not connected to the OpenBot service now."],
        ["expired.mp4", "The OpenBot service did not answer this Telegram call in time."],
        ["lost.mp4", "The OpenBot service did not answer this Telegram call in time."],
      ];
      for (const [name, reason] of expected) assert.ok(error.includes(`${name}: ${reason}`), `${name}: ${error}`);
      assert.ok(error.includes("do not post it again only because of this"), error);
      assert.ok(!error.includes(TELEGRAM_DESCRIPTION), "The Telegram description reached the agent.");
      assert.deepEqual(sent.tickets, ["refused.mp4", "offline.mp4", "expired.mp4", "lost.mp4"]);
      return { error };
    });

    await step("a files-only post that sends a part lists the skipped files with their reasons", async () => {
      const sent = await post(threads, connection, ["sent.mp4", "refused.mp4"]);
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.equal(sent.result.posted, true);
      assert.ok(sent.result.messageId, "The sent file has no message id.");
      assert.deepEqual(sent.result.skippedFiles, ["refused.mp4"]);
      assert.deepEqual(sent.result.skippedReasons, { "refused.mp4": "The platform refused it: telegram_400." });
      return sent.result;
    });

    await step("a post with text keeps the text and gives the reason of each skipped file", async () => {
      const sent = await post(threads, connection, ["sent.mp4", "big.mp4", "lost.mp4"], "The video of today");
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.equal(sent.texts.length, 1, "The text was not posted once.");
      assert.deepEqual(sent.result.skippedFiles, ["big.mp4", "lost.mp4"]);
      const reasons = record(sent.result.skippedReasons);
      assert.equal(reasons["big.mp4"], "It is larger than 20 MB, the limit for one file on this connection.");
      assert.match(String(reasons["lost.mp4"]), /do not post it again only because of this/u);
      return sent.result;
    });

    await step("a post where every file is sent has no skipped files", async () => {
      const sent = await post(threads, connection, ["sent.mp4"], "One more");
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.equal("skippedFiles" in sent.result, false);
      assert.equal("skippedReasons" in sent.result, false);
      return sent.result;
    });
  });

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Telegram upload reasons check passed. Report: ${REPORT}\n`);
