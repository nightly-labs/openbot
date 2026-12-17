import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DISCORD_BOT_PERMISSIONS, DISCORD_MANAGE_THREADS } from "@openbot/contracts/discord-app";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { DiscordApiErrorCode, DiscordApiRequest } from "@openbot/contracts/signal-protocol/discord-api";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Result } from "effect";
import {
  type DiscordRestRequest,
  type DiscordTransport,
  DiscordTransportError,
  decodeDiscordApiRequest,
  makeDiscordApi,
} from "../remote/api/src/discord-api";
import { DiscordState } from "../remote/api/src/discord-events";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { discordDriver } from "../src/backend/messaging/discord/discord-driver";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import { MessagingThreads } from "../src/backend/messaging/messaging-threads";
import {
  DiscordApiError,
  MessagingAdapterError,
  type MessagingIngress,
} from "../src/backend/messaging/messaging-types";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-discord-change-post-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-messaging-discord-change-post-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const APP = "300000000000000001";
const GUILD = "100000000000000001";
const OTHER_GUILD = "100000000000000002";
const FORUM = "110000000000000001";
const TEXT = "110000000000000002";
const POST = "120000000000000001";
const ARCHIVED_POST = "120000000000000002";
const TEXT_THREAD = "120000000000000003";
const OTHER_GUILD_POST = "120000000000000004";
const DOOMED_POST = "120000000000000005";
const STAFF_FORUM = "110000000000000003";
const STAFF_POST = "120000000000000006";
const FLAKY_POST = "120000000000000007";
const MISSING_POST = "120000000000000099";
const TAG_BUG = "150000000000000001";
const TAG_SOLVED = "150000000000000002";
const OTHER_TAG = "150000000000000003";
const MOD_ROLE = "130000000000000001";
const HELPER_ROLE = "130000000000000002";
const ADMIN_ROLE = "130000000000000003";
const OWNER = "140000000000000001";
const MOD = "140000000000000002";
const HELPER = "140000000000000003";
const MEMBER = "140000000000000004";
const DENIED_MOD = "140000000000000005";
const ADMIN = "140000000000000006";
const TIMED_OUT_MOD = "140000000000000007";
const GONE_MEMBER = "140000000000000008";
const AGENT = "agent-change-post-e2e";
const SECRET = "change-post-secret-6b1e0c9a";
registerSecretValue(SECRET);

const VIEW_AND_SEND = (1n << 10n) | (1n << 11n);
const MANAGE_THREADS = (1n << 34n).toString();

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
    "Discord itself: a fake REST client keeps the channels, so Discord's own checks of a thread change are not run.",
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

interface FakeChannel {
  id: string;
  guild_id: string;
  type: number;
  name: string;
  parent_id?: string;
  flags?: number;
  thread_metadata?: { archived: boolean; locked: boolean };
  applied_tags?: string[];
  available_tags?: { id: string; name: string }[];
  permission_overwrites?: { id: string; type: number; allow: string; deny: string }[];
}

const channels = new Map<string, FakeChannel>();
function thread(id: string, parent: string, guild = GUILD, archived = false): FakeChannel {
  return {
    id,
    guild_id: guild,
    type: 11,
    name: `post ${id.slice(-1)}`,
    parent_id: parent,
    flags: 0,
    thread_metadata: { archived, locked: false },
  };
}
for (const channel of [
  {
    id: FORUM,
    guild_id: GUILD,
    type: 15,
    name: "help",
    flags: 1 << 4,
    available_tags: [
      { id: TAG_BUG, name: "Bug" },
      { id: TAG_SOLVED, name: "Solved" },
    ],
    permission_overwrites: [
      { id: HELPER_ROLE, type: 0, allow: MANAGE_THREADS, deny: "0" },
      { id: DENIED_MOD, type: 1, allow: "0", deny: MANAGE_THREADS },
    ],
  },
  { id: TEXT, guild_id: GUILD, type: 0, name: "general" },
  thread(POST, FORUM),
  thread(ARCHIVED_POST, FORUM, GUILD, true),
  thread(TEXT_THREAD, TEXT),
  thread(OTHER_GUILD_POST, FORUM, OTHER_GUILD),
  thread(DOOMED_POST, FORUM),
  {
    id: STAFF_FORUM,
    guild_id: GUILD,
    type: 15,
    name: "staff",
    permission_overwrites: [{ id: GUILD, type: 0, allow: "0", deny: (1n << 10n).toString() }],
  },
  thread(STAFF_POST, STAFF_FORUM),
  thread(FLAKY_POST, FORUM, GUILD, true),
])
  channels.set(channel.id, channel);

const members = new Map<string, { roles: string[]; communication_disabled_until?: string }>([
  [OWNER, { roles: [] }],
  [MOD, { roles: [MOD_ROLE] }],
  [HELPER, { roles: [HELPER_ROLE] }],
  [MEMBER, { roles: [] }],
  [DENIED_MOD, { roles: [MOD_ROLE] }],
  [ADMIN, { roles: [ADMIN_ROLE] }],
  [TIMED_OUT_MOD, { roles: [MOD_ROLE], communication_disabled_until: new Date(Date.now() + 3_600_000).toISOString() }],
]);
const guild = {
  id: GUILD,
  owner_id: OWNER,
  roles: [
    { id: GUILD, permissions: VIEW_AND_SEND.toString() },
    { id: MOD_ROLE, permissions: MANAGE_THREADS },
    { id: HELPER_ROLE, permissions: "0" },
    { id: ADMIN_ROLE, permissions: (1n << 3n).toString() },
  ],
};

const hostRequests: DiscordApiRequest[] = [];
const writes: { method: string; route: string; body?: unknown }[] = [];

function applyPatch(channel: FakeChannel, body: DynamicRecord) {
  const metadata = channel.thread_metadata ?? { archived: false, locked: false };
  const others = Object.keys(body).filter((key) => key !== "archived");
  if (metadata.archived && body.archived !== false && others.length)
    return Effect.fail(new DiscordTransportError({ status: 400 }));
  if (typeof body.name === "string") channel.name = body.name;
  if (typeof body.flags === "number") channel.flags = body.flags;
  if (Array.isArray(body.applied_tags)) channel.applied_tags = body.applied_tags.map(String);
  if (typeof body.locked === "boolean") metadata.locked = body.locked;
  if (typeof body.archived === "boolean") metadata.archived = body.archived;
  channel.thread_metadata = metadata;
  return Effect.succeed(structuredClone(channel));
}

const rest: DiscordTransport = {
  request: (input: DiscordRestRequest) =>
    Effect.suspend<unknown, DiscordTransportError, never>(() => {
      const channelRoute = /^\/channels\/([0-9]+)$/u.exec(input.route);
      const channel = channelRoute?.[1] ? channels.get(channelRoute[1]) : undefined;
      if (input.method !== "GET") writes.push({ method: input.method, route: input.route, body: input.body });
      if (channelRoute && !channel) return Effect.fail(new DiscordTransportError({ status: 404 }));
      if (channel && input.method === "GET") return Effect.succeed(structuredClone(channel));
      if (channel?.id === FLAKY_POST && input.method === "PATCH" && record(input.body).archived === true)
        return Effect.fail(new DiscordTransportError({ status: 429, retryAfterMs: 10 }));
      if (channel && input.method === "PATCH") return applyPatch(channel, record(input.body));
      if (channel && input.method === "DELETE") {
        channels.delete(channel.id);
        return Effect.succeed(structuredClone(channel));
      }
      if (input.method === "GET" && input.route === `/guilds/${GUILD}`) return Effect.succeed(structuredClone(guild));
      const member = /^\/guilds\/[0-9]+\/members\/([0-9]+)$/u.exec(input.route)?.[1];
      const found = member ? members.get(member) : undefined;
      if (input.method === "GET" && found) return Effect.succeed(structuredClone(found));
      return Effect.fail(new DiscordTransportError({ status: 404 }));
    }),
};

const signal = new DiscordState(APP);
const gateway = (t: string, d: unknown): Parameters<DiscordState["handle"]>[0] =>
  JSON.parse(JSON.stringify({ op: 0, s: 1, t, d }));
signal.handle(
  gateway("READY", {
    v: 10,
    user: { id: APP, username: "OpenBot", bot: true },
    application: { id: APP, flags: 0 },
    guilds: [{ id: GUILD, unavailable: true }],
    session_id: "session",
    resume_gateway_url: "wss://gateway.discord.gg",
    shard: [0, 1],
  }),
);
signal.handle(gateway("GUILD_CREATE", { id: GUILD, name: "Help desk", channels: [] }));
const signalApi = makeDiscordApi(rest, signal);

const ingress: MessagingIngress = {
  acquire: () => () => {},
  state: () => "online",
  onState: () => () => {},
  handle: () => {},
  telegram: { available: () => false, call: unused, download: unused, upload: unused },
  reconnect: () => {},
  onDiscordRoutes: () => () => {},
  onLinkedRoutes: () => () => {},
  discord: (request, decode) => {
    hostRequests.push(request);
    const decoded = decodeDiscordApiRequest(JSON.parse(JSON.stringify(request)));
    const refused = (code: DiscordApiErrorCode) =>
      Effect.fail(new MessagingAdapterError({ cause: new DiscordApiError(request.op, code) }));
    if (!decoded) return refused("invalid_request");
    return signalApi.call(decoded, null).pipe(
      Effect.map((result) => decode(JSON.parse(JSON.stringify(result)))),
      Effect.catch((failure) => refused(failure.code)),
    );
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

async function boot<T>(use: (threads: MessagingThreads, mailbox: MailboxStore) => Promise<T>): Promise<T> {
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
    drivers: [discordDriver({ ingress })],
    downloadsRoot: join(userData, "messaging-downloads"),
    ingress,
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use(threads, mailbox);
  } finally {
    await runCauseEffect(messaging.stop());
    await runCauseEffect(agents.stop());
    database.close();
  }
}

function record(value: unknown): DynamicRecord {
  assert.ok(isDynamicRecord(value), "The value is not an object.");
  return value;
}

const OWNER_TURN = { threadId: "thread-owner-e2e", turnId: "turn-owner-e2e" };

async function change(
  threads: MessagingThreads,
  args: DynamicRecord,
  turn: { threadId: string; turnId: string } = OWNER_TURN,
) {
  const before = { requests: hostRequests.length, writes: writes.length };
  const response = await runCauseEffect(
    threads.outboundTool(AGENT, turn, "messaging_change_post", args, () => Effect.succeed([])),
  );
  return {
    success: response.success,
    result: record(JSON.parse(response.contentItems[0]?.text ?? "{}")),
    requests: hostRequests.slice(before.requests),
    writes: writes.slice(before.writes),
  };
}

function post(id: string): FakeChannel {
  const found = channels.get(id);
  assert.ok(found, `The post ${id} is missing.`);
  return found;
}

try {
  await boot(async (threads) => {
    const connection = threads.store.ensureConnection("discord", GUILD, "Help desk");
    threads.store.updateConnection(connection.connectionId, { enabled: true });
    await runCauseEffect(
      credentials.set(connection.connectionId, { guildId: GUILD, guildName: "Help desk", appId: APP }),
    );
  });

  await boot(async (threads, mailbox) => {
    const connection = threads.store.connections()[0]?.connectionId ?? "";
    assert.ok(connection, "The Discord connection is missing.");

    async function startTurn(
      input: Omit<Parameters<MailboxStore["enqueue"]>[0], "recipientAgentIds">,
      turnId: string,
      agentId = AGENT,
    ) {
      const receipt = await runCauseEffect(mailbox.enqueue({ recipientAgentIds: [agentId], ...input }));
      const delivery = receipt.deliveries[0];
      assert.ok(delivery, "The request made no delivery.");
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
      return { threadId: `thread-${turnId}`, turnId, deliveryId: delivery.id };
    }
    await startTurn({ sender: { kind: "user" }, text: "Moderate the forum." }, OWNER_TURN.turnId);

    await step("the install asks Discord for Manage Threads", async () => {
      const permissions = BigInt(DISCORD_BOT_PERMISSIONS);
      assert.equal(permissions & DISCORD_MANAGE_THREADS, DISCORD_MANAGE_THREADS);
      return { permissions: DISCORD_BOT_PERMISSIONS };
    });

    await step("the OpenBot user renames a post, and a secret in the name is masked", async () => {
      const sent = await change(threads, { connection, place: POST, action: "rename", name: `Fixed: ${SECRET}` });
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.deepEqual(sent.result, { changed: "rename" });
      assert.deepEqual(sent.writes, [
        { method: "PATCH", route: `/channels/${POST}`, body: { name: "Fixed: [redacted]" } },
      ]);
      assert.equal(post(POST).name, "Fixed: [redacted]");
      assert.ok(!JSON.stringify(sent.requests).includes(SECRET), "A secret reached Signal.");
      return { name: post(POST).name };
    });

    await step("lock, unlock, close, reopen, pin and unpin each send one change", async () => {
      const expected: [string, DynamicRecord][] = [
        ["lock", { locked: true }],
        ["unlock", { locked: false }],
        ["close", { archived: true }],
        ["reopen", { archived: false }],
        ["pin", { flags: 2 }],
        ["unpin", { flags: 0 }],
      ];
      for (const [action, body] of expected) {
        const sent = await change(threads, { connection, place: POST, action });
        assert.ok(sent.success, `${action}: ${JSON.stringify(sent.result)}`);
        assert.deepEqual(sent.writes, [{ method: "PATCH", route: `/channels/${POST}`, body }], action);
      }
      return { actions: expected.map(([action]) => action) };
    });

    await step("a change to a closed post reopens it for the change and closes it again", async () => {
      const sent = await change(threads, { connection, place: ARCHIVED_POST, action: "lock" });
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.deepEqual(
        sent.writes.map((write) => write.body),
        [{ locked: true, archived: false }, { archived: true }],
      );
      const renamed = await change(threads, { connection, place: ARCHIVED_POST, action: "rename", name: "Solved" });
      assert.ok(renamed.success, JSON.stringify(renamed.result));
      assert.deepEqual(
        renamed.writes.map((write) => write.body),
        [{ name: "Solved", archived: false }, { archived: true }],
      );
      assert.equal(post(ARCHIVED_POST).thread_metadata?.archived, true);
      assert.equal(post(ARCHIVED_POST).name, "Solved");
      return { archived: true };
    });

    await step("Signal refuses a channel that is not a thread, and changes nothing", async () => {
      for (const action of ["delete", "lock"]) {
        const sent = await change(threads, { connection, place: TEXT, action });
        assert.equal(sent.success, false, `${action} changed a text channel.`);
        assert.deepEqual(sent.writes, [], `${action} reached Discord.`);
        assert.match(String(sent.result.error), /must be a forum post or a thread/u);
      }
      assert.ok(channels.has(TEXT), "The text channel was deleted.");
      return { refused: 2 };
    });

    await step("pin works only on a forum post", async () => {
      const sent = await change(threads, { connection, place: TEXT_THREAD, action: "pin" });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      return sent.result;
    });

    await step("Signal refuses a post of another Discord server", async () => {
      const sent = await change(threads, { connection, place: OTHER_GUILD_POST, action: "delete" });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.ok(channels.has(OTHER_GUILD_POST));
      assert.match(String(sent.result.error), /Manage Threads permission/u);
      return sent.result;
    });

    await step("a wrong post id says that the post does not exist", async () => {
      const sent = await change(threads, { connection, place: MISSING_POST, action: "lock" });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.match(String(sent.result.error), /no post or thread with that id/u);
      return sent.result;
    });

    await step("after a rename, Signal gives the new name of the post", async () => {
      const sent = await change(threads, { connection, place: POST, action: "rename", name: "Renamed post" });
      assert.ok(sent.success, JSON.stringify(sent.result));
      const named = await Effect.runPromise(signalApi.call({ op: "channel", guildId: GUILD, channelId: POST }, null));
      assert.deepEqual(named, { name: "Renamed post" });
      return named;
    });

    await step("when Discord refuses to close a post again, the tool says that the post can be open", async () => {
      const sent = await change(threads, { connection, place: FLAKY_POST, action: "rename", name: "Flaky" });
      assert.equal(sent.success, false);
      assert.match(String(sent.result.error), /closed post can be open now/u);
      assert.equal(
        sent.writes.filter((write) => record(write.body).archived === true).length,
        1,
        "The host retried the change after a part of it was applied.",
      );
      return sent.result;
    });

    await step("tags set the full tag list of a post by tag name", async () => {
      const sent = await change(threads, { connection, place: POST, action: "tags", tags: ["bug", "Solved"] });
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.deepEqual(sent.result, { changed: "tags" });
      assert.deepEqual(sent.writes, [
        { method: "PATCH", route: `/channels/${POST}`, body: { applied_tags: [TAG_BUG, TAG_SOLVED] } },
      ]);
      assert.deepEqual(post(POST).applied_tags, [TAG_BUG, TAG_SOLVED]);
      return { tags: post(POST).applied_tags };
    });

    await step("an unknown tag name gives the forum's tags and changes nothing", async () => {
      const sent = await change(threads, { connection, place: POST, action: "tags", tags: ["Bug", "Feature"] });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.match(String(sent.result.error), /no tag Feature\. Its tags are: Bug, Solved\./u);
      return sent.result;
    });

    await step("a forum that needs a tag refuses a post with no tags", async () => {
      const sent = await change(threads, { connection, place: POST, action: "tags", tags: [] });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.match(String(sent.result.error), /needs at least one tag/u);
      return sent.result;
    });

    await step("tags work only on a forum post", async () => {
      const sent = await change(threads, { connection, place: TEXT_THREAD, action: "tags", tags: ["Bug"] });
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.match(String(sent.result.error), /must be a forum post or a thread/u);
      return sent.result;
    });

    await step("wrong arguments are refused before Signal", async () => {
      const cases: DynamicRecord[] = [
        { connection, place: POST, action: "rename" },
        { connection, place: POST, action: "lock", name: "x" },
        { connection, place: POST, action: "archive" },
        { connection, place: POST, action: "rename", name: "n".repeat(101) },
        { connection, place: POST, action: "rename", name: "   " },
        { connection, place: POST, action: "tags" },
        { connection, place: POST, action: "tags", tags: ["a", "b", "c", "d", "e", "f"] },
        { connection, place: POST, action: "lock", tags: ["Bug"] },
        { connection: "no-such-connection", place: POST, action: "lock" },
      ];
      for (const args of cases) {
        const sent = await change(threads, args);
        assert.equal(sent.success, false, `Accepted ${JSON.stringify(args).slice(0, 80)}`);
        assert.equal(sent.requests.length, 0, "A refused call reached Signal.");
      }
      return { refused: cases.length };
    });

    await step("a turn that OpenBot cannot trace changes nothing", async () => {
      const sent = await change(
        threads,
        { connection, place: POST, action: "lock" },
        { threadId: "thread-untraced", turnId: "turn-untraced" },
      );
      assert.equal(sent.success, false, "An untraced turn changed a post.");
      assert.equal(sent.requests.length, 0);
      assert.match(String(sent.result.error), /cannot confirm/u);
      return sent.result;
    });

    await step("a teammate's turn on a request of the OpenBot user can change a post", async () => {
      await startTurn({ sender: { kind: "user" }, text: "Ask the moderator agent." }, "turn-lead", "agent-lead-e2e");
      const turn = await startTurn(
        {
          sender: { kind: "agent", agentId: "agent-lead-e2e" },
          text: "Lock the post.",
          idempotencyKey: "send-message:turn-lead:call-1",
        },
        "turn-teammate-of-owner",
      );
      const sent = await change(threads, { connection, place: POST, action: "lock" }, turn);
      assert.ok(sent.success, JSON.stringify(sent.result));
      return sent.result;
    });

    await step("an agent's request whose source turn is unknown changes nothing", async () => {
      const turn = await startTurn(
        { sender: { kind: "agent", agentId: "agent-lead-e2e" }, text: "Lock the post." },
        "turn-unknown-source",
      );
      const sent = await change(threads, { connection, place: POST, action: "lock" }, turn);
      assert.equal(sent.success, false);
      assert.equal(sent.requests.length, 0);
      assert.match(String(sent.result.error), /cannot confirm/u);
      return sent.result;
    });

    await step("a routine or workflow turn cannot change a post", async () => {
      const turn = await startTurn(
        {
          sender: {
            kind: "routine",
            routineId: "routine-e2e",
            runId: "run-e2e",
            routineName: "Forum care",
            scheduledFor: new Date().toISOString(),
          },
          text: "Lock the post.",
        },
        "turn-routine",
      );
      const sent = await change(threads, { connection, place: POST, action: "lock" }, turn);
      assert.equal(sent.success, false, "A routine turn changed a post.");
      assert.equal(sent.requests.length, 0);
      assert.match(String(sent.result.error), /routine or a workflow cannot change/u);
      return sent.result;
    });

    const link = threads.store.ensureLink({
      connectionId: connection,
      agentId: "agent-orchestrator-e2e",
      platformChannelId: POST,
      threadKey: "conversation-e2e",
      isDirect: false,
      title: "help",
    });
    let turns = 0;
    async function askedBy(authorId: string, linkId = link.linkId) {
      turns += 1;
      const turnId = `turn-asked-${turns}`;
      const receipt = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "agent", agentId: "agent-orchestrator-e2e" },
          recipientAgentIds: [AGENT],
          text: "Lock the post.",
          messagingReturn: { linkId, authorId, authorName: "Member", platformMessageId: `m${turns}` },
        }),
      );
      const delivery = receipt.deliveries[0];
      assert.ok(delivery, "The request made no delivery.");
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
      return { threadId: `thread-teammate-${turns}`, turnId };
    }

    await step("in a Discord chat, a member without Manage Threads cannot change a post", async () => {
      for (const authorId of [MEMBER, DENIED_MOD, TIMED_OUT_MOD, GONE_MEMBER]) {
        const sent = await change(threads, { connection, place: POST, action: "lock" }, await askedBy(authorId));
        assert.equal(sent.success, false, `${authorId} locked the post.`);
        assert.deepEqual(sent.writes, [], "The change reached Discord.");
        assert.match(String(sent.result.error), /does not have Manage Threads/u);
      }
      return { refused: [MEMBER, DENIED_MOD, TIMED_OUT_MOD, GONE_MEMBER] };
    });

    await step(
      "in a Discord chat, a moderator, a forum helper, the admin and the owner can change a post",
      async () => {
        for (const authorId of [MOD, HELPER, ADMIN, OWNER]) {
          const sent = await change(threads, { connection, place: POST, action: "lock" }, await askedBy(authorId));
          assert.ok(sent.success, `${authorId}: ${JSON.stringify(sent.result)}`);
          assert.equal(sent.writes.length, 1);
        }
        return { allowed: [MOD, HELPER, ADMIN, OWNER] };
      },
    );

    await step(
      "in a Discord chat, a moderator cannot change a post of a forum that the moderator cannot see",
      async () => {
        const sent = await change(threads, { connection, place: STAFF_POST, action: "delete" }, await askedBy(MOD));
        assert.equal(sent.success, false, "A moderator changed a hidden post.");
        assert.deepEqual(sent.writes, []);
        assert.ok(channels.has(STAFF_POST));
        assert.match(String(sent.result.error), /does not have Manage Threads/u);
        return sent.result;
      },
    );

    await step("in a Discord chat, a post of another server gives the reason, not try again", async () => {
      const sent = await change(threads, { connection, place: OTHER_GUILD_POST, action: "lock" }, await askedBy(MOD));
      assert.equal(sent.success, false);
      assert.deepEqual(sent.writes, []);
      assert.match(String(sent.result.error), /Manage Threads permission/u);
      assert.doesNotMatch(String(sent.result.error), /Try again/u);
      return sent.result;
    });

    await step("in a Discord chat, a wrong post id says that the post does not exist", async () => {
      const sent = await change(threads, { connection, place: MISSING_POST, action: "lock" }, await askedBy(MOD));
      assert.equal(sent.success, false);
      assert.match(String(sent.result.error), /no post or thread with that id/u);
      return sent.result;
    });

    await step("the chat turn of a linked thread with no known person changes nothing", async () => {
      const sent = await change(
        threads,
        { connection, place: POST, action: "delete" },
        { threadId: link.threadId, turnId: "turn-linked-unknown" },
      );
      assert.equal(sent.success, false);
      assert.equal(sent.requests.length, 0);
      return sent.result;
    });

    await step("a person of another connection cannot change a post of this server", async () => {
      const other = threads.store.ensureConnection("discord", OTHER_GUILD, "Elsewhere");
      const otherLink = threads.store.ensureLink({
        connectionId: other.connectionId,
        agentId: "agent-orchestrator-e2e",
        platformChannelId: OTHER_GUILD_POST,
        threadKey: "elsewhere-e2e",
        isDirect: false,
        title: "elsewhere",
      });
      const sent = await change(
        threads,
        { connection, place: POST, action: "delete" },
        await askedBy(OWNER, otherLink.linkId),
      );
      assert.equal(sent.success, false);
      assert.equal(sent.requests.length, 0);
      assert.ok(channels.has(POST));
      return sent.result;
    });

    await step("a moderator deletes a post", async () => {
      const sent = await change(threads, { connection, place: DOOMED_POST, action: "delete" }, await askedBy(MOD));
      assert.ok(sent.success, JSON.stringify(sent.result));
      assert.deepEqual(sent.writes, [{ method: "DELETE", route: `/channels/${DOOMED_POST}`, body: undefined }]);
      assert.equal(channels.has(DOOMED_POST), false);
      return sent.result;
    });
  });

  await step("Signal refuses an invalid thread change that a host sends", async () => {
    const base = { op: "updateThread", guildId: GUILD, channelId: POST };
    assert.ok(decodeDiscordApiRequest({ ...base, locked: true }), "A valid change was refused.");
    for (const request of [
      base,
      { ...base, name: "" },
      { ...base, name: "n".repeat(101) },
      { ...base, locked: true, flags: 2 },
      { op: "deleteThread", guildId: GUILD, channelId: POST, name: "x" },
      { op: "memberPermissions", guildId: GUILD, channelId: POST },
      { ...base, appliedTags: [TAG_BUG, TAG_BUG] },
      { ...base, appliedTags: ["1", "2", "3", "4", "5", "6"] },
    ])
      assert.equal(decodeDiscordApiRequest(request), null, `Signal accepted ${JSON.stringify(request).slice(0, 120)}`);
    const foreign = await Effect.runPromise(
      Effect.result(signalApi.call({ ...base, op: "updateThread", appliedTags: [OTHER_TAG] }, null)),
    );
    assert.ok(Result.isFailure(foreign), "Signal set a tag of another forum.");
    assert.equal(foreign.failure.code, "invalid_request");
    return { refused: 9 };
  });

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Discord change post check passed. Report: ${REPORT}\n`);
