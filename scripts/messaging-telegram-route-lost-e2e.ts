import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { SIGNAL_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/messages";
import { TELEGRAM_CAPABILITY } from "@openbot/contracts/signal-protocol/telegram-route";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import { MessagingThreads } from "../src/backend/messaging/messaging-threads";
import { telegramDriver } from "../src/backend/messaging/telegram/telegram-driver";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import { SignalIngress } from "../src/main/signal-ingress";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-telegram-route-lost-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-telegram-route-lost-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const BOT = "7000000001";
const MOVED_CHAT = "-1001000000001";
const KICKED_CHAT = "-1001000000002";
const AGENT = "agent-telegram-route-lost-e2e";
const TURN = { threadId: "thread-route-lost-e2e", turnId: "turn-route-lost-e2e" };
const WAIT_MS = 15_000;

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
    "Signal itself: a fake Signal answers the calls with the refusals that remote/api sends.",
    "The Marketplace screen: the check reads the connection state that the screen shows.",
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

async function waitFor(condition: () => boolean, label: string | (() => string)): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${typeof label === "string" ? label : label()}.`);
    await Bun.sleep(25);
  }
}

const refusals = new Map<string, string>([
  [MOVED_CHAT, "forbidden"],
  [KICKED_CHAT, "Forbidden: bot was kicked from the supergroup chat"],
]);
const calls: { method: string; chatId: string | null; refusedWith: string | null }[] = [];
let hellos = 0;

const signal = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request, server) {
    if (server.upgrade(request)) return undefined;
    return new Response("not found", { status: 404 });
  },
  websocket: {
    message(socket, raw) {
      const frame = JSON.parse(String(raw));
      if (!isDynamicRecord(frame)) return;
      if (frame.type === "hello") {
        hellos += 1;
        socket.send(
          JSON.stringify({
            type: "ready",
            version: SIGNAL_PROTOCOL_VERSION,
            connectionId: `connection-${hellos}`,
            resumeToken: `resume-${hellos}`,
            iceServers: [],
            capabilities: [TELEGRAM_CAPABILITY],
          }),
        );
        return;
      }
      if (frame.type !== "telegram-call" || !isString(frame.requestId) || !isString(frame.method)) return;
      const params = isDynamicRecord(frame.params) ? frame.params : {};
      const chatId = "chat_id" in params ? String(params.chat_id) : null;
      const refusedWith =
        frame.method === "answerCallbackQuery" ? "forbidden" : chatId ? (refusals.get(chatId) ?? null) : null;
      calls.push({ method: frame.method, chatId, refusedWith });
      socket.send(
        JSON.stringify(
          refusedWith
            ? {
                type: "telegram-call-result",
                version: SIGNAL_PROTOCOL_VERSION,
                requestId: frame.requestId,
                ok: false,
                errorCode: 403,
                description: refusedWith,
              }
            : {
                type: "telegram-call-result",
                version: SIGNAL_PROTOCOL_VERSION,
                requestId: frame.requestId,
                ok: true,
                result: { messageId: calls.length },
              },
        ),
      );
    },
  },
});

const notUsed = Effect.fail(new RemoteWorkflowError({ cause: new Error("Not used by this check.") }));
const ingress = new SignalIngress({
  hostId: () => "host-route-lost-e2e",
  signedIn: () => true,
  issueTicket: () => Effect.succeed({ ticket: "ticket", signalUrl: `ws://127.0.0.1:${signal.port}/v1/signal` }),
  issueSlackRoute: () => notUsed,
  issueDiscordRoute: () => notUsed,
  issueWebhookRoute: () => notUsed,
  issueGitHubRoute: () => notUsed,
  issueTelegramRoute: () => Effect.succeed({ ticket: "telegram-route", ids: [MOVED_CHAT, KICKED_CHAT] }),
  resolveProxy: () => Effect.succeed("DIRECT"),
});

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

const values = new Map<string, Record<string, string>>();
const credentials: MessagingCredentials = {
  keys: () => [...values.keys()],
  status: (connectionId) => (values.has(connectionId) ? "saved" : "missing"),
  get: (connectionId) => values.get(connectionId) ?? null,
  set: (connectionId, value) => Effect.sync(() => void values.set(connectionId, value)),
  clear: (connectionId) => Effect.sync(() => void values.delete(connectionId)),
  retain: () => Effect.void,
};

function record(value: unknown): DynamicRecord {
  assert.ok(isDynamicRecord(value), "The tool result is not an object.");
  return value;
}

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
let messaging: MessagingService | null = null;
let agents: AgentService | null = null;

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  agents = new AgentService({ store, mailbox, browser, sidebarLayout: sidebar });
  const agentService = agents;
  const threads = new MessagingThreads(store.database, mailbox, {
    schedule: () => {},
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
  const connectionIds = new Map<string, string>();
  for (const chatId of [MOVED_CHAT, KICKED_CHAT]) {
    const connection = threads.store.ensureConnection("telegram", chatId, `Group ${chatId}`);
    threads.store.updateConnection(connection.connectionId, { enabled: true });
    await runCauseEffect(
      credentials.set(connection.connectionId, {
        botId: BOT,
        chatId,
        botUsername: "openbot_e2e_bot",
        chatTitle: `Group ${chatId}`,
      }),
    );
    connectionIds.set(chatId, connection.connectionId);
  }
  messaging = new MessagingService({
    threads,
    agents: {
      listAgents: () => agentService.listAgents(),
      respondToApproval: (input) => agentService.respondToApproval(input),
      approvalExecutionThreadId: (requestId) => agentService.approvalExecutionThreadId(requestId),
      onEvent: () => () => {},
      createAgentProfile: (input) => agentService.createAgentProfile(input),
      createMemory: (input) => agentService.createMemory(input),
      ensureDeletable: (agentId) => agentService.ensureAgentDeletable(agentId),
      deleteAgent: (agentId) => agentService.deleteAgent(agentId),
      sidebarChatIds: () => agentService.sidebarChatIds(),
    },
    credentials,
    drivers: [telegramDriver({ ingress, history: threads.history })],
    downloadsRoot: join(userData, "messaging-downloads"),
    ingress,
    sidebar,
  });
  const service = messaging;
  await runCauseEffect(service.start());

  const stateOf = (chatId: string) =>
    service.telegramOverview().connections.find((connection) => connection.workspaceId === chatId)?.state;
  const states = () => ({ moved: stateOf(MOVED_CHAT), kicked: stateOf(KICKED_CHAT) });
  const post = async (chatId: string, text: string) => {
    const response = await runCauseEffect(
      threads.outboundTool(
        AGENT,
        TURN,
        "messaging_post",
        { connection: connectionIds.get(chatId), place: chatId, text },
        () => Effect.succeed([]),
      ),
    );
    return { success: response.success, result: record(JSON.parse(response.contentItems[0]?.text ?? "{}")) };
  };

  await step("both linked groups show as connected while Signal routes them to this host", async () => {
    await waitFor(
      () => stateOf(MOVED_CHAT) === "connected" && stateOf(KICKED_CHAT) === "connected",
      () => `connected, now ${JSON.stringify(states())}, ingress ${ingress.state()}, hellos ${hellos}`,
    );
    return states();
  });

  await step("Telegram's own 403 keeps the group connected and the generic refusal text", async () => {
    const posted = await post(KICKED_CHAT, "Daily report.");
    assert.equal(posted.success, false, "A refused post was reported as sent.");
    const error = String(posted.result.error ?? "");
    assert.ok(error.includes("telegram_403"), error);
    assert.ok(!error.includes("not linked to this OpenBot server"), error);
    assert.equal(stateOf(KICKED_CHAT), "connected");
    assert.equal(stateOf(MOVED_CHAT), "connected");
    return { error, states: states() };
  });

  await step("a refused callback answer without a chat id leaves every group connected", async () => {
    const answered = await Effect.runPromise(
      Effect.result(ingress.telegram.call(BOT, "answerCallbackQuery", { callback_query_id: "expired-query" })),
    );
    assert.equal(answered._tag, "Failure", "The refused callback answer succeeded.");
    assert.equal(stateOf(MOVED_CHAT), "connected");
    assert.equal(stateOf(KICKED_CHAT), "connected");
    return states();
  });

  await step("Signal's refusal of a moved group tells the agent and marks only that group not linked", async () => {
    const posted = await post(MOVED_CHAT, "Daily report.");
    assert.equal(posted.success, false, "A refused post was reported as sent.");
    const error = String(posted.result.error ?? "");
    assert.ok(error.startsWith("This Telegram chat is not linked to this OpenBot server now."), error);
    assert.ok(!error.includes("Check the connection and place ids"), error);
    await waitFor(() => stateOf(MOVED_CHAT) === "not_linked", "moved group not linked");
    assert.equal(stateOf(KICKED_CHAT), "connected");
    return { error, states: states() };
  });

  await step("the next connection to Signal takes the linked groups from the route ticket again", async () => {
    const before = hellos;
    ingress.reconnect();
    await waitFor(() => hellos > before && stateOf(MOVED_CHAT) === "connected", "ticket restores the group");
    return { hellos, states: states() };
  });

  report.passed = true;
} finally {
  if (messaging) await runCauseEffect(messaging.stop());
  if (agents) await runCauseEffect(agents.stop());
  await Effect.runPromise(ingress.dispose());
  signal.stop(true);
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify({ ...report, calls }, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Telegram route lost check passed. Report: ${REPORT}\n`);
process.exit(0);
