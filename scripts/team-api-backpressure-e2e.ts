import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, AgentRuntimeSnapshot, BrowserTab } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_PROTOCOL_V1_WEBSOCKET } from "@openbot/contracts/team-protocol";
import { TEAM_CURRENT_CAPABILITIES } from "@openbot/contracts/team-protocol/current";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { setPerfProbeSink } from "../src/backend/perf-probe-hooks";
import type { TeamApiAgents, TeamApiBrowser, TeamApiMailbox } from "../src/main/team-api/dependencies";
import { TeamApiServer } from "../src/main/team-api-server";
import { TeamStore } from "../src/main/team-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/team-api-backpressure-e2e");
const DEADLINE_MS = 60_000;
const BURST = 300;
const TABS_PER_EVENT = 32;
const TITLE_BYTES = 1_900;

interface Report {
  burst: number;
  eventBytes: number;
  host: { heldWhilePaused: number; sentWhilePaused: number; probes: Record<string, number> };
  slowClient: {
    received: number;
    receivedBytes: number;
    lastStep: number | null;
    userControlAfterStep: number | null;
    ordered: boolean;
  };
  fastClient: { received: number; lastStep: number | null };
  wallMs: number;
}

interface Received {
  steps: number[];
  userControlAfterStep: number | null;
  runtimeSnapshots: number;
  wake: (() => void) | null;
}

function unused(name: string): () => never {
  return () => {
    throw new Error(`${name} is not used by the Team API backpressure E2E test.`);
  };
}

function runtimeSnapshot(): AgentRuntimeSnapshot {
  return {
    agents: [],
    activeTurns: [],
    work: [],
    latestMessages: [],
    attentionComplete: true,
    pendingPrompts: [],
    pendingApprovals: [],
    pendingBrowserTakeovers: [],
    failedTurns: [],
  };
}

function burstEvent(step: number): AgentEvent {
  const title = "t".repeat(TITLE_BYTES);
  const tabs: BrowserTab[] = Array.from({ length: TABS_PER_EVENT }, (_, index) => ({
    id: `tab-${index}`,
    title,
    url: `https://example.test/step/${step}/tab/${index}`,
    loading: false,
    ownerThreadId: null,
    ownerAgentId: null,
  }));
  return { type: "browser-changed", tabs, activeTabId: "tab-0" };
}

function receive(received: Received, text: string): void {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return;
  }
  if (!isDynamicRecord(value) || !isString(value.type)) return;
  if (value.type === "runtime-snapshot") received.runtimeSnapshots += 1;
  if (value.type === "browser-user-control-changed") received.userControlAfterStep = received.steps.at(-1) ?? -1;
  if (value.type === "browser-changed" && Array.isArray(value.tabs)) {
    const url =
      value.tabs
        .filter(isDynamicRecord)
        .map((tab) => tab.url)
        .find(isString) ?? "";
    const step = /\/step\/(\d+)\//.exec(url)?.[1];
    if (step !== undefined) received.steps.push(Number(step));
  }
  received.wake?.();
}

function waitFor(received: Received, ready: () => boolean, what: string): Promise<void> {
  return new Promise((resolveReady, reject) => {
    if (ready()) return resolveReady();
    const timer = setTimeout(() => {
      received.wake = null;
      reject(new Error(`A client did not get ${what} in ${DEADLINE_MS} ms.`));
    }, DEADLINE_MS);
    received.wake = () => {
      if (!ready()) return;
      clearTimeout(timer);
      received.wake = null;
      resolveReady();
    };
  });
}

function maskedTextFrame(text: string): Buffer {
  const payload = Buffer.from(text);
  const mask = randomBytes(4);
  const header =
    payload.length < 126
      ? Buffer.from([0x81, 0x80 | payload.length])
      : Buffer.from([0x81, 0x80 | 126, payload.length >> 8, payload.length & 0xff]);
  const masked = Buffer.alloc(payload.length);
  for (let index = 0; index < payload.length; index += 1) {
    masked[index] = (payload[index] ?? 0) ^ (mask[index % 4] ?? 0);
  }
  return Buffer.concat([header, mask, masked]);
}

function scopeMessage(): string {
  return JSON.stringify({
    type: "agent-event-scope",
    includeConversations: false,
    capabilities: [...TEAM_CURRENT_CAPABILITIES],
  });
}

async function openSlowClient(port: number, token: string): Promise<{ socket: Socket; received: Received }> {
  const received: Received = { steps: [], userControlAfterStep: null, runtimeSnapshots: 0, wake: null };
  const socket = connect(port, "127.0.0.1");
  await new Promise<void>((resolveConnect, reject) => {
    socket.once("connect", () => resolveConnect());
    socket.once("error", reject);
  });
  socket.write(
    [
      `GET ${TEAM_API_ROUTES.events} HTTP/1.1`,
      `Host: 127.0.0.1:${port}`,
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`,
      "Sec-WebSocket-Version: 13",
      `Sec-WebSocket-Protocol: ${TEAM_PROTOCOL_V1_WEBSOCKET}, openbot-token.${token}`,
      "",
      "",
    ].join("\r\n"),
  );
  let buffer = Buffer.alloc(0);
  let upgraded = false;
  let upgradeFailed: ((error: Error) => void) | null = null;
  const upgrade = new Promise<void>((resolveUpgrade, reject) => {
    upgradeFailed = reject;
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!upgraded) {
        const end = buffer.indexOf("\r\n\r\n");
        if (end < 0) return;
        const status = buffer.subarray(0, end).toString("latin1").split("\r\n")[0] ?? "";
        if (!status.includes(" 101 ")) {
          reject(new Error(`The slow client upgrade failed: ${status}`));
          return;
        }
        upgraded = true;
        buffer = buffer.subarray(end + 4);
        resolveUpgrade();
      }
      for (;;) {
        if (buffer.length < 2) return;
        const opcode = (buffer[0] ?? 0) & 0x0f;
        let length = (buffer[1] ?? 0) & 0x7f;
        let offset = 2;
        if (length === 126) {
          if (buffer.length < 4) return;
          length = buffer.readUInt16BE(2);
          offset = 4;
        } else if (length === 127) {
          if (buffer.length < 10) return;
          length = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }
        if (buffer.length < offset + length) return;
        const payload = buffer.subarray(offset, offset + length);
        buffer = buffer.subarray(offset + length);
        if (opcode === 0x1) receive(received, payload.toString("utf8"));
      }
    });
  });
  socket.once("close", () => upgradeFailed?.(new Error("The slow client socket closed.")));
  await upgrade;
  socket.write(maskedTextFrame(scopeMessage()));
  await waitFor(received, () => received.runtimeSnapshots >= 1, "the first runtime snapshot");
  return { socket, received };
}

async function openFastClient(port: number, token: string): Promise<{ socket: WebSocket; received: Received }> {
  const received: Received = { steps: [], userControlAfterStep: null, runtimeSnapshots: 0, wake: null };
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  socket.addEventListener("message", (message) => receive(received, String(message.data)));
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The fast client did not open.")), { once: true });
  });
  socket.send(scopeMessage());
  await waitFor(received, () => received.runtimeSnapshots >= 1, "the first runtime snapshot");
  return { socket, received };
}

const root = mkdtempSync(join(tmpdir(), "openbot-team-api-backpressure-e2e-"));
const logged: string[] = [];
const agentEventListeners = new Set<(event: AgentEvent, memberId?: string) => void>();

const fakeAgents: TeamApiAgents = {
  on: (_event, listener) => {
    agentEventListeners.add(listener);
  },
  off: (_event, listener) => {
    agentEventListeners.delete(listener);
  },
  preferredProvider: () => "codex",
  newAgentProvider: () => "codex",
  getStatus: unused("getStatus"),
  getRuntimeSnapshot: () => runtimeSnapshot(),
  getUsage: unused("getUsage"),
  getAnalytics: unused("getAnalytics"),
  getHostAnalytics: unused("getHostAnalytics"),
  getMemberMessageStats: unused("getMemberMessageStats"),
  getServerRecap: unused("getServerRecap"),
  listModels: unused("listModels"),
  listAgents: () => [],
  sidebarChatIds: unused("sidebarChatIds"),
  listConversationReads: unused("listConversationReads"),
  generateProfile: unused("generateProfile"),
  askSideQuestion: unused("askSideQuestion"),
  saveSkillSuggestion: unused("saveSkillSuggestion"),
  withdrawFeedback: unused("withdrawFeedback"),
  saveProfile: unused("saveProfile"),
  createAgent: unused("createAgent"),
  committedAgentDuplication: unused("committedAgentDuplication"),
  duplicateAgent: unused("duplicateAgent"),
  commitAgentDuplication: unused("commitAgentDuplication"),
  updateAgent: unused("updateAgent"),
  deleteAgent: unused("deleteAgent"),
  getMemorySelection: unused("getMemorySelection"),
  setMemoryInclusion: unused("setMemoryInclusion"),
  listMemories: unused("listMemories"),
  createMemory: unused("createMemory"),
  updateMemory: unused("updateMemory"),
  deleteMemory: unused("deleteMemory"),
  clearMemories: unused("clearMemories"),
  listArchivedMemories: unused("listArchivedMemories"),
  archiveMemory: unused("archiveMemory"),
  restoreMemory: unused("restoreMemory"),
  listRoutines: unused("listRoutines"),
  mainChatRoutineIds: unused("mainChatRoutineIds"),
  createRoutine: unused("createRoutine"),
  updateRoutine: unused("updateRoutine"),
  deleteRoutine: unused("deleteRoutine"),
  testRoutine: unused("testRoutine"),
  listRoutineRuns: unused("listRoutineRuns"),
  listChannelMemories: unused("listChannelMemories"),
  createChannelMemory: unused("createChannelMemory"),
  updateChannelMemory: unused("updateChannelMemory"),
  deleteChannelMemory: unused("deleteChannelMemory"),
  clearChannelMemories: unused("clearChannelMemories"),
  listChannelRoutines: unused("listChannelRoutines"),
  createChannelRoutine: unused("createChannelRoutine"),
  updateChannelRoutine: unused("updateChannelRoutine"),
  deleteChannelRoutine: unused("deleteChannelRoutine"),
  testChannelRoutine: unused("testChannelRoutine"),
  listChannelRoutineRuns: unused("listChannelRoutineRuns"),
  setAvatar: unused("setAvatar"),
  resolveAvatar: unused("resolveAvatar"),
  readConversation: unused("readConversation"),
  readConversationFor: unused("readConversationFor"),
  readConversationMetadataFor: unused("readConversationMetadataFor"),
  readConversationPageFor: unused("readConversationPageFor"),
  searchConversationMessages: unused("searchConversationMessages"),
  searchConversationFiles: unused("searchConversationFiles"),
  markConversationRead: unused("markConversationRead"),
  markConversationUnread: unused("markConversationUnread"),
  prepareImportedAttachments: unused("prepareImportedAttachments"),
  discardDraftAttachment: unused("discardDraftAttachment"),
  resolveSharedFile: unused("resolveSharedFile"),
  resolveWorkspaceFile: unused("resolveWorkspaceFile"),
  resolveLocalWorkspaceFile: unused("resolveLocalWorkspaceFile"),
  listWorkspaceDirectory: unused("listWorkspaceDirectory"),
  sendMessage: unused("sendMessage"),
  listQueue: unused("listQueue"),
  queuedDeliveryPositions: unused("queuedDeliveryPositions"),
  listActiveQueues: unused("listActiveQueues"),
  acknowledgeFailedTurn: unused("acknowledgeFailedTurn"),
  setMessageReaction: unused("setMessageReaction"),
  deleteConversationMessage: unused("deleteConversationMessage"),
  listPinnedMessages: unused("listPinnedMessages"),
  setMessagePinned: unused("setMessagePinned"),
  cancelQueuedMessage: unused("cancelQueuedMessage"),
  listWaits: unused("listWaits"),
  cancelWait: unused("cancelWait"),
  steerQueuedMessage: unused("steerQueuedMessage"),
  updateQueuedMessage: unused("updateQueuedMessage"),
  editQueuedMessage: unused("editQueuedMessage"),
  reorderQueue: unused("reorderQueue"),
  interrupt: unused("interrupt"),
  retryTurn: unused("retryTurn"),
  clearAgentContext: unused("clearAgentContext"),
  deleteAgentHistory: unused("deleteAgentHistory"),
  clearChannelContext: unused("clearChannelContext"),
  compactChannelContext: unused("compactChannelContext"),
  channelCompactAvailable: unused("channelCompactAvailable"),
  deleteChannelHistory: unused("deleteChannelHistory"),
  compactAgentContext: unused("compactAgentContext"),
  compactTaskContext: unused("compactTaskContext"),
  agentIdForRequest: unused("agentIdForRequest"),
  pendingApproval: unused("pendingApproval"),
  pendingMediaApproval: unused("pendingMediaApproval"),
  pendingCreditsHold: unused("pendingCreditsHold"),
  pendingPrompts: unused("pendingPrompts"),
  attentionQueue: unused("attentionQueue"),
  respondToPrompt: unused("respondToPrompt"),
  respondToApproval: unused("respondToApproval"),
  respondToMediaApproval: unused("respondToMediaApproval"),
  respondToCreditsHold: unused("respondToCreditsHold"),
  respondToBrowserSecret: unused("respondToBrowserSecret"),
  respondToBrowserTakeover: unused("respondToBrowserTakeover"),
};

const browser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: unused("getControlState"),
  open: unused("open"),
  activate: unused("activate"),
  navigate: unused("navigate"),
  reload: unused("reload"),
  stop: unused("stop"),
  answerPermission: unused("answerPermission"),
  takeUserControl: unused("takeUserControl"),
  releaseUserControl: unused("releaseUserControl"),
  startTeach: unused("startTeach"),
  stopTeach: unused("stopTeach"),
  releaseUserControlHeldBy: () => undefined,
  releaseUserControlRefused: () => undefined,
  close: unused("close"),
  capturePreview: unused("capturePreview"),
  setVisible: unused("setVisible"),
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused("loadUrl"),
  isPrivate: () => false,
  startView: unused("startView"),
  dispatchViewInput: unused("dispatchViewInput"),
  copyViewSelection: unused("copyViewSelection"),
  answerViewDialog: unused("answerViewDialog"),
  importSignIn: unused("importSignIn"),
  answerHttpSignIn: unused("answerHttpSignIn"),
  changeElementNotes: unused("changeElementNotes"),
  takeElementNotes: unused("takeElementNotes"),
};

const mailbox: TeamApiMailbox = { resolveAttachment: () => Effect.succeed(null) };

const probes = new Map<string, number>();
setPerfProbeSink({
  count: (key, amount) => probes.set(key, (probes.get(key) ?? 0) + amount),
  time: () => undefined,
  ipcSend: () => undefined,
});

const store = new TeamStore(join(root, "team.json"));
let server: TeamApiServer | null = null;
const failures: string[] = [];
let report: Report | null = null;

try {
  const ownerPassword = randomBytes(18).toString("hex");
  await runCauseEffect(store.initialize());
  await runCauseEffect(store.configure("Backpressure Server", "owner", ownerPassword));
  const slowSession = await runCauseEffect(store.login("owner", ownerPassword));
  const fastSession = await runCauseEffect(store.login("owner", ownerPassword));
  server = new TeamApiServer({
    appVersion: "0.43.0",
    store,
    agents: fakeAgents,
    mailbox,
    browser,
    logger: createOpenBotLogger("team-api-backpressure-e2e", (line) => logged.push(line)),
  });
  const port = await Effect.runPromise(server.start());
  const slow = await openSlowClient(port, slowSession.sessionToken);
  const fast = await openFastClient(port, fastSession.sessionToken);

  slow.received.userControlAfterStep = null;
  fast.received.userControlAfterStep = null;
  slow.socket.pause();
  probes.clear();
  const startedAt = performance.now();
  const last = BURST - 1;
  for (let step = 0; step < BURST; step += 1) {
    for (const listener of agentEventListeners) listener(burstEvent(step));
    await new Promise<void>((resolveTick) => setImmediate(resolveTick));
  }
  for (const listener of agentEventListeners) listener({ type: "browser-user-control-changed", tabIds: ["tab-0"] });
  await waitFor(
    fast.received,
    () => fast.received.steps.at(-1) === last && fast.received.userControlAfterStep !== null,
    "the last browser state and the user control event",
  );
  const heldWhilePaused = probes.get("teamapi.held browser-changed") ?? 0;
  const sentWhilePaused = probes.get("teamapi.send browser-changed") ?? 0;
  slow.socket.resume();
  await waitFor(
    slow.received,
    () => slow.received.userControlAfterStep !== null,
    "the user control event after resume",
  );
  const wallMs = Math.round(performance.now() - startedAt);

  const eventBytes = Buffer.byteLength(JSON.stringify(burstEvent(last)));
  const ordered = slow.received.steps.every((step, index, steps) => index === 0 || step > (steps[index - 1] ?? -1));
  if (heldWhilePaused === 0) failures.push("The host held no browser state for the paused client.");
  if (slow.received.steps.length >= BURST) {
    failures.push(`The paused client got all ${BURST} browser states; the host buffered each one.`);
  }
  if (!ordered) failures.push("The paused client got browser states out of order.");
  if (slow.received.steps.at(-1) !== last) failures.push("The paused client did not get the last browser state.");
  if (fast.received.steps.at(-1) !== last) failures.push("The fast client did not get the last browser state.");
  if (slow.received.userControlAfterStep !== last) {
    failures.push("The paused client got the user control event before the last browser state.");
  }

  report = {
    burst: BURST,
    eventBytes,
    host: { heldWhilePaused, sentWhilePaused, probes: Object.fromEntries(probes) },
    slowClient: {
      received: slow.received.steps.length,
      receivedBytes: slow.received.steps.length * eventBytes,
      lastStep: slow.received.steps.at(-1) ?? null,
      userControlAfterStep: slow.received.userControlAfterStep,
      ordered,
    },
    fastClient: { received: fast.received.steps.length, lastStep: fast.received.steps.at(-1) ?? null },
    wallMs,
  };
  slow.socket.destroy();
  fast.socket.close();
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
} finally {
  setPerfProbeSink(null);
  if (server) await Effect.runPromise(server.stop()).catch(() => undefined);
  rmSync(root, { recursive: true, force: true });
}

mkdirSync(OUT, { recursive: true });
const reportPath = join(OUT, "report.json");
writeFileSync(
  reportPath,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), report, failures, hostLog: logged.length }, null, 2)}\n`,
);
process.stdout.write(`Report: ${reportPath}\n`);
if (failures.length > 0) {
  for (const failure of failures) process.stderr.write(`Failure: ${failure}\n`);
  process.exit(1);
}
process.stdout.write(`Paused client got ${report?.slowClient.received ?? 0} of ${BURST} browser states.\n`);
process.exit(0);
