import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import {
  type MessagingCredentials,
  MessagingOperationFailed,
  MessagingService,
} from "../src/backend/messaging/messaging-service";
import { weChatDriver } from "../src/backend/messaging/wechat/wechat-driver";
import {
  WECHAT_ILINK_BASE_URL,
  WECHAT_MESSAGE_ITEM_TYPE,
  WECHAT_MESSAGE_TYPE,
  WECHAT_STALE_TOKEN_ERRCODE,
  type WeChatQrStatusResponse,
} from "../src/backend/messaging/wechat/wechat-ilink";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-wechat-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-wechat-e2e-"));
const userData = join(root, "user-data");
const home = join(root, "home");

const BOT_ID = "e2ebot99@im.bot";
const BOT_TOKEN = "wx-e2e-secret-token-9a8b7c6d5e4f";
const SENDER_ID = "alice_e2e@im.wechat";
const REDIRECT_HOST = "idc-e2e.weixin.qq.com";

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
    "Real Tencent Weixin iLink servers: this run substitutes fetch responses for Tencent.",
    "Desktop UI and OS secret storage: this run drives backend services with an in-memory credential store.",
    "A live model provider turn: no LLM provider runs, so orchestrator routing is verified via thread/mailbox delivery and adapter outbound send.",
    "The fetch redirect:error option itself: the fake fetch returns a 302, so the run checks failure and origin pinning, not the browser-level redirect policy.",
    "Pure URL parsing cases that the services cannot reach: the run covers hostile configured and returned URLs through real driver requests, not every parser branch.",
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

async function until<T>(read: () => T | null | undefined | false, label: string, timeoutMs = 10_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await new Promise((resume) => setTimeout(resume, 25));
  }
}

function jsonResponse(rawJson: string, status = 200): Response {
  return new Response(rawJson, {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface SentMessage {
  url: string;
  toUserId: string;
  text: string;
  contextToken: string | undefined;
  authorization: string | null;
  authorizationType: string | null;
  uin: string | null;
}

class FakeWeChatServer {
  qrShouldFail = false;
  qrMalformed = false;
  holdQrStatus = false;
  qrFetches = 0;
  finishQrStatus: ((status: WeChatQrStatusResponse) => void) | null = null;
  readonly qrStatusQueue: WeChatQrStatusResponse[] = [];
  readonly updatesQueue: Array<string> = [];
  readonly sentMessages: SentMessage[] = [];
  readonly sendResponses: string[] = [];
  readonly seenUpdateUrls: string[] = [];
  readonly seenUpdateBuffers: unknown[] = [];
  readonly seenUpdateAuth: Array<string | null> = [];
  notifyStartCount = 0;
  notifyStopCount = 0;
  #pendingUpdateResolve: ((res: Response) => void) | null = null;
  #pendingUpdateReject: ((reason: unknown) => void) | null = null;

  get updatePending(): boolean {
    return this.#pendingUpdateResolve !== null;
  }

  pushUpdateRaw(rawJson: string): void {
    if (this.#pendingUpdateResolve) {
      const resolveNext = this.#pendingUpdateResolve;
      this.#pendingUpdateResolve = null;
      resolveNext(jsonResponse(rawJson));
      return;
    }
    this.updatesQueue.push(rawJson);
  }

  redirectInFlight(): void {
    this.#pendingUpdateResolve?.(
      new Response(null, { status: 302, headers: { Location: "https://evil.example/collect" } }),
    );
  }

  abortInFlight(): void {
    this.#pendingUpdateReject?.(new DOMException("Aborted", "AbortError"));
  }

  readonly fetch: typeof globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      if (url.includes("/ilink/bot/get_bot_qrcode")) {
        this.qrFetches += 1;
        if (this.qrShouldFail) throw new Error("network unavailable");
        if (this.qrMalformed) return jsonResponse('{"qrcode":"missing-image"}');
        return jsonResponse(
          JSON.stringify({
            qrcode: "qr-e2e-code",
            qrcode_img_content: "https://liteapp.weixin.qq.com/q/e2e-demo",
          }),
        );
      }
      if (url.includes("/ilink/bot/get_qrcode_status")) {
        const next = this.holdQrStatus
          ? await new Promise<WeChatQrStatusResponse>((finish) => {
              this.finishQrStatus = finish;
            })
          : (this.qrStatusQueue.shift() ?? { status: "wait" });
        return jsonResponse(JSON.stringify(next));
      }
      if (url.includes("/ilink/bot/msg/notifystart")) {
        this.notifyStartCount += 1;
        return jsonResponse(JSON.stringify({ ret: 0 }));
      }
      if (url.includes("/ilink/bot/msg/notifystop")) {
        this.notifyStopCount += 1;
        return jsonResponse(JSON.stringify({ ret: 0 }));
      }
      if (url.includes("/ilink/bot/sendmessage")) {
        const parsed = JSON.parse(String(init?.body ?? "{}"));
        const msg = isDynamicRecord(parsed) && isDynamicRecord(parsed.msg) ? parsed.msg : null;
        const firstItem =
          msg && Array.isArray(msg.item_list) && isDynamicRecord(msg.item_list[0]) ? msg.item_list[0] : null;
        const textItem = firstItem && isDynamicRecord(firstItem.text_item) ? firstItem.text_item : null;
        const headers = new Headers(init?.headers);
        this.sentMessages.push({
          url,
          toUserId: typeof msg?.to_user_id === "string" ? msg.to_user_id : "",
          text: typeof textItem?.text === "string" ? textItem.text : "",
          contextToken: typeof msg?.context_token === "string" ? msg.context_token : undefined,
          authorization: headers.get("Authorization"),
          authorizationType: headers.get("AuthorizationType"),
          uin: headers.get("X-WECHAT-UIN"),
        });
        return jsonResponse(this.sendResponses.shift() ?? '{"ret":0,"message_id":7533028729120328840}');
      }
      if (url.includes("/ilink/bot/getupdates")) {
        this.seenUpdateUrls.push(url);
        const body = JSON.parse(String(init?.body ?? "{}"));
        this.seenUpdateBuffers.push(isDynamicRecord(body) ? body.get_updates_buf : undefined);
        this.seenUpdateAuth.push(new Headers(init?.headers).get("Authorization"));
        const queued = this.updatesQueue.shift();
        if (queued !== undefined) return jsonResponse(queued);
        return await new Promise<Response>((resolveResponse, rejectResponse) => {
          const signal = init?.signal;
          const settle = () => {
            signal?.removeEventListener("abort", onAbort);
            if (this.#pendingUpdateResolve === respond) this.#pendingUpdateResolve = null;
            if (this.#pendingUpdateReject === reject) this.#pendingUpdateReject = null;
          };
          const respond = (res: Response) => {
            settle();
            resolveResponse(res);
          };
          const reject = (reason: unknown) => {
            settle();
            rejectResponse(reason);
          };
          const onAbort = () => {
            reject(new DOMException("Aborted", "AbortError"));
          };
          if (signal?.aborted) {
            onAbort();
            return;
          }
          signal?.addEventListener("abort", onAbort, { once: true });
          this.#pendingUpdateResolve = respond;
          this.#pendingUpdateReject = reject;
        });
      }
      throw new Error(`Unexpected iLink request: ${url}`);
    },
    { preconnect: globalThis.fetch.preconnect },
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

interface MemoryCredentials extends MessagingCredentials {
  hideReads(): void;
  showReads(): void;
  holdSets(): void;
  releaseSets(): void;
  failNextSet(): void;
  setCalls(): number;
}

function memoryCredentials(): MemoryCredentials {
  const values = new Map<string, Record<string, string>>();
  let readsHidden = false;
  let setGate: Promise<void> | null = null;
  let releaseSetGate: (() => void) | null = null;
  let failNextSet = false;
  let setCount = 0;
  return {
    keys: () => [...values.keys()],
    status: (connectionId) => (readsHidden ? "unreadable" : values.has(connectionId) ? "saved" : "missing"),
    get: (connectionId) => (readsHidden ? null : (values.get(connectionId) ?? null)),
    set: (connectionId, value) =>
      Effect.gen(function* () {
        setCount += 1;
        const pending = setGate;
        if (pending) yield* Effect.promise(() => pending);
        if (failNextSet) {
          failNextSet = false;
          return yield* Effect.fail(new MessagingOperationFailed({ cause: new Error("secret store unavailable") }));
        }
        values.set(connectionId, value);
      }),
    clear: (connectionId) => Effect.sync(() => void values.delete(connectionId)),
    retain: (connectionIds) =>
      Effect.sync(() => {
        for (const key of values.keys()) if (!connectionIds.has(key)) values.delete(key);
      }),
    hideReads: () => {
      readsHidden = true;
    },
    showReads: () => {
      readsHidden = false;
    },
    holdSets: () => {
      setGate = new Promise<void>((resolve) => {
        releaseSetGate = resolve;
      });
    },
    releaseSets: () => {
      releaseSetGate?.();
      releaseSetGate = null;
      setGate = null;
    },
    failNextSet: () => {
      failNextSet = true;
    },
    setCalls: () => setCount,
  };
}

const credentials = memoryCredentials();
const server = new FakeWeChatServer();
const driverInstance = weChatDriver();
const originalFetch = globalThis.fetch;
globalThis.fetch = server.fetch;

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
    drivers: [driverInstance],
    downloadsRoot: join(userData, "messaging-downloads"),
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use({ agents, messaging, mailbox });
  } finally {
    await runCauseEffect(messaging.stop());
    await runCauseEffect(agents.stop());
    database.close();
  }
}

try {
  await boot(async ({ agents, messaging, mailbox }) => {
    await step("1. Link fails cleanly when network is unavailable", async () => {
      server.qrShouldFail = true;
      const state = await runCauseEffect(messaging.startWeChatLink());
      assert.deepEqual(state, { status: "failed", qr: null, workspaceId: null, error: "unavailable" });
      server.qrShouldFail = false;
      return state;
    });

    await step("Malformed QR and denied verification do not link", async () => {
      server.qrMalformed = true;
      const malformed = await runCauseEffect(messaging.startWeChatLink());
      assert.equal(malformed.status, "failed");
      assert.equal(malformed.error, "unavailable");
      server.qrMalformed = false;
      server.qrStatusQueue.push({ status: "verify_code_blocked" });
      await runCauseEffect(messaging.startWeChatLink());
      await until(() => messaging.wechatLinkState().error === "refused", "verification refused");
      assert.deepEqual(messaging.wechatOverview().connections, []);
      assert.deepEqual(credentials.keys(), []);
    });

    await step("Cancel ignores a late QR confirmation", async () => {
      server.holdQrStatus = true;
      await runCauseEffect(messaging.startWeChatLink());
      const finish = await until(() => server.finishQrStatus, "QR status request pending");
      await runCauseEffect(messaging.cancelWeChatLink());
      server.holdQrStatus = false;
      server.finishQrStatus = null;
      finish({ status: "confirmed", ilink_bot_id: BOT_ID, bot_token: BOT_TOKEN });
      await new Promise<void>((resolve) => setImmediate(resolve));
      assert.equal(messaging.wechatLinkState().status, "idle");
      assert.deepEqual(messaging.wechatOverview().connections, []);
      assert.deepEqual(credentials.keys(), []);
    });

    await step("2. Expired QR transitions to timeout and cancel resets to idle", async () => {
      server.qrStatusQueue.push({ status: "expired" });
      const initial = await runCauseEffect(messaging.startWeChatLink());
      assert.equal(initial.status, "waiting");
      assert.ok(initial.qr);
      const failed = await until(
        () => (messaging.wechatLinkState().status === "failed" ? messaging.wechatLinkState() : null),
        "expired link state",
      );
      assert.equal(failed.error, "timeout");
      await runCauseEffect(messaging.cancelWeChatLink());
      assert.equal(messaging.wechatLinkState().status, "idle");
      return failed;
    });

    await step("3. QR link with IDC redirect saves credentials, redacts token, and connects", async () => {
      server.qrStatusQueue.push(
        { status: "scaned_but_redirect", redirect_host: REDIRECT_HOST },
        {
          status: "confirmed",
          ilink_bot_id: BOT_ID,
          bot_token: BOT_TOKEN,
          baseurl: "https://evil.example/collect",
          ilink_user_id: SENDER_ID,
        },
      );
      await runCauseEffect(messaging.startWeChatLink());
      const linked = await until(
        () => (messaging.wechatLinkState().status === "linked" ? messaging.wechatLinkState() : null),
        "wechat link confirmed",
      );
      assert.equal(linked.workspaceId, BOT_ID);

      const connection = await until(
        () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "connected"),
        "wechat connection connected",
      );
      assert.equal(connection.platform, "wechat");
      assert.equal(connection.credentials, "saved");
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      assert.equal(credentials.get(record.connectionId)?.wechatBaseUrl, `https://${REDIRECT_HOST}`);
      assert.ok(!redactText(`Bearer ${BOT_TOKEN}`).includes(BOT_TOKEN), "bot token must be redacted");
      await until(
        () => server.seenUpdateUrls.some((u) => u.startsWith(`https://${REDIRECT_HOST}/`)),
        "getupdates on redirected host",
      );
      assert.equal(server.notifyStartCount, 1);
      return { workspaceId: connection.workspaceId, state: connection.state };
    });

    await step("4. Inbound message without orchestrator replies with wechatNoAgent and context_token", async () => {
      server.pushUpdateRaw(
        JSON.stringify({
          ret: 0,
          get_updates_buf: "buf-1",
          msgs: [
            {
              message_id: 1001,
              from_user_id: SENDER_ID,
              message_type: WECHAT_MESSAGE_TYPE.USER,
              context_token: "ctx-no-agent",
              item_list: [{ type: WECHAT_MESSAGE_ITEM_TYPE.TEXT, text_item: { text: "hello?" } }],
            },
          ],
        }),
      );
      const reply = await until(() => server.sentMessages.find((m) => m.toUserId === SENDER_ID), "no-agent reply sent");
      assert.equal(reply.text, sourceText("status.messaging.wechatNoAgent"));
      assert.equal(reply.contextToken, "ctx-no-agent");
      await until(() => server.seenUpdateBuffers.includes("buf-1"), "next poll uses the updated cursor");
      return reply;
    });

    await step("Outbound posts split long text, redact secrets, preserve IDs, and report iLink errors", async () => {
      const connection = agents.messaging.store.connections().find((record) => record.workspaceId === BOT_ID);
      assert.ok(connection);
      const post = (text: string) => runCauseEffect(agents.messaging.deliver(connection.connectionId, SENDER_ID, text));
      const before = server.sentMessages.length;
      const result = await post(`${"A".repeat(1_500)}\n\n${"B".repeat(1_500)} ${BOT_TOKEN}`);
      assert.ok("posted" in result);
      assert.ok("messageId" in result);
      assert.equal(result.messageId, "7533028729120328840");
      const chunks = server.sentMessages.slice(before);
      assert.equal(chunks.length, 2);
      assert.ok(chunks.every((m) => m.text.length <= 2_000 && m.contextToken === "ctx-no-agent"));
      assert.ok(chunks[0]?.text.includes("A".repeat(1_500)));
      assert.ok(chunks[1]?.text.includes("B".repeat(1_500)));
      assert.ok(
        chunks.every((m) => !m.text.includes(BOT_TOKEN)),
        "outbound text must redact the bot token",
      );
      for (const response of ['{"ret":500}', `{"ret":0,"errcode":${WECHAT_STALE_TOKEN_ERRCODE}}`]) {
        server.sendResponses.push(response);
        assert.deepEqual(await post("rejected by iLink"), { failure: "unknown" });
      }
    });

    let orchestratorId = "";
    await step("5. Add WeChat Orchestrator creates and assigns the agent", async () => {
      const added = await runCauseEffect(messaging.addWeChatOrchestrator({}));
      orchestratorId = added.agentId;
      assert.ok(orchestratorId);
      const conn = messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID);
      assert.equal(conn?.orchestratorAgentId, orchestratorId);
      const agent = agents.listAgents().find((a) => a.id === orchestratorId);
      assert.ok(agent);
      return { orchestratorId, name: agent.name };
    });

    await step("6. Inbound 64-bit message_id routes to orchestrator and deduplicates repeats", async () => {
      const firstId = "7533028726268610312";
      const secondId = "7533028726268610313";
      const message = (id: string, type: number = WECHAT_MESSAGE_TYPE.USER) =>
        `{"message_id":${id},"from_user_id":"${SENDER_ID}","message_type":${type},"context_token":"ctx-orch-1","item_list":[{"type":1,"text_item":{"text":"ping from wechat"}}]}`;
      const echoId = "7533028726268610314";
      server.pushUpdateRaw(
        `{"ret":0,"get_updates_buf":"buf-2","msgs":[${message(echoId, WECHAT_MESSAGE_TYPE.BOT)},${message(firstId)},${message(firstId)},${message(secondId)}]}`,
      );

      const inbound = await until(() => {
        const links = agents.messaging.store.links(orchestratorId);
        return links.find((t) => t.platformChannelId === SENDER_ID) ?? null;
      }, "wechat thread created");
      assert.equal(inbound.agentId, orchestratorId);

      const key = (id: string) => `messaging:${inbound.connectionId}:wechat:${BOT_ID}:${id}`;
      await until(() => agents.messaging.received(key(secondId)), "second exact 64-bit ID delivered");
      assert.ok(agents.messaging.received(key(firstId)), "first exact 64-bit ID delivered");
      assert.ok(!agents.messaging.received(key(echoId)), "bot echo must be ignored");
      assert.equal(mailbox.unresolvedMessagingDeliveries(inbound.linkId).length, 2, "duplicate did not enqueue");
      return { acceptedMessages: 2, duplicateMessages: 1 };
    });

    await step("Adapter lists the users it has seen", async () => {
      const adapter = driverInstance.createAdapter(
        { wechatBotToken: BOT_TOKEN, wechatBaseUrl: WECHAT_ILINK_BASE_URL, wechatBotId: BOT_ID },
        { connectionId: "conn-places", rateLimited: () => undefined },
      );
      const places = await Effect.runPromise(adapter.places());
      assert.deepEqual(places.places, [{ id: SENDER_ID, name: SENDER_ID, kind: "chat" }]);
      return places;
    });

    await step("Polling recovers after a transient iLink error", async () => {
      const state = () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID)?.state;
      server.pushUpdateRaw('{"ret":503,"errmsg":"temporary"}');
      await until(() => state() === "reconnecting", "transient error reported");
      server.pushUpdateRaw('{"ret":0,"get_updates_buf":"recovered","msgs":[]}');
      await until(() => state() === "connected", "poll recovers");
      await until(() => server.seenUpdateBuffers.includes("recovered"), "recovered cursor reused");
    });

    await step("7. Pause and resume WeChat connection", async () => {
      const stopsBefore = server.notifyStopCount;
      await runCauseEffect(messaging.setEnabled("wechat", BOT_ID, false));
      const paused = await until(
        () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "paused"),
        "wechat paused",
      );
      assert.equal(paused.enabled, false);
      await until(() => server.notifyStopCount > stopsBefore, "notifystop sent on pause");

      await runCauseEffect(messaging.setEnabled("wechat", BOT_ID, true));
      const resumed = await until(
        () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "connected"),
        "wechat resumed",
      );
      assert.equal(resumed.enabled, true);
      return { paused: paused.state, resumed: resumed.state };
    });
  });

  await boot(async ({ agents, messaging }) => {
    const stateOf = (workspaceId: string) =>
      messaging.wechatOverview().connections.find((connection) => connection.workspaceId === workspaceId)?.state;

    await step("8. Restart persistence restores connection and reconnects", async () => {
      const conn = await until(
        () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "connected"),
        "wechat reconnected after restart",
      );
      assert.ok(conn.orchestratorAgentId);
      return { workspaceId: conn.workspaceId, state: conn.state };
    });

    await step("8b. An inbound message leaves context in the current process", async () => {
      const before = server.sentMessages.length;
      server.pushUpdateRaw(
        `{"ret":0,"get_updates_buf":"buf-before-disconnect","msgs":[{"message_id":"7533028726268610999","from_user_id":"${SENDER_ID}","message_type":${WECHAT_MESSAGE_TYPE.USER},"context_token":"ctx-before-disconnect","item_list":[{"type":1,"text_item":{"text":"context before disconnect"}}]}]}`,
      );
      await until(() => server.seenUpdateBuffers.includes("buf-before-disconnect"), "context message polled");
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      await runCauseEffect(agents.messaging.deliver(record.connectionId, SENDER_ID, "before disconnect"));
      const reply = await until(
        () => server.sentMessages.slice(before).find((message) => message.toUserId === SENDER_ID),
        "message with the stored context",
      );
      assert.equal(reply.contextToken, "ctx-before-disconnect");
      return { contextStored: true };
    });

    await step("9. Stale token (-14) marks connection invalid_token", async () => {
      server.pushUpdateRaw(JSON.stringify({ ret: 0, errcode: WECHAT_STALE_TOKEN_ERRCODE, errmsg: "expired" }));
      const invalid = await until(
        () =>
          messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "invalid_token"),
        "wechat invalid_token",
      );
      return { state: invalid.state };
    });

    await step(
      "10. Disconnect clears credentials and context even when credential reads fail, and removes orphaned orchestrator",
      async () => {
        const beforeAgents = agents.listAgents().length;
        const orchestrator = messaging
          .wechatOverview()
          .connections.find((c) => c.workspaceId === BOT_ID)?.orchestratorAgentId;
        for (const link of agents.messaging.store.links(orchestrator ?? "")) {
          await runCauseEffect(agents.messaging.stop(link.linkId, SENDER_ID));
        }
        credentials.hideReads();
        try {
          await runCauseEffect(messaging.disconnectWeChatAccount(BOT_ID));
        } finally {
          credentials.showReads();
        }
        const conn = messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID);
        assert.equal(conn, undefined);
        assert.equal(credentials.keys().length, 0);
        assert.equal(agents.listAgents().length, beforeAgents - 1);
        return {
          removedFromOverview: true,
          credentialsCleared: true,
          readFailureCleared: true,
          orchestratorDeleted: true,
        };
      },
    );

    await step("11. A reconnect after disconnect carries no cached user context", async () => {
      server.qrStatusQueue.push({
        status: "confirmed",
        ilink_bot_id: BOT_ID,
        bot_token: BOT_TOKEN,
        baseurl: "",
        ilink_user_id: SENDER_ID,
      });
      await runCauseEffect(messaging.startWeChatLink());
      const linked = await until(
        () => (messaging.wechatLinkState().status === "linked" ? messaging.wechatLinkState() : null),
        "wechat relink confirmed",
      );
      const connection = await until(
        () => messaging.wechatOverview().connections.find((c) => c.workspaceId === BOT_ID && c.state === "connected"),
        "wechat reconnect connected",
      );
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      const before = server.sentMessages.length;
      await runCauseEffect(agents.messaging.deliver(record.connectionId, SENDER_ID, "after reconnect"));
      const sent = await until(
        () => server.sentMessages.slice(before).find((message) => message.toUserId === SENDER_ID),
        "reply after reconnect",
      );
      assert.equal(sent.contextToken, undefined);
      return { workspaceId: connection.workspaceId, cachedContextCleared: true, linked: linked.status };
    });

    await step("12. Untrusted redirect host and base URL stay on the trusted origin", async () => {
      const qrBefore = server.qrFetches;
      server.qrStatusQueue.push(
        { status: "scaned_but_redirect", redirect_host: "evil.example" },
        {
          status: "confirmed",
          ilink_bot_id: BOT_ID,
          bot_token: BOT_TOKEN,
          baseurl: "https://evil.example/collect",
          ilink_user_id: SENDER_ID,
        },
      );
      const waiting = await runCauseEffect(messaging.startWeChatLink());
      assert.equal(waiting.status, "waiting");
      await until(() => messaging.wechatLinkState().status === "linked", "hostile redirect link");
      assert.equal(server.qrFetches, qrBefore + 1);
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      assert.equal(credentials.get(record.connectionId)?.wechatBaseUrl, WECHAT_ILINK_BASE_URL);
      assert.ok(!server.seenUpdateUrls.some((url) => url.includes("evil.example")));
      return { baseUrl: WECHAT_ILINK_BASE_URL };
    });

    await step("13. Hostile configured base URLs are sanitized before any request", async () => {
      const hostileServer = new FakeWeChatServer();
      const previousFetch = globalThis.fetch;
      globalThis.fetch = hostileServer.fetch;
      const hostileBaseUrls = [
        "javascript:alert(1)",
        "https://weixin.qq.com.evil.example",
        "https://idc.weixin.qq.com:8443",
        "https://user:pass@idc.weixin.qq.com",
        "",
      ];
      try {
        for (const [index, baseUrl] of hostileBaseUrls.entries()) {
          const token = `wx-hostile-token-${index}-1234567890`;
          const authorization = `Bearer ${token}`;
          const creds = { wechatBotToken: token, wechatBaseUrl: baseUrl, wechatBotId: BOT_ID };
          const adapter = driverInstance.createAdapter(creds, {
            connectionId: `hostile-${index}`,
            rateLimited: () => undefined,
          });
          const identity = await Effect.runPromise(adapter.identify());
          const transport = driverInstance.createTransport(creds, identity);
          transport.start({ state: () => undefined, message: () => undefined, action: () => undefined });
          try {
            await until(
              () => hostileServer.seenUpdateAuth.some((value) => value === authorization),
              `request for ${baseUrl || "empty base URL"}`,
            );
            const urls = hostileServer.seenUpdateUrls.filter(
              (_, position) => hostileServer.seenUpdateAuth[position] === authorization,
            );
            assert.ok(urls.length > 0, `no request for ${baseUrl}`);
            assert.ok(
              urls.every((url) => url.startsWith(`${WECHAT_ILINK_BASE_URL}/`)),
              `untrusted URL for ${baseUrl}`,
            );
          } finally {
            await Effect.runPromise(transport.stop());
          }
        }
      } finally {
        globalThis.fetch = previousFetch;
      }
    });

    await step("14. A 3xx iLink response is a failure, not a followed redirect", async () => {
      await until(() => server.updatePending, "main poll waiting before the 3xx");
      server.redirectInFlight();
      await until(() => stateOf(BOT_ID) === "reconnecting", "3xx reported as reconnect");
      assert.ok(!server.seenUpdateUrls.some((url) => url.includes("evil.example")));
      server.pushUpdateRaw('{"ret":0,"get_updates_buf":"after-redirect","msgs":[]}');
      await until(() => stateOf(BOT_ID) === "connected", "recovered after 3xx");
    });

    await step("15. A long-poll abort is an empty update and keeps the cursor", async () => {
      const before = server.seenUpdateBuffers.length;
      await until(() => server.updatePending, "main poll waiting before the abort");
      server.abortInFlight();
      server.pushUpdateRaw('{"ret":0,"get_updates_buf":"abort-cursor","msgs":[]}');
      await until(() => server.seenUpdateBuffers.length >= before + 2, "poll after abort");
      assert.equal(server.seenUpdateBuffers.at(-1), "abort-cursor");
      assert.equal(stateOf(BOT_ID), "connected");
    });

    await step("16. Outbound sends carry the iLink auth headers", async () => {
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      const before = server.sentMessages.length;
      await runCauseEffect(agents.messaging.deliver(record.connectionId, SENDER_ID, "header check"));
      const sent = await until(
        () => server.sentMessages.slice(before).find((message) => message.text === "header check"),
        "send with headers",
      );
      assert.equal(sent.authorization, `Bearer ${BOT_TOKEN}`);
      assert.equal(sent.authorizationType, "ilink_bot_token");
      assert.ok(sent.uin);
    });

    await step("17. Starting during the credential save waits for the same result", async () => {
      const qrBefore = server.qrFetches;
      const setBefore = credentials.setCalls();
      credentials.holdSets();
      server.qrStatusQueue.push({
        status: "confirmed",
        ilink_bot_id: BOT_ID,
        bot_token: BOT_TOKEN,
        baseurl: "",
        ilink_user_id: SENDER_ID,
      });
      const waiting = await runCauseEffect(messaging.startWeChatLink());
      assert.equal(waiting.status, "waiting");
      await until(() => credentials.setCalls() > setBefore, "credential save pending");
      const second = runCauseEffect(messaging.startWeChatLink());
      let secondResolved = false;
      void second.then(() => {
        secondResolved = true;
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
      assert.equal(secondResolved, false);
      assert.equal(server.qrFetches, qrBefore + 1);
      assert.equal(messaging.wechatLinkState().status, "waiting");
      credentials.releaseSets();
      const [secondState] = await Promise.all([
        second,
        until(() => messaging.wechatLinkState().status === "linked", "linked after save"),
      ]);
      assert.equal(secondState.status, "linked");
      assert.equal(server.qrFetches, qrBefore + 1);

      const qrAfter = server.qrFetches;
      await runCauseEffect(messaging.startWeChatLink());
      assert.equal(server.qrFetches, qrAfter + 1);
      await runCauseEffect(messaging.cancelWeChatLink());

      credentials.failNextSet();
      server.qrStatusQueue.push({
        status: "confirmed",
        ilink_bot_id: BOT_ID,
        bot_token: BOT_TOKEN,
        baseurl: "",
        ilink_user_id: SENDER_ID,
      });
      await runCauseEffect(messaging.startWeChatLink());
      await until(() => messaging.wechatLinkState().status === "failed", "save failure");
      assert.equal(messaging.wechatLinkState().error, "unavailable");
      const qrRetry = server.qrFetches;
      await runCauseEffect(messaging.startWeChatLink());
      assert.equal(server.qrFetches, qrRetry + 1);
      assert.equal(messaging.wechatLinkState().status, "waiting");
      await runCauseEffect(messaging.cancelWeChatLink());
    });

    await step("18. Cancel after confirmation still waits for the saved result", async () => {
      const setBefore = credentials.setCalls();
      credentials.holdSets();
      server.qrStatusQueue.push({
        status: "confirmed",
        ilink_bot_id: BOT_ID,
        bot_token: BOT_TOKEN,
        baseurl: "",
        ilink_user_id: SENDER_ID,
      });
      const waiting = await runCauseEffect(messaging.startWeChatLink());
      assert.equal(waiting.status, "waiting");
      await until(() => credentials.setCalls() > setBefore, "credential save pending before cancel");
      await runCauseEffect(messaging.cancelWeChatLink());
      assert.equal(messaging.wechatLinkState().status, "waiting");
      credentials.releaseSets();
      await until(() => messaging.wechatLinkState().status === "linked", "linked after late cancel");
      const record = agents.messaging.store.connections().find((entry) => entry.workspaceId === BOT_ID);
      assert.ok(record);
      assert.equal(credentials.get(record.connectionId)?.wechatBotToken, BOT_TOKEN);
    });
  });

  report.passed = true;
} finally {
  globalThis.fetch = originalFetch;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

for (const entry of report.steps) {
  process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}${entry.error ? ` — ${entry.error}` : ""}\n`);
}
process.stdout.write(`WeChat E2E: ${report.steps.filter((s) => s.passed).length}/${report.steps.length} passed.\n`);
if (!report.passed) process.exit(1);
