import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText, sourceTranslateFor } from "@openbot/i18n/source";
import { Effect, Scope } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import type {
  MessagingAdapter,
  MessagingDriver,
  MessagingIngress,
  TransportSink,
} from "../src/backend/messaging/messaging-types";
import { slackInboundMessage } from "../src/backend/messaging/slack/slack-events";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-slack-ping-reply-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-slack-ping-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const WORKSPACE = "T-ping-e2e";
const BOT = "UBOT";
const BOT_ID = "BBOT";
const OTHER_APP_BOT_ID = "BOTHERAPP";
const CHANNEL = "C-design";
const PINGED = "UANNA";
const OTHER = "UTOM";
const MENTIONER = "UMIA";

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
    "The real Slack Web API and the Signal relay: a fake Slack adapter and transport stand in for them.",
    "The quiet answer (NO_REPLY) of a real turn: a turn needs a signed-in provider, so no turn runs here.",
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

async function waitFor<T>(what: string, read: () => T | null | undefined, timeoutMs = 10_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value !== null && value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`);
    await new Promise((done) => setTimeout(done, 20));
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

const ingress: MessagingIngress = {
  acquire: () => () => {},
  state: () => "online",
  onState: () => () => {},
  handle: () => {},
  telegram: { available: () => false, call: unused, download: unused, upload: unused },
  reconnect: () => {},
  discord: unused,
  onDiscordRoutes: () => () => {},
  onLinkedRoutes: () => () => {},
};

const calls: { method: string; text?: string }[] = [];
let nextTs = 1_700_000_000;
function ts(): string {
  nextTs += 1;
  return `${nextTs}.000100`;
}

function posted(method: string, text: string): string {
  calls.push({ method, text });
  return ts();
}
let sink: TransportSink | null = null;

const adapter: MessagingAdapter = {
  platform: "slack",
  identify: () =>
    Effect.succeed({
      workspaceId: WORKSPACE,
      workspaceName: "Acme",
      botUserId: BOT,
      appId: "A-ping-e2e",
      missingScopes: [],
    }),
  post: (_target, body) => Effect.sync(() => posted("post", body.text)),
  edit: (_target, id, body) =>
    Effect.sync(() => {
      calls.push({ method: "edit", text: body.text });
      return id;
    }),
  remove: () => Effect.sync(() => void calls.push({ method: "remove" })),
  postPrivate: unused,
  react: () => Effect.sync(() => void calls.push({ method: "react" })),
  postAnswer: (_target, markdown) => Effect.sync(() => posted("postAnswer", markdown)),
  upload: unused,
  history: () => Effect.succeed([]),
  recent: unused,
  download: unused,
  authorName: (userId) => Effect.succeed(userId === PINGED ? "Anna" : "Tom"),
  placeName: () => Effect.succeed("#design"),
  places: unused,
  mention: (userId) => `<@${userId}>`,
};

const driver: MessagingDriver = {
  platform: "slack",
  requiredCredential: "botToken",
  createAdapter: () => adapter,
  createTransport: () => ({
    start: (started) => {
      sink = started;
      started.state("connected");
    },
    reconnect: () => {},
    stop: () => Effect.void,
  }),
};

function memoryCredentials(): MessagingCredentials {
  const values = new Map<string, Record<string, string>>();
  return {
    keys: () => [...values.keys()],
    status: (connectionId) => (values.has(connectionId) ? "saved" : "missing"),
    get: (connectionId) => values.get(connectionId) ?? null,
    set: (connectionId, value) => Effect.sync(() => void values.set(connectionId, value)),
    clear: (connectionId) => Effect.sync(() => void values.delete(connectionId)),
    retain: (connectionIds) =>
      Effect.sync(() => {
        for (const key of values.keys()) if (!connectionIds.has(key)) values.delete(key);
      }),
  };
}

function event(type: "message" | "app_mention", user: string, threadTs: string | undefined, text: string) {
  return slackInboundMessage(
    {
      type: "event_callback",
      team_id: WORKSPACE,
      event: { type, channel: CHANNEL, channel_type: "channel", user, ts: ts(), thread_ts: threadTs, text },
    },
    WORKSPACE,
    BOT,
    BOT_ID,
  );
}

function deliver(message: ReturnType<typeof event>): string {
  assert.ok(message, "The Slack event parser dropped a message that addresses OpenBot.");
  assert.ok(sink, "The Slack transport did not start.");
  sink.message(message);
  return message.dedupKey;
}

const credentials = memoryCredentials();
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
await runCauseEffect(sidebar.initialize());
await runCauseEffect(store.initialize());
await runCauseEffect(mailbox.initialize());
const agents = new AgentService({ store, mailbox, browser, sidebarLayout: sidebar });
const record = agents.messaging.store.ensureConnection("slack", WORKSPACE, "Acme");
agents.messaging.store.updateConnection(record.connectionId, { enabled: true });
await runCauseEffect(credentials.set(record.connectionId, { botToken: "fake-bot-token-for-ping-e2e" }));
const messaging = new MessagingService({
  locale: () => "pt",
  threads: agents.messaging,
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
  drivers: [driver],
  downloadsRoot: join(userData, "messaging-downloads"),
  ingress,
  sidebar,
});

const pingRows = () =>
  database.connection
    .prepare("SELECT thread_key, user_id, agent_id, text FROM projection_messaging_pings ORDER BY user_id")
    .all()
    .map((row) => ({ ...row }));
const delivery = (dedupKey: string) => mailbox.deliveryForKey(`messaging:${record.connectionId}:${dedupKey}`);

async function post(agentId: string, text: string): Promise<{ messageId: string }> {
  const response = await runCauseEffect(
    agents.messaging.outboundTool(
      agentId,
      { threadId: `thread-${agentId}`, turnId: `turn-${agentId}` },
      "messaging_post",
      { connection: record.connectionId, place: CHANNEL, text },
      () => Effect.succeed([]),
    ),
  );
  const item = response.contentItems[0];
  assert.ok(item && "text" in item, "The post has no tool result.");
  const result = JSON.parse(item.text);
  assert.ok(isDynamicRecord(result) && isString(result.messageId), `The post failed: ${item.text}`);
  assert.equal(result.ping, undefined, "The tool result shows the pinged people to the agent.");
  return { messageId: result.messageId };
}

try {
  await runCauseEffect(messaging.start());
  const orchestrator = await runCauseEffect(messaging.addOrchestrator("slack", { workspaceId: WORKSPACE }));
  const research = await runCauseEffect(
    agents.createAgentProfile({ name: "Research", description: "", avatarSeed: "research", avatarHue: null }),
  );
  let thread = "";
  let dropped = "";

  await step("Slack translates the status and keeps a matching answer unchanged", async () => {
    const input = event("app_mention", MENTIONER, undefined, `<@${BOT}> status test`);
    assert.ok(input);
    const key = deliver(input);
    const request = await waitFor("a Slack request", () => delivery(key));
    const link = agents.messaging.store.linkByKey(record.connectionId, CHANNEL, input.threadKey);
    assert.ok(link);
    const turn = { agentId: link.agentId, threadId: link.threadId, turnId: "status-test" };
    const scope = Effect.runSync(Scope.make());
    await runCauseEffect(mailbox.markStarting(request.delivery.id));
    agents.messaging.event({ type: "turn-started", ...turn }, scope);
    const working = sourceTranslateFor("pt")("status.messaging.working");
    await waitFor("the Portuguese status", () => calls.find((call) => call.text === working));
    const answer = sourceText("status.messaging.working");
    const snapshot = database.readConversation(link.agentId, link.threadId);
    snapshot.messages.push({
      id: "status-answer",
      turnId: turn.turnId,
      author: "assistant",
      text: answer,
      createdAt: new Date().toISOString(),
      status: "completed",
    });
    database.persistStreamingMessage({ snapshot, messageId: "status-answer", eventType: "item.completed" });
    await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
    agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
    await waitFor("the original answer", () =>
      calls.find((call) => call.method === "postAnswer" && call.text === answer),
    );
    return { working, answer };
  });

  await step("a post with a live mention records the person; other posts record nobody", async () => {
    await post(research.id, "Weekly report, no question. Ask `<@UCODE>` or see [<@ULINK>](https://e.x).");
    assert.deepEqual(pingRows(), [], "A post with no live mention recorded a ping.");
    const pinged = await post(research.id, `<@${PINGED}> which logo do we ship: A or B?`);
    thread = pinged.messageId;
    assert.deepEqual(pingRows(), [
      {
        thread_key: thread,
        user_id: PINGED,
        agent_id: research.id,
        text: `<@${PINGED}> which logo do we ship: A or B?`,
      },
    ]);
    return { thread, pings: pingRows() };
  });

  await step("a reply without a mention from a person who was not pinged reaches no agent", async () => {
    const before = calls.length;
    dropped = deliver(event("message", OTHER, thread, "nice"));
    assert.equal(delivery(dropped), null, "A reply of a person who was not pinged reached an agent.");
    assert.equal(agents.messaging.store.linkByKey(record.connectionId, CHANNEL, thread), null);
    assert.deepEqual(calls.slice(before), [], "OpenBot answered a reply that does not address it.");
    return { ignored: true };
  });

  await step("the pinged person's reply reaches the Orchestrator with the post as context", async () => {
    const key = deliver(event("message", PINGED, thread, "B, the blue one."));
    const queued = await waitFor("the delivery of the pinged person's reply", () => delivery(key));
    assert.equal(delivery(dropped), null, "A reply of a person who was not pinged reached an agent.");
    const link = agents.messaging.store.linkByKey(record.connectionId, CHANNEL, thread);
    assert.ok(link, "The thread has no link after the reply.");
    assert.equal(link.agentId, orchestrator.agentId, "The reply did not go to the Slack Orchestrator.");
    const origin = mailbox.messagingOrigin(queued.delivery.id);
    assert.deepEqual(origin?.replyTo, {
      authorName: "OpenBot, a post by your teammate Research",
      text: `<@${PINGED}> which logo do we ship: A or B?`,
      sentAt: origin?.replyTo?.sentAt,
    });
    assert.ok(queued.delivery.text.includes("B, the blue one."), "The delivery does not have the reply.");
    assert.equal(pingRows().length, 1, "The link deleted the pings that decide who the thread hears.");
    return { agentId: link.agentId, replyTo: origin?.replyTo };
  });

  await step("after the link, only the pinged person or a mention reaches the Orchestrator", async () => {
    const link = agents.messaging.store.linkByKey(record.connectionId, CHANNEL, thread);
    const before = calls.length;
    const ignored = deliver(event("message", OTHER, thread, "Agreed, B."));
    assert.equal(delivery(ignored), null, "A reply of a person who was not pinged reached the linked thread.");
    assert.deepEqual(calls.slice(before), [], "OpenBot answered a reply that does not address it.");
    const again = deliver(event("message", PINGED, thread, "Also make it bigger."));
    const queued = await waitFor("the delivery of the pinged person's second reply", () => delivery(again));
    const origin = mailbox.messagingOrigin(queued.delivery.id);
    assert.equal(origin?.linkId, link?.linkId, "The reply did not go to the thread's conversation.");
    assert.equal(origin?.replyTo, undefined, "A later reply got the post again.");
    const mention = deliver(event("app_mention", OTHER, thread, `<@${BOT}> agreed, B.`));
    const mentioned = await waitFor("the delivery of a mention in the thread", () => delivery(mention));
    assert.equal(mailbox.messagingOrigin(mentioned.delivery.id)?.linkId, link?.linkId);
    assert.equal(delivery(ignored), null, "A reply of a person who was not pinged reached the linked thread.");
    return { ignored: true, pingedReply: origin?.linkId, mention: "reached" };
  });

  await step("a pinged person's first reply with a mention also gets the post as context", async () => {
    const asked = await post(research.id, `<@${OTHER}> can you review the copy?`);
    const key = deliver(event("app_mention", OTHER, asked.messageId, `<@${BOT}> yes, it reads well`));
    const queued = await waitFor("the delivery of a pinged reply with a mention", () => delivery(key));
    const origin = mailbox.messagingOrigin(queued.delivery.id);
    assert.equal(
      origin?.replyTo?.text,
      `<@${OTHER}> can you review the copy?`,
      "The reply lost the post that it answers.",
    );
    return { replyTo: origin?.replyTo?.authorName };
  });

  await step("a thread reply that mentions OpenBot is left to its app_mention event", async () => {
    assert.equal(event("message", PINGED, thread, `<@${BOT}> also make it bigger`), null);
    assert.ok(event("app_mention", PINGED, thread, `<@${BOT}> also make it bigger`));
    return { messageEvent: null, appMention: "kept" };
  });

  await step("a thread reply that starts with another person's mention talks to that person (#10669)", async () => {
    assert.equal(event("message", PINGED, thread, `<@${OTHER}> what do you think?`), null);
    assert.equal(event("message", PINGED, thread, ` <@${OTHER}|ola> what do you think?`), null);
    assert.ok(event("message", PINGED, thread, `Also ask <@${OTHER}> about it.`), "A later mention dropped a reply.");
    assert.ok(event("message", PINGED, thread, "<!here> also make it bigger"), "A room mention dropped a reply.");
    return { leadingMention: null, laterMention: "kept", roomMention: "kept" };
  });

  await step("a thread mention tells the agent that the message mentions it (#20995)", async () => {
    const MENTION_LINE = "This message mentions you: answer it. Do not answer NO_REPLY.";
    const mention = deliver(event("app_mention", MENTIONER, thread, `<@${BOT}> <@${PINGED}> what do you think?`));
    const mentioned = await waitFor("the delivery of a mention that also names a person", () => delivery(mention));
    assert.equal(mailbox.messagingOrigin(mentioned.delivery.id)?.mentioned, true, "The mention was not stored.");
    const mentionPrompt = await runCauseEffect(agents.messaging.prepare(mentioned));
    assert.ok(mentionPrompt?.text.includes(MENTION_LINE), "The agent is not told that the message mentions it.");
    const link = agents.messaging.store.linkByKey(record.connectionId, CHANNEL, thread);
    assert.ok(link, "The thread has no link.");
    const replied = mailbox
      .unresolvedMessagingDeliveries(link.linkId)
      .find((context) => mailbox.messagingOrigin(context.delivery.id)?.authorId === PINGED);
    assert.ok(replied, "No reply without a mention waits in the thread.");
    assert.equal(mailbox.messagingOrigin(replied.delivery.id)?.mentioned, undefined);
    const replyPrompt = await runCauseEffect(agents.messaging.prepare(replied));
    assert.ok(replyPrompt, "The reply without a mention has no prompt.");
    assert.ok(
      !replyPrompt.text.includes(MENTION_LINE),
      "A reply without a mention is told that it mentions the agent.",
    );
    return { mention: "told", reply: "not told" };
  });

  await step("a mention by the app's bot ID reaches the Orchestrator like a mention (#25883)", async () => {
    const topLevel = event("message", MENTIONER, undefined, `<@${BOT_ID}> summarize this channel`);
    assert.ok(topLevel, "A channel message that mentions the app's bot ID was dropped.");
    assert.equal(topLevel.mentioned, true, "A bot ID mention is not a mention.");
    assert.equal(topLevel.requiresLink, false, "A bot ID mention needs a linked thread.");
    assert.equal(topLevel.text, "summarize this channel", "The bot ID stays in the text.");
    const queued = await waitFor("the delivery of a bot ID mention", () => delivery(deliver(topLevel)));
    assert.equal(mailbox.messagingOrigin(queued.delivery.id)?.mentioned, true, "The bot ID mention was not stored.");
    const inThread = event("message", PINGED, thread, `<@${BOT_ID}|OpenBot> also make it bigger`);
    assert.equal(inThread?.mentioned, true, "A thread reply that starts with the bot ID mention was dropped.");
    assert.equal(event("message", PINGED, thread, `<@${BOT}> <@${BOT_ID}> again`), null);
    assert.equal(event("message", MENTIONER, undefined, `<@${OTHER_APP_BOT_ID}> summarize this channel`), null);
    assert.equal(event("message", PINGED, thread, `<@${OTHER_APP_BOT_ID}> what do you think?`), null);
    return { topLevel: "delivered", threadReply: "mention", bothForms: "left to app_mention", otherApp: null };
  });

  report.passed = true;
} finally {
  await runCauseEffect(messaging.stop());
  await runCauseEffect(agents.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`Slack ping reply check passed. Report: ${REPORT}\n`);
