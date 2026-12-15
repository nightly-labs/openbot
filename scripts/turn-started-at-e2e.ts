import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type ConversationMessage, type ConversationPage, isConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol";
import {
  legacyTeamCapabilities,
  TEAM_BOOTSTRAP_CAPABILITIES,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_TURN_STARTED_AT_CAPABILITY,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import { encodeTeamProtocolV8BaseCurrentEvent } from "@openbot/contracts/team-protocol/v8-base-adapter";
import {
  createTeamProtocolV8Event,
  decodeTeamProtocolV8CurrentEvent,
  decodeTeamProtocolV8WebRtcHttpResponse,
  encodeTeamProtocolV8WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v8-webrtc-adapter";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { promptMessage } from "../src/backend/conversation-snapshots";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/turn-started-at-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const TEAMMATE = "agent-teammate";
const WAIT_MS = 28 * 60_000;
const THINK_SECONDS = 140;

plugin({
  name: "turn-started-at-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => HOST_VERSION, isPackaged: false, on: () => undefined },
        BrowserWindow: Object.assign(class extends Inert {}, { getAllWindows: () => [] }),
        MessageChannelMain: class extends Inert {},
        Notification: Object.assign(class extends Inert {}, { isSupported: () => false }),
        clipboard: {},
        dialog: {},
        ipcMain: { handle: () => undefined, removeHandler: () => undefined, on: () => undefined },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: {},
        session: {},
        shell: { openExternal: async () => undefined },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { chatTurnSummaries } = await import("../apps/mobile/src/features/chat/model/turn-thinking");

const unused = () => Effect.die(new Error("Not used by this check."));
const agentBrowser: AgentBrowserHost = {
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
const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: () => ({ sessions: [] }),
  open: unused,
  activate: unused,
  navigate: unused,
  reload: unused,
  stop: unused,
  answerPermission: unused,
  takeUserControl: unused,
  startTeach: unused,
  stopTeach: () => [],
  releaseUserControl: () => {},
  releaseUserControlHeldBy: () => {},
  releaseUserControlRefused: () => {},
  close: unused,
  capturePreview: unused,
  setVisible: unused,
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused,
  isPrivate: () => false,
  startView: unused,
  dispatchViewInput: unused,
  copyViewSelection: unused,
  answerViewDialog: unused,
  importSignIn: unused,
  answerHttpSignIn: unused,
  changeElementNotes: unused,
  takeElementNotes: unused,
};

interface Host {
  database: OpenBotDatabase;
  agents: AgentService;
  mailbox: MailboxStore;
  server: InstanceType<typeof TeamApiServer>;
  port: number;
}

const root = await mkdtemp(join(tmpdir(), "openbot-turn-started-at-"));
const userData = join(root, "user-data");
const home = join(root, "home");
let host: Host | null = null;

async function startHost(): Promise<Host> {
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  if (!team.getIdentity()) await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    attachmentPreviews: { file: () => Effect.succeed(null), thumbhash: () => Effect.succeed(null) },
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
  });
  const port = await Effect.runPromise(server.start());
  return { database, agents, mailbox, server, port };
}

async function stopHost(): Promise<void> {
  if (!host) return;
  const stopping = host;
  host = null;
  await Effect.runPromise(stopping.server.stop()).catch(() => undefined);
  await runCauseEffect(stopping.agents.stop()).catch(() => undefined);
  stopping.database.close();
}

function current(): Host {
  assert.ok(host, "The host is not running.");
  return host;
}

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown; protocol?: number; capabilities?: readonly string[] } = {},
): Promise<{ status: number; body: unknown }> {
  const protocol = input.protocol ?? TEAM_PROTOCOL_V10;
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(protocol, input.capabilities ?? teamCapabilitiesForProtocol(protocol)),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${current().port}${path}`, {
    method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

async function login(): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: OWNER });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  assert.ok(isDynamicRecord(response.body) && typeof response.body.sessionToken === "string");
  return response.body.sessionToken;
}

const steps: Array<{ step: string; result: unknown }> = [];
async function step(name: string, run: () => unknown): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function decodedMessages(value: unknown): ConversationMessage[] {
  assert.ok(isDynamicRecord(value) && Array.isArray(value.messages));
  return value.messages.map((message, index) => {
    assert.ok(isConversationMessage(message), `message ${index} does not decode`);
    return message;
  });
}

function phoneSeconds(messages: ConversationMessage[]): number | null | undefined {
  return [...chatTurnSummaries(messages, null, {}).values()][0]?.seconds;
}

function agentOutput(turnId: string, start: string): ConversationMessage[] {
  const at = (seconds: number) => new Date(Date.parse(start) + seconds * 1000).toISOString();
  return [
    {
      id: `${turnId}:step`,
      turnId,
      author: "assistant",
      itemType: "commentary",
      text: "Reading",
      createdAt: at(30),
      status: "completed",
    },
    {
      id: `${turnId}:assistant`,
      turnId,
      author: "assistant",
      itemType: "agentMessage",
      text: "Done",
      createdAt: at(THINK_SECONDS),
      status: "completed",
    },
  ];
}

const later = (createdAt: string, ms: number) => new Date(Date.parse(createdAt) + ms).toISOString();
const hasTurnStart = (json: string) => json.includes('"turnStartedAt"');

async function teammateUpdate(mailbox: MailboxStore, agentId: string, text: string): Promise<string> {
  const receipt = await runCauseEffect(
    mailbox.enqueue({
      sender: { kind: "agent", agentId: TEAMMATE },
      recipientAgentIds: [agentId],
      text,
      expectsReply: false,
    }),
  );
  const id = receipt.deliveries[0]?.id;
  assert.ok(id);
  return id;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

try {
  host = await startHost();
  const agent = await runCauseEffect(
    current().agents.createAgentProfile({ name: "Lead", description: "Lead", avatarSeed: "lead", avatarHue: null }),
  );
  let update: ConversationMessage | undefined;
  let updateId = "";

  await step("capability: protocol 10 clients advertise it, older protocols and bootstrap do not", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(10).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    for (const protocol of [7, 8, 9])
      assert.ok(!teamCapabilitiesForProtocol(protocol).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(!new Set<string>(TEAM_BOOTSTRAP_CAPABILITIES).has(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(!legacyTeamCapabilities([...TEAM_CURRENT_CAPABILITIES]).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
  });

  await step("host: a teammate update that waited keeps its arrival time and gets the start of its turn", async () => {
    const { mailbox } = current();
    updateId = await teammateUpdate(mailbox, agent.id, "Update");
    const createdAt = mailbox.getDelivery(updateId)?.delivery.createdAt;
    assert.ok(createdAt);
    await runCauseEffect(mailbox.markStarting(updateId));
    await runCauseEffect(mailbox.markRunning(updateId, "turn-1", later(createdAt, WAIT_MS)));
    update = mailbox.conversationMessages(agent.id).find((message) => message.id === updateId);
    assert.equal(update?.turnId, "turn-1");
    assert.equal(update?.createdAt, createdAt);
    assert.equal(update?.turnStartedAt, later(createdAt, WAIT_MS));
    const context = mailbox.getDelivery(updateId);
    assert.ok(context);
    assert.equal("turnStarts" in context.delivery, false, "The public delivery does not carry the stored starts.");
    const row = { id: updateId, turnId: "turn-1", text: "Update", createdAt };
    assert.equal(promptMessage(context, row).turnStartedAt, update?.turnStartedAt);
    assert.equal(promptMessage(context, { ...row, turnId: "turn-other" }).turnStartedAt, undefined);
    return { createdAt, turnStartedAt: update?.turnStartedAt };
  });

  await step("host: a steer or a recovered turn saves no start, and a requeued delivery gets its own", async () => {
    const { mailbox } = current();
    const steered = await teammateUpdate(mailbox, agent.id, "Steered");
    await runCauseEffect(mailbox.markStarting(steered));
    await runCauseEffect(mailbox.markRunning(steered, "turn-1"));
    const steeredMessage = mailbox.conversationMessages(agent.id).find((message) => message.id === steered);
    assert.equal(steeredMessage?.turnId, "turn-1");
    assert.equal(steeredMessage?.turnStartedAt, undefined);
    const retried = await teammateUpdate(mailbox, agent.id, "Retried");
    const createdAt = mailbox.getDelivery(retried)?.delivery.createdAt ?? "";
    await runCauseEffect(mailbox.markStarting(retried));
    await runCauseEffect(mailbox.markRunning(retried, "turn-2", later(createdAt, 1_000)));
    await runCauseEffect(mailbox.markRunning(retried, "turn-2", later(createdAt, 9_000)));
    await runCauseEffect(mailbox.markTerminal(retried, "failed", "provider error"));
    await runCauseEffect(mailbox.requeueFailed(retried));
    await runCauseEffect(mailbox.markStarting(retried));
    await runCauseEffect(mailbox.markRunning(retried, "turn-3", later(createdAt, 60_000)));
    const retriedMessage = mailbox.conversationMessages(agent.id).find((message) => message.id === retried);
    assert.equal(retriedMessage?.turnId, "turn-3");
    assert.equal(retriedMessage?.turnStartedAt, later(createdAt, 60_000));
    await runCauseEffect(mailbox.markTerminal(steered, "completed"));
    await runCauseEffect(mailbox.markTerminal(retried, "completed"));
  });

  await step("host: the start survives a restart", async () => {
    await stopHost();
    host = await startHost();
    const again = current()
      .mailbox.conversationMessages(agent.id)
      .find((message) => message.id === updateId);
    assert.equal(again?.turnStartedAt, update?.turnStartedAt);
  });

  await step("Team API: the conversation route sends the start only under the capability", async () => {
    const token = await login();
    const path = TEAM_API_ROUTES.agent.conversation(agent.id);
    const read = async (input: { protocol?: number; capabilities?: readonly string[] }) => {
      const response = await call("GET", path, { token, ...input });
      assert.equal(response.status, 200, `The conversation returned ${response.status}.`);
      return response.body;
    };
    const decoded = teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse("GET", path, 200, await read({}));
    const withCapability = decodedMessages(decoded).find((message) => message.id === updateId);
    assert.equal(withCapability?.turnStartedAt, update?.turnStartedAt);
    const without = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10).filter(
      (capability) => capability !== TEAM_TURN_STARTED_AT_CAPABILITY,
    );
    assert.ok(!hasTurnStart(JSON.stringify(await read({ capabilities: without }))));
    assert.ok(!hasTurnStart(JSON.stringify(await read({ protocol: 9 }))));
  });

  assert.ok(update?.turnStartedAt);
  const shown: ConversationMessage = update;
  const start = update.turnStartedAt;
  const messages = [shown, ...agentOutput("turn-1", start)];
  const page: ConversationPage = {
    agentId: agent.id,
    threadId: "thread-1",
    activeTurnId: null,
    revision: 1,
    messages,
    references: { [shown.id]: shown },
    pageInfo: { hasOlder: false, olderCursor: null },
  };
  const pagePath = `/v1/agents/${agent.id}/conversation-page`;
  const http = teamHttpCodec(10);

  await step("phone: the row counts from the turn start; without the field it counts as before", () => {
    assert.equal(phoneSeconds(messages), THINK_SECONDS);
    const { turnStartedAt: _start, ...older } = shown;
    const before = phoneSeconds([older, ...agentOutput("turn-1", start)]);
    assert.equal(before, WAIT_MS / 1000 + THINK_SECONDS, "Without the field the time is the same as before.");
    const late = { ...shown, turnStartedAt: later(start, 60_000) };
    assert.equal(
      phoneSeconds([late, ...agentOutput("turn-1", start)]),
      THINK_SECONDS - 30,
      "A late start stops at the first step.",
    );
    return { withField: THINK_SECONDS, withoutField: before };
  });

  await step("codecs: HTTP, WebRTC and events decode the start, and only under the capability", () => {
    const encoded = http.encodeResponse("GET", pagePath, 200, page, { turnStartedAt: true });
    assert.ok(!hasTurnStart(http.encodeResponse("GET", pagePath, 200, page, {})));
    const decoded = http.decodeResponse("GET", pagePath, 200, JSON.parse(encoded));
    assert.equal(decodedMessages(decoded)[0]?.turnStartedAt, start);
    assert.ok(isDynamicRecord(decoded) && isDynamicRecord(decoded.references));
    const quoted = decoded.references[shown.id];
    assert.ok(isConversationMessage(quoted));
    assert.equal(quoted.turnStartedAt, start);
    const rtc = encodeTeamProtocolV8WebRtcHttpResponse("GET", pagePath, 200, page, { turnStartedAt: true });
    const rtcMessages = decodedMessages(decodeTeamProtocolV8WebRtcHttpResponse("GET", pagePath, 200, rtc));
    assert.equal(rtcMessages[0]?.turnStartedAt, start);
    assert.ok(!hasTurnStart(JSON.stringify(encodeTeamProtocolV8WebRtcHttpResponse("GET", pagePath, 200, page, {}))));
    const snapshot = { agentId: agent.id, threadId: "thread-1", activeTurnId: null, revision: 1, messages };
    for (const event of [
      { type: "conversation" as const, snapshot },
      { type: "conversation-page" as const, page },
    ]) {
      assert.ok(!hasTurnStart(encodeTeamProtocolV8BaseCurrentEvent(event) ?? ""));
      const wire = encodeTeamProtocolV8BaseCurrentEvent(event, { turnStartedAt: true });
      assert.ok(wire && hasTurnStart(wire));
      assert.ok(!hasTurnStart(JSON.stringify(createTeamProtocolV8Event(1, JSON.parse(wire)))));
      const read = decodeTeamProtocolV8CurrentEvent(
        createTeamProtocolV8Event(2, JSON.parse(wire), { turnStartedAt: true }),
      );
      assert.ok(read.status === "known");
      const shownMessages =
        read.event.type === "conversation"
          ? read.event.snapshot.messages
          : read.event.type === "conversation-page"
            ? read.event.page.messages
            : [];
      assert.equal(shownMessages[0]?.turnStartedAt, start);
    }
  });

  await step("a malformed start fails closed", () => {
    const wire = JSON.parse(http.encodeResponse("GET", pagePath, 200, page, { turnStartedAt: true }));
    wire.messages[0].turnStartedAt = 7;
    assert.throws(() => http.decodeResponse("GET", pagePath, 200, wire));
  });

  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify({ ok: true, steps }, null, 2)}\n`);
  process.stdout.write(`turn-started-at-e2e: ${steps.length} steps passed\n`);
} catch (error) {
  await writeFile(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error), steps }, null, 2)}\n`,
  );
  process.stderr.write(`turn-started-at-e2e failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  await stopHost();
  await rm(root, { recursive: true, force: true });
}
