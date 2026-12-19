import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseWhatsAppAgentToken } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { gc } from "bun";
import { Effect, Result, Schema } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { messagingIdempotencyKey } from "../src/backend/messaging/messaging-idempotency";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import { WHATSAPP_AGENT_LIMITS } from "../src/backend/messaging/whatsapp-agent/whatsapp-agent-api";
import {
  WHATSAPP_AGENT_CREDENTIAL,
  WhatsAppAgentRuntime,
  whatsAppAgentDriver,
  whatsAppAgentWorkspaceId,
} from "../src/backend/messaging/whatsapp-agent/whatsapp-agent-driver";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { parseConnectWhatsAppAgentInput } from "../src/main/ipc/messaging-inputs";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-whatsapp-agent-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-whatsapp-agent-e2e-"));
const userData = join(root, "user-data");
const home = join(root, "home");

const TOKEN = "EAAG-fake-agent-token-0123456789abcdef";
const ROTATED = "EAAG-rotated-token-0123456789abcdef";
const OWNER = "user:50972923564215";
const AGENT_ENTRY = "123456789";
const OWNER_MESSAGE_ID = "wamid.HBgOdXNlcjo1MDk3MjkyMzU2NDIxNRUCABIYFDNFQjBEOUEyN0IxOEY2QTJBNEM3AA==";
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000100e221bc330000000049454e44ae426082",
  "hex",
);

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
    "The real WhatsApp Agent Platform: a local server that follows the developer manual (version 1, 2026-08-25) stands in for https://api.whatsapp.com/agent/v1.",
    "An agent turn: no provider runs. The steps check the delivery, the prompt, and the adapter calls that a real answer uses.",
    "An approval reply (1 or 2): it needs a pending approval of a real turn.",
    "The 60 second back-off after 409 (a newer poll replaced this one).",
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

async function until<T>(read: () => T | null | undefined | false, label: string, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await new Promise((resume) => setTimeout(resume, 25));
  }
}

interface FakeInbound {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  audio?: { id: string; mime_type: string; sha256: string; voice: boolean };
}

interface Entry {
  offset: number;
  message: FakeInbound;
}

const SentMessage = Schema.Struct({
  to: Schema.String,
  type: Schema.String,
  text: Schema.optional(Schema.Struct({ body: Schema.String })),
  image: Schema.optional(Schema.Struct({ id: Schema.String })),
});
type SentMessage = typeof SentMessage.Type;
const decodeSent = Schema.decodeUnknownSync(SentMessage);

const StatusUpdate = Schema.Struct({
  message_id: Schema.String,
  status: Schema.String,
  typing_indicator: Schema.optional(Schema.Struct({ type: Schema.String })),
});
type StatusUpdate = typeof StatusUpdate.Type;
const decodeStatus = Schema.decodeUnknownSync(StatusUpdate);

const PostArgs = Schema.Struct({
  place: Schema.String,
  text: Schema.String,
  files: Schema.optional(Schema.Array(Schema.String)),
});
type PostArgs = typeof PostArgs.Type;

class FakeAgentPlatform {
  readonly entries: Entry[] = [];
  readonly sent: SentMessage[] = [];
  readonly statuses: StatusUpdate[] = [];
  readonly media = new Map<string, { bytes: Uint8Array; mimeType: string }>();
  readonly polls: Array<{ offset: string | null; at: number }> = [];
  readonly contentAuth: string[] = [];
  token = TOKEN;
  #nextOffset = 1_000;
  #waiters = new Set<() => void>();
  #pollId = 0;
  readonly extraTokens = new Set<string>();
  #media = 0;
  readonly server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    idleTimeout: 60,
    fetch: (request) => this.#fetch(request),
  });

  get origin(): string {
    return `http://127.0.0.1:${this.server.port}`;
  }

  receive(message: FakeInbound): void {
    this.entries.push({ offset: this.#nextOffset, message });
    this.#nextOffset += 1;
    for (const wake of this.#waiters) wake();
  }

  text(id: string, body: string, sentAt = Date.now()): void {
    this.receive({ from: OWNER, id, timestamp: String(Math.floor(sentAt / 1_000)), type: "text", text: { body } });
  }

  addMedia(bytes: Uint8Array, mimeType: string): string {
    this.#media += 1;
    const id = `media-${this.#media}`;
    this.media.set(id, { bytes, mimeType });
    return id;
  }

  textsToOwner(): string[] {
    return this.sent
      .filter((entry) => entry.to === OWNER && entry.type === "text")
      .map((entry) => entry.text?.body ?? "");
  }

  async #fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/content/")) {
      this.contentAuth.push(request.headers.get("authorization") ?? "");
      if (request.headers.get("authorization") !== `Bearer ${this.token}`) return error(401, 190);
      const media = this.media.get(url.pathname.slice("/content/".length));
      return media
        ? new Response(Buffer.from(media.bytes), { headers: { "content-type": media.mimeType } })
        : error(404, 100);
    }
    const auth = request.headers.get("authorization");
    if (url.pathname === "/agent/v1/updates" && [...this.extraTokens].some((token) => auth === `Bearer ${token}`))
      return this.#idle(url, request.signal);
    if (auth !== `Bearer ${this.token}`) return auth ? error(400, 100) : error(401, 190);
    if (url.pathname === "/agent/v1/updates") return this.#updates(url, request.signal);
    if (url.pathname === "/agent/v1/messages" && request.method === "POST") {
      const body = decodeSent(await request.json());
      if (body.to !== OWNER) return error(403, 131_005);
      if (body.text && body.text.body.length > WHATSAPP_AGENT_LIMITS.text) return error(400, 100);
      this.sent.push(body);
      const id = `wamid.out-${this.sent.length}`;
      return Response.json({
        messaging_product: "whatsapp",
        contacts: [{ input: OWNER, wa_id: OWNER }],
        messages: [{ id }],
      });
    }
    if (url.pathname === "/agent/v1/statuses" && request.method === "POST") {
      this.statuses.push(decodeStatus(await request.json()));
      return Response.json({ success: true });
    }
    if (url.pathname === "/agent/v1/media" && request.method === "POST") {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof Blob) || form.get("messaging_product") !== "whatsapp") return error(400, 131_009);
      const id = this.addMedia(new Uint8Array(await file.arrayBuffer()), String(form.get("type") ?? file.type));
      return Response.json({ id });
    }
    if (url.pathname.startsWith("/agent/v1/media/") && request.method === "GET") {
      const id = url.pathname.slice("/agent/v1/media/".length);
      const media = this.media.get(id);
      if (!media) return error(400, 100);
      return Response.json({
        url: `${this.origin}/content/${id}`,
        mime_type: media.mimeType,
        file_size: media.bytes.byteLength,
        id,
        messaging_product: "whatsapp",
      });
    }
    return error(404, 100);
  }

  async #idle(url: URL, signal: AbortSignal): Promise<Response> {
    const timeout = Math.min(25, Math.max(0, Number(url.searchParams.get("timeout") ?? 15)));
    if (url.searchParams.get("offset") === null && timeout === 0)
      return Response.json({ object: "whatsapp_agent_platform", entry: [], next_offset: 1 });
    await new Promise<void>((wake) => {
      const timer = setTimeout(wake, timeout * 1_000);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        wake();
      });
    });
    return new Response(null, { status: 204 });
  }

  async #updates(url: URL, signal: AbortSignal): Promise<Response> {
    this.#pollId += 1;
    const pollId = this.#pollId;
    const raw = url.searchParams.get("offset");
    this.polls.push({ offset: raw, at: Date.now() });
    const timeout = Math.min(25, Math.max(0, Number(url.searchParams.get("timeout") ?? 15)));
    const offset = raw === null ? this.#nextOffset : Math.max(0, Number(raw));
    const deadline = Date.now() + timeout * 1_000;
    for (;;) {
      if (pollId !== this.#pollId) return error(409, 1_752_041);
      const ready = this.entries.filter((entry) => entry.offset >= offset);
      if (ready.length) {
        const page = ready.slice(0, Number(url.searchParams.get("limit") ?? 50));
        const last = page.at(-1)?.offset ?? offset;
        return Response.json({
          object: "whatsapp_agent_platform",
          entry: [
            {
              id: AGENT_ENTRY,
              changes: [
                {
                  field: "messages",
                  value: {
                    messaging_product: "whatsapp",
                    contacts: [{ wa_id: OWNER, profile: { name: "Ada" } }],
                    messages: page.map((entry) => entry.message),
                    statuses: [],
                  },
                },
              ],
            },
          ],
          next_offset: last + 1,
        });
      }
      const left = deadline - Date.now();
      if (raw === null && timeout === 0)
        return Response.json({ object: "whatsapp_agent_platform", entry: [], next_offset: this.#nextOffset });
      if (left <= 0 || signal.aborted) return new Response(null, { status: 204 });
      await new Promise<void>((wake) => {
        const done = () => {
          clearTimeout(timer);
          this.#waiters.delete(done);
          wake();
        };
        const timer = setTimeout(done, Math.min(left, 250));
        this.#waiters.add(done);
      });
    }
  }
}

function error(status: number, code: number): Response {
  return Response.json(
    { error: { message: `(#${code}) fake`, type: "OAuthException", code, fbtrace_id: "fake" } },
    { status },
  );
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

const platform = new FakeAgentPlatform();
const credentials = memoryCredentials();

interface Booted {
  agents: AgentService;
  messaging: MessagingService;
  mailbox: MailboxStore;
}

async function boot<T>(use: (services: Booted) => Promise<T>): Promise<T> {
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agents = new AgentService({ store, mailbox, browser, sidebarLayout: sidebar });
  const runtime = new WhatsAppAgentRuntime({ origin: platform.origin });
  const messaging = new MessagingService({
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
    drivers: [whatsAppAgentDriver({ runtime })],
    downloadsRoot: join(userData, "messaging-downloads"),
    whatsappAgent: runtime,
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use({ agents, messaging, mailbox });
  } finally {
    await runCauseEffect(messaging.stop());
    await runCauseEffect(agents.stop());
    database.close();
    gc(true);
  }
}

const WORKSPACE = whatsAppAgentWorkspaceId(TOKEN);

function connectionId(agents: AgentService): string {
  const record = agents.messaging.store.connectionForWorkspace("whatsapp-agent", WORKSPACE);
  assert.ok(record, "No WhatsApp agent connection row.");
  return record.connectionId;
}

function received(agents: AgentService, id: string): boolean {
  return agents.messaging.received(messagingIdempotencyKey(connectionId(agents), `${OWNER}:${id}`));
}

async function failureText(operation: Effect.Effect<unknown, { readonly cause: unknown }>): Promise<string> {
  const result = await Effect.runPromise(Effect.result(operation));
  assert.ok(Result.isFailure(result), "The operation did not fail.");
  const cause = result.failure.cause;
  return cause instanceof Error ? cause.message : String(cause);
}

async function post(
  agents: AgentService,
  agentId: string,
  args: PostArgs,
  files: Array<{ name: string; path: string; mimeType: string }> = [],
): Promise<{ success: boolean; text: string }> {
  const result = await runCauseEffect(
    agents.messaging.outboundTool(
      agentId,
      { threadId: `thread-${agentId}`, turnId: `turn-${agentId}-${Date.now()}` },
      "messaging_post",
      { connection: connectionId(agents), ...args },
      () => Effect.succeed(files),
    ),
  );
  return { success: result.success, text: result.contentItems[0]?.text ?? "" };
}

function clearQueue(agents: AgentService, mailbox: MailboxStore): void {
  const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm");
  if (!link) return;
  for (const context of mailbox.unresolvedMessagingDeliveries(link.linkId))
    mailbox.cancelNow(link.agentId, context.delivery.id);
}

function connected(messaging: MessagingService) {
  return messaging.whatsappAgentOverview().connections.find((entry) => entry.state === "connected");
}

let muse = "";

try {
  await boot(async ({ agents, messaging, mailbox }) => {
    const created = await runCauseEffect(
      agents.createAgentProfile({
        name: "Muse",
        description: "Answers on WhatsApp.",
        avatarSeed: "muse",
        avatarHue: null,
      }),
    );
    muse = created.id;

    await step("input: a key with spaces or too short is refused before WhatsApp is called", async () => {
      assert.equal(parseWhatsAppAgentToken("  short  "), null);
      assert.equal(parseWhatsAppAgentToken(`${TOKEN} x`), null);
      assert.equal(parseWhatsAppAgentToken(`  ${TOKEN}\n`), TOKEN);
      assert.throws(() => parseConnectWhatsAppAgentInput({ token: "short", agentId: muse, replaceWorkspaceId: null }));
      assert.equal(platform.polls.length, 0, "A malformed key reached WhatsApp.");
      return { polls: platform.polls.length };
    });

    await step("connect: WhatsApp refuses a wrong key, and nothing is saved", async () => {
      const text = await failureText(
        messaging.connectWhatsAppAgent({
          token: "EAAG-wrong-token-0123456789abcdef",
          agentId: muse,
          replaceWorkspaceId: null,
        }),
      );
      assert.equal(text, sourceText("error.messaging.whatsappAgentTokenRefused"));
      assert.equal(messaging.whatsappAgentOverview().connections.length, 0);
      assert.equal(credentials.keys().length, 0);
      const missing = await failureText(
        messaging.connectWhatsAppAgent({ token: TOKEN, agentId: "no-such-agent", replaceWorkspaceId: null }),
      );
      assert.equal(missing, sourceText("error.messaging.whatsappAgentAgentMissing"));
      return { refused: text };
    });

    await step("connect: a good key links the picked agent and starts the long poll", async () => {
      platform.text("wamid.before-connect", "sent before the connection");
      const result = await runCauseEffect(
        messaging.connectWhatsAppAgent({ token: TOKEN, agentId: muse, replaceWorkspaceId: null }),
      );
      assert.equal(result.workspaceId, WORKSPACE);
      const live = await until(() => connected(messaging), "a connected WhatsApp agent");
      assert.equal(live.platform, "whatsapp-agent");
      assert.equal(live.orchestratorAgentId, muse);
      assert.equal(live.workspaceName, "Muse");
      assert.ok(!JSON.stringify(messaging.whatsappAgentOverview()).includes(TOKEN), "The overview holds the key.");
      const saved = credentials.get(connectionId(agents));
      assert.equal(saved?.[WHATSAPP_AGENT_CREDENTIAL], TOKEN);
      assert.equal(saved?.whatsappAgentOffset, "1001", "The connect step did not save the head of the backlog.");
      await new Promise((resume) => setTimeout(resume, 500));
      assert.equal(
        received(agents, "wamid.before-connect"),
        false,
        "A message from before the connection got an answer.",
      );
      return { state: live.state, offset: saved?.whatsappAgentOffset };
    });

    await step("receive: the owner's message reaches the picked agent, gets a read mark and typing", async () => {
      platform.text(OWNER_MESSAGE_ID, "What is on my calendar today?");
      await until(() => received(agents, OWNER_MESSAGE_ID), "the owner's message in the mailbox");
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      assert.equal(link.agentId, muse, "The message did not reach the picked agent.");
      await until(
        () =>
          platform.statuses.find(
            (status) =>
              status.message_id === OWNER_MESSAGE_ID &&
              status.status === "read" &&
              status.typing_indicator?.type === "text",
          ),
        "a read mark with typing",
      );
      assert.equal(platform.textsToOwner().length, 0, "OpenBot posted a status message to the owner.");
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the owner's chat.");
      const prepared = await runCauseEffect(
        agents.messaging.prepare({ delivery: request.delivery, managedAttachments: [] }),
      );
      const prompt = prepared?.text ?? "";
      assert.ok(prompt.includes("Message from the OpenBot user"), "The prompt does not say the user wrote it.");
      assert.ok(prompt.includes("WhatsApp agent"), "The prompt does not name the WhatsApp agent chat.");
      assert.ok(!prompt.includes("This person is not the OpenBot user"), "The prompt treats the owner as a stranger.");
      const saved = credentials.get(connectionId(agents));
      assert.equal(saved?.whatsappAgentOwnerId, OWNER, "The owner id is not saved for later posts.");
      return { agentId: link.agentId, offset: saved?.whatsappAgentOffset };
    });

    await step("post: an agent posts to the owner, a long text is split under 4096 characters", async () => {
      const short = await post(agents, muse, { place: OWNER, text: "Your **morning** report." });
      assert.ok(short.success, short.text);
      assert.ok(platform.textsToOwner().includes("Your *morning* report."), "The post did not use WhatsApp format.");
      const sent = platform.sent.length;
      const split = await post(agents, muse, { place: OWNER, text: "word ".repeat(1_500) });
      assert.ok(split.success, split.text);
      const parts = platform.sent.slice(sent).map((entry) => entry.text?.body ?? "");
      assert.ok(parts.length >= 2, "The long text was not split.");
      assert.ok(parts.every((part) => part.length <= WHATSAPP_AGENT_LIMITS.text));
      return { parts: parts.length };
    });

    await step("files: a picture goes up as media and is sent as an image", async () => {
      const path = join(root, "chart.png");
      writeFileSync(path, PNG);
      const sent = platform.sent.length;
      const result = await post(agents, muse, { place: OWNER, text: "The chart", files: [path] }, [
        { name: "chart.png", path, mimeType: "image/png" },
      ]);
      assert.ok(result.success, result.text);
      const image = platform.sent.slice(sent).find((entry) => entry.type === "image");
      assert.ok(image, "No image message.");
      const mediaId = image.image?.id ?? "";
      assert.deepEqual(Buffer.from(platform.media.get(mediaId)?.bytes ?? []), PNG, "The uploaded bytes changed.");
      return { mediaId, messages: platform.sent.slice(sent).map((entry) => entry.type) };
    });

    await step("inbound file: a voice note is downloaded with the key and given to the agent", async () => {
      clearQueue(agents, mailbox);
      const audio = Buffer.from("OggS-fake-voice");
      const mediaId = platform.addMedia(audio, "audio/ogg");
      platform.receive({
        from: OWNER,
        id: "wamid.in-voice",
        timestamp: String(Math.floor(Date.now() / 1_000)),
        type: "audio",
        audio: { id: mediaId, mime_type: "audio/ogg; codecs=opus", sha256: "x", voice: true },
      });
      await until(() => received(agents, "wamid.in-voice"), "the voice note in the mailbox");
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm");
      assert.ok(link);
      const request = mailbox
        .unresolvedMessagingDeliveries(link.linkId)
        .find((entry) => entry.managedAttachments.some((file) => file.name.startsWith("voice-message")));
      assert.ok(request, "The voice note has no file.");
      const file = request.managedAttachments.find((entry) => entry.name.startsWith("voice-message"));
      assert.ok(file);
      assert.deepEqual(readFileSync(file.path), audio, "The downloaded bytes changed.");
      assert.ok(platform.contentAuth.length > 0 && platform.contentAuth.every((value) => value === `Bearer ${TOKEN}`));
      return { name: file.name };
    });

    await step("old messages: a message older than one day is not answered", async () => {
      clearQueue(agents, mailbox);
      platform.text("wamid.old", "from last week", Date.now() - 3 * 24 * 60 * 60_000);
      platform.text("wamid.marker-1", "marker after the old one");
      await until(() => received(agents, "wamid.marker-1"), "the marker");
      assert.equal(received(agents, "wamid.old"), false, "A message older than one day reached the agent.");
      return { skipped: "wamid.old" };
    });

    await step("burst: a third message while two wait joins the waiting request, not silence (#26353)", async () => {
      clearQueue(agents, mailbox);
      const sent = platform.sent.length;
      platform.text("wamid.busy-1", "first quick message");
      platform.text("wamid.busy-2", "second quick message");
      await until(
        () => received(agents, "wamid.busy-1") && received(agents, "wamid.busy-2"),
        "the first two messages in the mailbox",
      );
      platform.text("wamid.busy-3", "third quick message");
      await until(() => received(agents, "wamid.busy-3"), "the third message in the waiting request");
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const open = mailbox.unresolvedMessagingDeliveries(link.linkId);
      assert.equal(open.length, 2, "The third message made a third request.");
      assert.equal(open[1]?.delivery.text, "second quick message\n\nthird quick message");
      await until(
        () => platform.statuses.find((status) => status.message_id === "wamid.busy-3" && status.status === "read"),
        "a read mark on the joined message",
      );
      assert.deepEqual(platform.textsToOwner().slice(sent), [], "OpenBot posted a status message.");
      clearQueue(agents, mailbox);
      return { requests: open.length };
    });

    await step("busy: a message with nothing to join, while two wait, gets the busy text, not silence", async () => {
      clearQueue(agents, mailbox);
      const busy = sourceText("status.messaging.busy");
      const sent = platform.sent.length;
      platform.text("wamid.edit-1", "first quick message");
      platform.text("wamid.edit-2", "second quick message");
      await until(
        () => received(agents, "wamid.edit-1") && received(agents, "wamid.edit-2"),
        "the first two messages in the mailbox",
      );
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      for (const context of mailbox.unresolvedMessagingDeliveries(link.linkId))
        mailbox.beginQueueEdit(link.agentId, context.delivery.id, `edit-${context.delivery.id}`);
      platform.text("wamid.edit-3", "third quick message");
      await until(
        () => platform.sent.slice(sent).some((entry) => entry.text?.body === busy),
        "the busy text to the owner",
      );
      const texts = platform.sent.slice(sent).map((entry) => entry.text?.body ?? "");
      assert.equal(received(agents, "wamid.edit-3"), false, "The third message reached the agent.");
      assert.deepEqual(texts, [busy], "OpenBot posted a different status message.");
      assert.ok(
        !platform.statuses.some((status) => status.message_id === "wamid.edit-3"),
        "The refused message got a read mark.",
      );
      clearQueue(agents, mailbox);
      return { texts };
    });
  });

  await step("restart: the poll goes on from the saved offset, without a second delivery", async () => {
    await boot(async ({ agents, messaging }) => {
      const pollsBefore = platform.polls.length;
      await until(() => connected(messaging), "connected after the restart");
      const first = platform.polls[pollsBefore];
      assert.ok(first, "No poll after the restart.");
      assert.notEqual(first.offset, null, "The first poll after a restart has no offset.");
      platform.text("wamid.after-restart", "Are you there?");
      await until(() => received(agents, "wamid.after-restart"), "the message after the restart");
      assert.equal(agents.messaging.store.linkByKey(connectionId(agents), OWNER, "dm")?.agentId, muse);
      return { offset: first.offset };
    });
  });

  await step("key revoked: the connection shows that WhatsApp does not accept the key", async () => {
    await boot(async ({ messaging }) => {
      await until(() => connected(messaging), "connected");
      platform.token = ROTATED;
      await until(
        () => messaging.whatsappAgentOverview().connections.find((entry) => entry.state === "invalid_token"),
        "the invalid key state",
        40_000,
      );
      return { state: "invalid_token" };
    });
  });

  await step("new key: a new key for the revoked row keeps the row and its conversation", async () => {
    await boot(async ({ agents, messaging, mailbox }) => {
      clearQueue(agents, mailbox);
      const before = connectionId(agents);
      const result = await runCauseEffect(
        messaging.connectWhatsAppAgent({ token: ROTATED, agentId: muse, replaceWorkspaceId: WORKSPACE }),
      );
      assert.equal(result.workspaceId, WORKSPACE, "The new key made a new row.");
      await until(() => connected(messaging), "connected with the new key");
      const rows = messaging.whatsappAgentOverview().connections;
      assert.equal(rows.length, 1, "The revoked row is still listed next to the new one.");
      assert.equal(connectionId(agents), before);
      assert.equal(credentials.get(before)?.[WHATSAPP_AGENT_CREDENTIAL], ROTATED);
      platform.text("wamid.after-new-key", "Still here?");
      await until(() => received(agents, "wamid.after-new-key"), "the message after the new key");
      assert.equal(agents.messaging.store.linkByKey(before, OWNER, "dm")?.agentId, muse);
      await runCauseEffect(messaging.connectWhatsAppAgent({ token: ROTATED, agentId: muse, replaceWorkspaceId: null }));
      assert.equal(messaging.whatsappAgentOverview().connections.length, 1, "The same key made a second row.");
      return { rows: rows.length };
    });
  });

  await step("other agent: the same key with another agent sends the next message to it (#30283)", async () => {
    await boot(async ({ agents, messaging, mailbox }) => {
      clearQueue(agents, mailbox);
      const id = connectionId(agents);
      const before = agents.messaging.store.linkByKey(id, OWNER, "dm");
      assert.equal(before?.agentId, muse, "The chat was not with the first agent.");
      const nova = await runCauseEffect(
        agents.createAgentProfile({ name: "Nova", description: "Answers next.", avatarSeed: "nova", avatarHue: null }),
      );
      await runCauseEffect(
        messaging.connectWhatsAppAgent({ token: ROTATED, agentId: nova.id, replaceWorkspaceId: null }),
      );
      await until(() => connected(messaging), "connected with the other agent");
      assert.equal(connectionId(agents), id, "The same key made a new row.");
      platform.text("wamid.after-other-agent", "Who answers now?");
      await until(() => received(agents, "wamid.after-other-agent"), "the message after the agent change");
      const after = agents.messaging.store.linkByKey(id, OWNER, "dm");
      assert.equal(after?.agentId, nova.id, "The message still went to the earlier agent.");
      assert.notEqual(after?.threadId, before?.threadId, "The other agent got the earlier agent's conversation.");
      const kept = before ? agents.messaging.store.link(before.linkId) : null;
      assert.equal(kept?.agentId, muse, "The earlier agent lost its conversation.");
      assert.equal(kept?.threadId, before?.threadId);
      clearQueue(agents, mailbox);
      await runCauseEffect(
        messaging.connectWhatsAppAgent({ token: ROTATED, agentId: nova.id, replaceWorkspaceId: null }),
      );
      await until(() => connected(messaging), "connected again with the same agent");
      platform.text("wamid.same-agent-again", "Still you?");
      await until(() => received(agents, "wamid.same-agent-again"), "the message after the same agent again");
      assert.equal(
        agents.messaging.store.linkByKey(id, OWNER, "dm")?.linkId,
        after?.linkId,
        "Connecting again with the same agent started a new conversation.",
      );
      clearQueue(agents, mailbox);
      return { earlier: before?.threadId, next: after?.threadId };
    });
  });

  await step("limit: up to 5 WhatsApp agents connect, a sixth key is refused", async () => {
    await boot(async ({ messaging }) => {
      const extras = [1, 2, 3, 4, 5].map((index) => `EAAG-extra-token-${index}-0123456789abcdef`);
      for (const token of extras) platform.extraTokens.add(token);
      for (const token of extras.slice(0, 4))
        await runCauseEffect(messaging.connectWhatsAppAgent({ token, agentId: muse, replaceWorkspaceId: null }));
      assert.equal(messaging.whatsappAgentOverview().connections.length, 5);
      const refused = await failureText(
        messaging.connectWhatsAppAgent({ token: extras[4] ?? "", agentId: muse, replaceWorkspaceId: null }),
      );
      assert.equal(refused, sourceText("error.messaging.whatsappAgentLimit"));
      await runCauseEffect(
        messaging.connectWhatsAppAgent({ token: ROTATED, agentId: muse, replaceWorkspaceId: WORKSPACE }),
      );
      assert.equal(messaging.whatsappAgentOverview().connections.length, 5, "A new key for a row counted as a sixth.");
      for (const token of extras.slice(0, 4))
        await runCauseEffect(messaging.disconnectWhatsAppAgent(whatsAppAgentWorkspaceId(token)));
      assert.equal(messaging.whatsappAgentOverview().connections.length, 1);
      return { refused };
    });
    platform.token = TOKEN;
  });

  await step("connect again and disconnect: the poll stops, the key is deleted, the agent stays", async () => {
    await boot(async ({ agents, messaging }) => {
      await runCauseEffect(messaging.connectWhatsAppAgent({ token: TOKEN, agentId: muse, replaceWorkspaceId: null }));
      await until(() => connected(messaging), "connected again");
      const id = connectionId(agents);
      await runCauseEffect(messaging.disconnectWhatsAppAgent(WORKSPACE));
      assert.equal(credentials.get(id), null, "The key was not deleted.");
      assert.equal(messaging.whatsappAgentOverview().connections.length, 0);
      assert.ok(
        agents.listAgents().some((agent) => agent.id === muse),
        "Disconnect deleted the agent.",
      );
      const polls = platform.polls.length;
      await new Promise((resume) => setTimeout(resume, 1_000));
      assert.equal(platform.polls.length, polls, "OpenBot still polls after the disconnect.");
      return { polls };
    });
  });

  report.passed = true;
} finally {
  platform.server.stop(true);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.steps) process.stdout.write(`${entry.passed ? "ok" : "not ok"} ${entry.name}\n`);
  process.stdout.write(`report: ${REPORT}\n`);
}
