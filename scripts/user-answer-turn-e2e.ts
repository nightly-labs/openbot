import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentEvent, isAgentEvent } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_PROTOCOL_V1_WEBSOCKET } from "@openbot/contracts/team-protocol";
import { TEAM_CURRENT_CAPABILITIES, teamCapabilitiesForProtocol } from "@openbot/contracts/team-protocol/current";
import { optionalTeamEvent, optionalTeamEventToCurrent } from "@openbot/contracts/team-protocol/optional-events";
import { USER_ANSWER_TURN_CAPABILITY } from "@openbot/contracts/team-protocol/user-answer-turn-v1";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { teammateTurnCompleted } from "@openbot/team-client/agent-notifications";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/user-answer-turn-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const EVENT_DEADLINE_MS = 20_000;

plugin({
  name: "user-answer-turn-electron-boundary",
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

const report: { checks: string[]; passed: boolean } = { checks: [], passed: false };

async function nextMillisecond(): Promise<void> {
  const start = new Date().toISOString();
  while (new Date().toISOString() === start) await new Promise((done) => setImmediate(done));
}

async function send(
  mailbox: MailboxStore,
  input: Parameters<MailboxStore["enqueue"]>[0],
  recipientAgentId: string,
): Promise<{ messageId: string; deliveryId: string }> {
  await nextMillisecond();
  const receipt = await runCauseEffect(mailbox.enqueue(input));
  const delivery = receipt.deliveries.find((candidate) => candidate.recipientAgentId === recipientAgentId);
  assert.ok(delivery, `The message has a delivery to ${recipientAgentId}.`);
  return { messageId: receipt.messageId, deliveryId: delivery.id };
}

async function runTurn(mailbox: MailboxStore, deliveryId: string, turnId: string): Promise<void> {
  await runCauseEffect(mailbox.markStarting(deliveryId));
  await runCauseEffect(mailbox.markRunning(deliveryId, turnId));
}

async function endTurn(mailbox: MailboxStore, deliveryId: string): Promise<void> {
  await runCauseEffect(mailbox.markTerminal(deliveryId, "completed"));
}

async function request(
  mailbox: MailboxStore,
  senderAgentId: string,
  turnId: string,
  recipientAgentId: string,
): Promise<{ messageId: string; deliveryId: string }> {
  return send(
    mailbox,
    {
      sender: { kind: "agent", agentId: senderAgentId },
      recipientAgentIds: [recipientAgentId],
      text: "Please do this",
      idempotencyKey: `${senderAgentId}:${turnId}:request`,
    },
    recipientAgentId,
  );
}

async function answer(
  mailbox: MailboxStore,
  senderAgentId: string,
  requestId: string,
  recipientAgentId: string,
): Promise<{ messageId: string; deliveryId: string }> {
  return send(
    mailbox,
    {
      sender: { kind: "agent", agentId: senderAgentId },
      recipientAgentIds: [recipientAgentId],
      text: "Done",
      replyToMessageId: requestId,
      expectsReply: false,
    },
    recipientAgentId,
  );
}

async function checkCoordinatorAnswer(mailbox: MailboxStore): Promise<void> {
  const coordinator = "coordinator";
  const worker = "worker";
  const asked = await send(
    mailbox,
    { sender: { kind: "user" }, recipientAgentIds: [coordinator], text: "Find it" },
    coordinator,
  );
  await runTurn(mailbox, asked.deliveryId, "coordinator-turn-1");
  const delegated = await request(mailbox, coordinator, "coordinator-turn-1", worker);
  await endTurn(mailbox, asked.deliveryId);
  await runTurn(mailbox, delegated.deliveryId, "worker-turn-1");
  const result = await answer(mailbox, worker, delegated.messageId, coordinator);
  await endTurn(mailbox, delegated.deliveryId);
  assert.equal(
    mailbox.userRequestOfReply(coordinator, result.messageId)?.delivery.id,
    asked.deliveryId,
    "The teammate's answer leads back to the person's request.",
  );
  assert.equal(
    mailbox.userRequestOfReply(worker, delegated.messageId),
    null,
    "The worker's turn does not answer the person.",
  );
  assert.equal(mailbox.awaitsTeammate(coordinator, null, null), false, "The coordinator waits for no teammate.");
  report.checks.push("Coordinator: the turn that a teammate's answer starts answers the person's request");
}

async function checkOpenRequest(mailbox: MailboxStore): Promise<void> {
  const coordinator = "coordinator-two";
  const asked = await send(
    mailbox,
    { sender: { kind: "user" }, recipientAgentIds: [coordinator], text: "Ask two" },
    coordinator,
  );
  await runTurn(mailbox, asked.deliveryId, "coordinator-two-turn-1");
  const first = await request(mailbox, coordinator, "coordinator-two-turn-1", "worker-first");
  await send(
    mailbox,
    {
      sender: { kind: "agent", agentId: coordinator },
      recipientAgentIds: ["worker-second"],
      text: "Please do this too",
      idempotencyKey: `${coordinator}:coordinator-two-turn-1:second-request`,
    },
    "worker-second",
  );
  await endTurn(mailbox, asked.deliveryId);
  await runTurn(mailbox, first.deliveryId, "worker-first-turn-1");
  const result = await answer(mailbox, "worker-first", first.messageId, coordinator);
  await endTurn(mailbox, first.deliveryId);
  assert.ok(mailbox.userRequestOfReply(coordinator, result.messageId), "The first answer leads to the person.");
  assert.equal(
    mailbox.awaitsTeammate(coordinator, null, null),
    true,
    "The coordinator still waits for the second teammate, so its turn is not the final answer.",
  );
  report.checks.push("A coordinator that still waits for a teammate does not give its final answer yet");
}

async function checkThreeLevels(mailbox: MailboxStore): Promise<void> {
  const manager = "manager";
  const lead = "lead";
  const helper = "helper";
  const asked = await send(
    mailbox,
    { sender: { kind: "user" }, recipientAgentIds: [manager], text: "Plan it" },
    manager,
  );
  await runTurn(mailbox, asked.deliveryId, "manager-turn-1");
  const toLead = await request(mailbox, manager, "manager-turn-1", lead);
  await endTurn(mailbox, asked.deliveryId);
  await runTurn(mailbox, toLead.deliveryId, "lead-turn-1");
  const toHelper = await request(mailbox, lead, "lead-turn-1", helper);
  await endTurn(mailbox, toLead.deliveryId);
  await runTurn(mailbox, toHelper.deliveryId, "helper-turn-1");
  const helperResult = await answer(mailbox, helper, toHelper.messageId, lead);
  await endTurn(mailbox, toHelper.deliveryId);
  assert.equal(
    mailbox.userRequestOfReply(lead, helperResult.messageId),
    null,
    "The lead works for the manager, so its turn does not answer the person.",
  );
  await runTurn(mailbox, helperResult.deliveryId, "lead-turn-2");
  const leadResult = await answer(mailbox, lead, toLead.messageId, manager);
  await endTurn(mailbox, helperResult.deliveryId);
  assert.equal(
    mailbox.userRequestOfReply(manager, leadResult.messageId)?.delivery.id,
    asked.deliveryId,
    "The manager's turn answers the person's request.",
  );
  report.checks.push("Manager, lead and helper: only the manager's last turn answers the person");
}

async function checkUnaskedMessage(mailbox: MailboxStore): Promise<void> {
  const note = await send(
    mailbox,
    { sender: { kind: "agent", agentId: "reporter" }, recipientAgentIds: ["listener"], text: "For your notes" },
    "listener",
  );
  assert.equal(
    mailbox.userRequestOfReply("listener", note.messageId),
    null,
    "A message that answers no request does not answer the person.",
  );
  report.checks.push("A teammate's message that answers no request stays quiet");
}

function checkWire(): void {
  const wire = {
    type: "user-answer-turn-completed",
    agentId: "manager",
    threadId: "manager",
    turnId: "manager-turn-2",
    status: "completed",
  };
  const decoded = optionalTeamEvent(wire);
  assert.ok(decoded, "A client reads the event.");
  const current = optionalTeamEventToCurrent(decoded);
  if (!isAgentEvent(current)) throw new Error("The event does not pass the desktop event check.");
  assert.equal(teammateTurnCompleted(current), false, "The answer notifies.");
  const teammate: AgentEvent = {
    type: "turn-completed",
    agentId: wire.agentId,
    threadId: wire.threadId,
    turnId: wire.turnId,
    status: "completed",
    origin: "agent",
  };
  assert.equal(teammateTurnCompleted(teammate), true, "A plain teammate-started turn stays quiet.");
  assert.throws(() => optionalTeamEvent({ ...wire, turnId: 7 }), "A damaged event is refused.");
  report.checks.push("Wire: a joined client reads the answer as a turn that notifies");
}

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
  clearSiteData: unused,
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

interface EventSocket {
  socket: WebSocket;
  received: unknown[];
  wake: (() => void) | null;
}

async function openEvents(port: number, token: string, capabilities: readonly string[]): Promise<EventSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  const events: EventSocket = { socket, received: [], wake: null };
  socket.addEventListener("message", (message) => {
    events.received.push(JSON.parse(String(message.data)));
    events.wake?.();
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
  });
  const snapshot = turnOf(events, "runtime-snapshot", null);
  socket.send(
    JSON.stringify({
      type: "agent-event-scope",
      includeConversations: false,
      capabilities: ["agent-runtime-snapshots", ...capabilities],
    }),
  );
  await snapshot;
  return events;
}

function turnOf(events: EventSocket, type: string, turnId: string | null): Promise<DynamicRecord> {
  return new Promise((resolveEvent, reject) => {
    const find = () =>
      events.received.find(
        (value): value is DynamicRecord =>
          isDynamicRecord(value) && value.type === type && (turnId === null || value.turnId === turnId),
      );
    const deadline = setTimeout(() => {
      events.wake = null;
      reject(new Error(`No ${type} event before the deadline.`));
    }, EVENT_DEADLINE_MS);
    const check = () => {
      const found = find();
      if (!found) return;
      clearTimeout(deadline);
      events.wake = null;
      resolveEvent(found);
    };
    events.wake = check;
    check();
  });
}

async function checkHostEvents(root: string): Promise<void> {
  const { TeamApiServer } = await import("../src/main/team-api-server");
  const { TeamStore } = await import("../src/main/team-store");
  const userData = join(root, "host");
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, join(root, "home"), database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser });
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    appVersion: HOST_VERSION,
  });
  const sockets: WebSocket[] = [];
  try {
    const port = await Effect.runPromise(server.start());
    const owner = await runCauseEffect(team.login(OWNER.username, OWNER.password));
    const legacyCapabilities = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V9);
    assert.ok(!legacyCapabilities.includes(USER_ANSWER_TURN_CAPABILITY), "A protocol 9 client has the capability.");
    const capable = await openEvents(port, owner.sessionToken, TEAM_CURRENT_CAPABILITIES);
    const legacy = await openEvents(port, owner.sessionToken, legacyCapabilities);
    sockets.push(capable.socket, legacy.socket);
    const answer: AgentEvent = {
      type: "turn-completed",
      agentId: "agent-coordinator",
      threadId: "agent-coordinator",
      turnId: "turn-answer",
      status: "completed",
      origin: "agent",
      answersUser: true,
    };
    const capableAnswer = turnOf(capable, "user-answer-turn-completed", "turn-answer");
    const legacyAnswer = turnOf(legacy, "turn-completed", "turn-answer");
    agents.emit("event", answer);
    const sent = await capableAnswer;
    const decoded = optionalTeamEvent(sent);
    assert.ok(decoded, "The capable client cannot read the event.");
    const current = optionalTeamEventToCurrent(decoded);
    if (!isAgentEvent(current)) throw new Error("The capable client's event does not pass the event check.");
    assert.equal(teammateTurnCompleted(current), false, "The capable client keeps the answer quiet.");
    const plain = await legacyAnswer;
    assert.equal(plain.answersUser, undefined, "The older client got the new field.");
    assert.ok(
      !legacy.received.some((value) => isDynamicRecord(value) && value.type === "user-answer-turn-completed"),
      "The older client got the new event.",
    );
    const quiet = turnOf(capable, "turn-completed", "turn-teammate");
    agents.emit("event", {
      type: "turn-completed",
      agentId: "agent-coordinator",
      threadId: "agent-coordinator",
      turnId: "turn-teammate",
      status: "completed",
      origin: "agent",
    });
    assert.equal((await quiet).answersUser, undefined, "A plain teammate turn has the mark.");
  } finally {
    for (const socket of sockets) socket.close();
    await Effect.runPromise(server.stop()).catch(() => undefined);
    await runCauseEffect(agents.stop()).catch(() => undefined);
    database.close();
  }
  report.checks.push(
    "Team API: a client with user-answer-turn-v1 gets the answer as an event that notifies; an older client gets the plain event",
  );
}

const root = await mkdtemp(join(tmpdir(), "openbot-user-answer-turn-"));
const path = join(root, "profile");
const database = new OpenBotDatabase(path);
try {
  const mailbox = new MailboxStore(path, join(root, "shared"), database);
  await runCauseEffect(mailbox.initialize());
  await checkCoordinatorAnswer(mailbox);
  await checkOpenRequest(mailbox);
  await checkThreeLevels(mailbox);
  await checkUnaskedMessage(mailbox);
  checkWire();
  await checkHostEvents(root);
  report.passed = true;
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(
  `${report.passed ? "PASS" : "FAIL"}: ${report.checks.length} checks. Report: ${join(OUT, "report.json")}\n`,
);
if (!report.passed) process.exitCode = 1;
