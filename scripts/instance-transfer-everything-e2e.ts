import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { NO_GOOGLE_APP_CALLS } from "@openbot/contracts/google-apps-usage";
import {
  AGENT_PROVIDERS,
  type AgentDefaults,
  type AgentEvent,
  type AgentMemoryLimit,
  type AgentSummary,
  type BusyMessageMode,
  type ChannelMessage,
  type ContextCompactionSize,
  channelRoutingConversationEventItemType,
  DEFAULT_AGENT_DEFAULTS,
  DEFAULT_MACHINE_ALERT_SETTINGS,
  DEFAULT_MEDIA_APPROVAL_CREDITS_SETTING,
  type HostTurnLimitsInput,
  type MachineAlertSettings,
  type MediaApprovalCreditsSetting,
  type MemoryReviewInterval,
  type PromptCacheTtl,
  parseChannelRoutingConversationEventItemType,
  type ResponseStyle,
  type ServerNotificationLevel,
  type SkillLearningMode,
  type UpdateHostIdentityInput,
  WORKFLOW_UNLINKED_CONNECTION,
} from "@openbot/contracts/ipc";
import { copiedTransferUpload } from "@openbot/team-client/team-api-requests";
import { Effect, Result } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { CHANNEL_REPLY_ID_PREFIX } from "../src/backend/channel-replies";
import type { GoogleAppsState } from "../src/main/google-apps-allowance";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/instance-transfer-everything-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-transfer-everything-"));
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const home = join(root, "home");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { channelMessageAgentsVisible } = await import("../src/backend/channel-service");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { HISTORY_IMPORTED_EVENT } = await import("../src/backend/agent-history-transfer");
const { InstanceTransferService } = await import("../src/main/instance-transfer-service");
type MemberPreferences<Id> = import("../src/main/instance-transfer-service").MemberPreferences<Id>;
const { INSTANCE_TRANSFER_FORMAT, INSTANCE_TRANSFER_MANIFEST, INSTANCE_TRANSFER_VERSION } = await import(
  "../src/main/instance-transfer-manifest"
);
const { LocalSkillLibrary } = await import("../src/main/local-skill-library");
const { WorkflowStore } = await import("../src/backend/workflows/workflow-store");
const { workflowScheduleDueAt } = await import("../src/backend/workflows/workflow-triggers");
const { telegramTriggerMatches } = await import("../src/backend/workflows/telegram-matching");
const { HostEventsService } = await import("../src/main/host-events-service");

const HISTORY_MARK = "the blue notebook is on the second shelf";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
      appendFileSync(LOG, JSON.stringify({ method: "thread/start", params }) + "\\n");
      return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      appendFileSync(LOG, JSON.stringify({ method: "turn/start", params }) + "\\n");
      const turnId = "turn-" + process.pid + "-" + (++turns);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return setTimeout(() => {
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 20);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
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

const report: {
  checks: { name: string; passed: boolean; detail?: string }[];
  exportWarnings?: string[];
  importWarnings?: string[];
  archiveEntries?: number;
  passed: boolean;
  error?: string;
} = { checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition, ...(detail ? { detail } : {}) });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function codexLog(): Array<{ method: string; params: unknown }> {
  try {
    return completeLines(readFileSync(fakeLog, "utf8"))
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function profile(name: string) {
  const userData = join(root, name, "user-data");
  const profileHome = join(root, name, "home");
  mkdirSync(profileHome, { recursive: true });
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, profileHome, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    timezone: () => "UTC",
  });
  const library = new LocalSkillLibrary(join(userData, "local-skills"), () => agents.listAgents());
  const workflows = new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") });
  const events = new HostEventsService({
    routines: agents.routineRecords,
    cipher: {
      encrypt: (value) => Buffer.from(`sealed:${Buffer.from(value).toString("base64")}`),
      decrypt: (value) => Buffer.from(value.toString().slice("sealed:".length), "base64").toString(),
    },
    relay: {
      connected: () => true,
      setEnabled: () => {},
      setAccountActive: () => {},
      refresh: () => {},
      ensureHost: () => Effect.void,
      removed: () => false,
      connectAgain: () => Effect.void,
      registerRoute: (routeId) => Effect.succeed(`https://signal.example.test/v1/webhooks/${routeId}`),
      revokeRoute: () => Effect.void,
    },
    accountPrincipal: () => "account-1",
  });
  const positions = new Map<string, { nodeKey: string; x: number; y: number }[]>();
  const pins = new Set<string>();
  const folderPins = new Set<string>();
  const levels = new Map<string, "all" | "needs-me" | "nothing">();
  const approvals = new Map<string, boolean>();
  const serverPreferences: {
    timezone: string | null;
    personality: { responseStyle: ResponseStyle };
    sharedInstructions: { enabled: boolean; aboutUser: string; rules: string };
    busyMessageMode: { mode: BusyMessageMode };
    agentDefaults: AgentDefaults;
    memoryLimit: { limit: AgentMemoryLimit };
    memoryReview: { interval: MemoryReviewInterval };
    skillLearning: { mode: SkillLearningMode };
    promptCacheTtl: PromptCacheTtl;
    ownerNotificationLevel: ServerNotificationLevel | null;
    browsingMemory: { enabled: boolean };
    crossChannelRead: { enabled: boolean };
    claudeUserSetup: boolean;
    cacheExpiryCompaction: boolean;
    mediaApprovalCredits: MediaApprovalCreditsSetting;
    claudeCompactWindow: number | null;
    contextCompactionSizes: ContextCompactionSize[];
    machineAlerts: MachineAlertSettings;
    modelVisibility: { provider: string; hidden: string[] }[];
    turnLimits: HostTurnLimitsInput;
    googleAppsUsage: GoogleAppsState;
  } = {
    timezone: null,
    personality: { responseStyle: "natural" },
    sharedInstructions: { enabled: false, aboutUser: "", rules: "" },
    busyMessageMode: { mode: "queue" },
    agentDefaults: DEFAULT_AGENT_DEFAULTS,
    memoryLimit: { limit: 128 },
    memoryReview: { interval: 0 },
    skillLearning: { mode: "automatic" },
    promptCacheTtl: "5m",
    ownerNotificationLevel: null,
    browsingMemory: { enabled: true },
    crossChannelRead: { enabled: false },
    claudeUserSetup: false,
    cacheExpiryCompaction: true,
    mediaApprovalCredits: DEFAULT_MEDIA_APPROVAL_CREDITS_SETTING,
    claudeCompactWindow: null,
    contextCompactionSizes: [],
    machineAlerts: DEFAULT_MACHINE_ALERT_SETTINGS,
    modelVisibility: [],
    turnLimits: { turnLimit: null, agentTaskLimit: null },
    googleAppsUsage: { month: "2026-12", calls: NO_GOOGLE_APP_CALLS, paidCredits: 0, limitCredits: 500 },
  };
  const identity: {
    name: string;
    logo: { path: string; mimeType: "image/png" } | null;
    saved: UpdateHostIdentityInput[];
  } = {
    name: `Newsroom ${name}`,
    logo: null,
    saved: [],
  };
  const members = new Map<string, MemberPreferences<string>>();
  const preference = <K extends keyof typeof serverPreferences>(key: K) => ({
    get: () => serverPreferences[key],
    set: (value: (typeof serverPreferences)[K]) =>
      Effect.sync(() => {
        serverPreferences[key] = value;
      }),
  });
  const transfer = new InstanceTransferService({
    agents,
    skills: { library: () => library, installLocal: () => Effect.void },
    sharedSkills: {
      list: () =>
        library.listWithUnreadable().pipe(
          Effect.map(({ skills, unreadable }) => ({
            skills: skills.map(({ id, slug, name, version }) => ({ id, slug, name, version })),
            unreadable: unreadable.map(({ skillId }) => skillId),
          })),
        ),
      assigned: () => Effect.succeed(new Set<string>()),
      bundle: (id, version) => library.bundle(id, version),
      add: (bytes) => library.createFromBundle(bytes),
    },
    sharedRoot: store.sharedRoot,
    channelActor: () => ({ id: "local", name: "You" }),
    webhookRoutines: {
      list: (owner) => events.listRoutines({ owner }),
      save: (input) => events.saveRoutine(input),
    },
    preferences: {
      notificationLevel: (agentId) => levels.get(agentId) ?? null,
      setNotificationLevel: (agentId, level) => Effect.sync(() => levels.set(agentId, level)),
      pinned: (agentId) => pins.has(agentId),
      pin: (agentId) => Effect.sync(() => pins.add(agentId)),
      folderPinned: (agentId) => folderPins.has(agentId),
      folderPin: (agentId) => Effect.sync(() => folderPins.add(agentId)),
      autoApproves: (agentId) => approvals.get(agentId) ?? true,
      setAutoApprove: (agentId, value) => Effect.sync(() => approvals.set(agentId, value)),
      apiKeyNames: () => Effect.succeed(["WEATHER_API_KEY"]),
    },
    serverPreferences: {
      timezone: preference("timezone"),
      personality: preference("personality"),
      sharedInstructions: preference("sharedInstructions"),
      busyMessageMode: preference("busyMessageMode"),
      agentDefaults: preference("agentDefaults"),
      memoryLimit: preference("memoryLimit"),
      memoryReview: preference("memoryReview"),
      skillLearning: preference("skillLearning"),
      promptCacheTtl: preference("promptCacheTtl"),
      ownerNotificationLevel: preference("ownerNotificationLevel"),
      browsingMemory: preference("browsingMemory"),
      crossChannelRead: preference("crossChannelRead"),
      claudeUserSetup: preference("claudeUserSetup"),
      cacheExpiryCompaction: preference("cacheExpiryCompaction"),
      mediaApprovalCredits: preference("mediaApprovalCredits"),
      claudeCompactWindow: preference("claudeCompactWindow"),
      contextCompactionSizes: preference("contextCompactionSizes"),
      machineAlerts: preference("machineAlerts"),
      modelVisibility: preference("modelVisibility"),
      turnLimits: preference("turnLimits"),
      googleAppsUsage: preference("googleAppsUsage"),
    },
    memberPreferences: {
      read: () => [...members.values()],
      apply: (preferences) =>
        Effect.sync(() => {
          const member = members.get(preferences.accountId);
          if (!member) return false;
          members.set(preferences.accountId, {
            ...member,
            server: preferences.server,
            agents: [...member.agents, ...preferences.agents],
            pins: [...member.pins, ...preferences.pins],
            folderPins: [...member.folderPins, ...preferences.folderPins],
          });
          return true;
        }),
    },
    serverIdentity: {
      read: () => ({ name: identity.name, logo: identity.logo }),
      save: (input) =>
        Effect.sync(() => {
          identity.saved.push(input);
          if (input.serverName) identity.name = input.serverName;
        }),
    },
    appVersion: "e2e",
    timezone: () => "UTC",
    settings: {
      mcpServers: () => [],
      saveMcpServer: () => Effect.void,
      customProviders: () => [],
      saveCustomProvider: () => Effect.void,
      customAgents: () => Effect.succeed([]),
      providersOff: () => AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
      sidebar: () => ({ revision: 0, sections: [], order: [], agentAssignments: {}, agentOrder: [] }),
      mutateSidebar: () => Effect.die("The check has no sidebar sections."),
      routineFlowLinks: () => Effect.succeed([]),
      connectRoutineFlow: () => Effect.die("The check has no routine flows."),
      routineFlowPositions: (agentId) => Effect.succeed(positions.get(agentId) ?? []),
      saveRoutineFlowPosition: (input) =>
        Effect.sync(() =>
          positions.set(input.agentId, [
            ...(positions.get(input.agentId) ?? []),
            { nodeKey: input.nodeKey, x: input.x, y: input.y },
          ]),
        ),
      workflows: {
        workflows: () =>
          Effect.sync(() =>
            workflows.listWithGraphs().map(({ summary, graph, needsNewerApp }) => ({
              title: summary.title,
              graph,
              ...(needsNewerApp ? { needsNewerApp } : {}),
            })),
          ),
        createWorkflow: (input) => Effect.try(() => workflows.create(input, new Date(), "saved")),
      },
      signedInProviders: () => [],
    },
  });
  return {
    database,
    store,
    mailbox,
    agents,
    transfer,
    pins,
    folderPins,
    levels,
    approvals,
    workflows,
    events,
    positions,
    serverPreferences,
    identity,
    library,
    members,
  };
}

function idle(agents: InstanceType<typeof AgentService>, agentId: string) {
  return waitFor("the turn to end", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

try {
  await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
  const source = profile("source");
  const target = profile("target");
  const released = profile("released");
  const copied = profile("copied");
  const copiedOnPhone = profile("copied-on-phone");
  await runCauseEffect(source.agents.initialize());
  await runCauseEffect(target.agents.initialize());
  await runCauseEffect(released.agents.initialize());
  await runCauseEffect(copied.agents.initialize());
  await runCauseEffect(copiedOnPhone.agents.initialize());

  const create = (name: string) =>
    runCauseEffect(
      source.agents.createAgentProfile({
        name,
        description: `${name} agent.`,
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
      }),
    );
  const writer = await create("Writer");
  const editor = await create("Editor");
  source.agents.createMemory({ agentId: writer.id, text: "The user writes in British English." });
  const routine = source.agents.createRoutine({
    agentId: writer.id,
    name: "Morning notes",
    instruction: "Summarise yesterday's notes.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "daily", time: "08:00" },
  });
  await runCauseEffect(source.agents.updateAgent({ agentId: editor.id, computerUse: false, allowAutomation: true }));
  const archivist = await create("Archivist");
  const keeper = await create("Keeper");
  for (const agent of [archivist, keeper]) {
    source.agents.createRoutine({
      agentId: agent.id,
      name: "Night backup",
      instruction: "Back up the notes.",
      active: true,
      timezone: "UTC",
      schedule: { kind: "daily", time: "02:00" },
    });
    await runCauseEffect(source.agents.setAgentHidden({ agentId: agent.id, hidden: true }));
  }
  await runCauseEffect(
    source.events.saveRoutine({
      owner: { kind: "agent", id: archivist.id },
      name: "Backup alarm",
      instruction: "Check the backup.",
      active: true,
      timezone: "UTC",
      trigger: { kind: "webhook", eventType: "backup.failed", filters: [] },
    }),
  );
  source.pins.add(writer.id);
  source.folderPins.add(editor.id);
  source.levels.set(writer.id, "needs-me");
  source.approvals.set(editor.id, false);

  const notePath = join(root, "shelf-note.txt");
  const noteBytes = new TextEncoder().encode(`Note: ${HISTORY_MARK}.\n`);
  await writeFile(notePath, noteBytes);
  const drafts = await runCauseEffect(source.mailbox.prepareAttachments([notePath]));
  await runCauseEffect(
    source.agents.sendMessage({
      agentId: writer.id,
      text: `Remember: ${HISTORY_MARK}.`,
      attachmentDraftIds: drafts.map((draft) => draft.id),
    }),
  );
  await idle(source.agents, writer.id);
  const sourceRun = await runCauseEffect(source.agents.testRoutine({ agentId: writer.id, routineId: routine.id }));
  await idle(source.agents, writer.id);
  const finishedRun = await waitFor("the test run to finish", () =>
    source.agents
      .listRoutineRuns({ agentId: writer.id, routineId: routine.id }, true)
      .find(
        (run) => run.id === sourceRun.id && ["succeeded", "failed", "interrupted", "cancelled"].includes(run.status),
      ),
  );
  const sourceHistory = source.agents.readTransferHistory(writer.id);
  const sourceMain = sourceHistory.find((thread) => thread.main);
  assert.ok(sourceMain, "The source chat has no messages.");
  const answer = sourceMain.messages.findLast((message) => message.author === "assistant");
  assert.ok(answer, "The source chat has no answer.");
  await runCauseEffect(
    source.agents.branchTask(
      { agentId: writer.id, taskId: null, messageId: answer.id, requestId: randomUUID() },
      "local",
    ),
  );
  const sourceThreads = source.agents.readTransferHistory(writer.id);
  pass("source has its chat and a side thread", sourceThreads.length === 2, `${sourceThreads.length} chats`);

  const channel = await runCauseEffect(
    source.agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId: randomUUID(),
        draft: {
          name: "Newsroom",
          title: "Daily paper",
          instructions: "Write and edit the daily paper.",
          members: [{ agentId: writer.id }, { agentId: editor.id }],
          leadAgentId: editor.id,
          isolated: true,
          icon: { name: "book", hue: 210 },
        },
      },
      { id: "local", name: "You" },
    ),
  );
  const longDesk = await runCauseEffect(
    source.agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId: randomUUID(),
        draft: {
          name: "Long desk",
          title: "",
          instructions: "Short.",
          members: [{ agentId: writer.id }],
          leadAgentId: null,
        },
      },
      { id: "local", name: "You" },
    ),
  );
  source.agents.channels.store.update({ ...longDesk, instructions: "x".repeat(2_500) });
  source.agents.createChannelMemory({ channelId: channel.id, text: "Headlines stay under ten words." });
  source.agents.createChannelRoutine({
    channelId: channel.id,
    name: "Evening edition",
    instruction: "Plan the evening edition.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "daily", time: "17:00" },
  });

  const layoutPath = join(root, "front-page-layout.txt");
  const layoutBytes = new TextEncoder().encode("Lead story left, weather right.\n");
  await writeFile(layoutPath, layoutBytes);
  const channelDrafts = await runCauseEffect(source.mailbox.prepareAttachments([layoutPath]));
  await runCauseEffect(
    source.agents.channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId: channel.id,
        text: "Plan the front page.",
        recipientAgentId: writer.id,
        replyToMessageId: null,
        attachmentDraftIds: channelDrafts.map((draft) => draft.id),
      },
      { id: "local", name: "You" },
    ),
  );
  await waitFor("an agent answer in the channel", () =>
    source.agents.channels.store
      .messages(channel.id)
      .some((entry) => entry.author.kind === "agent" && entry.message.status === "completed"),
  );
  const handoffMessageId = randomUUID();
  const handoffText = "Editor: Check the front page.";
  source.agents.channels.store.captureMessage(source.agents.channels.store.get(channel.id), {
    id: handoffMessageId,
    channelId: channel.id,
    sequence: 0,
    taskId: null,
    superseded: false,
    author: { kind: "agent", id: writer.id, name: writer.name },
    handoffRecipientAgentId: editor.id,
    message: {
      id: handoffMessageId,
      author: "system",
      text: handoffText,
      status: "completed",
      createdAt: new Date().toISOString(),
    },
  });
  const liveTask = source.agents.channels.store.tasks(channel.id)[0];
  assert.ok(liveTask);
  const syntheticText = "Send the front page to the newsroom.";
  const unknownRecipientText = "This handoff has an unavailable recipient.";
  const routingText = "Editor is assigned the front page.";
  const legacyText = "This old imported routing reference has no confirmed destination.";
  for (const [text, author, itemType, taskId, handoffRecipientAgentIds] of [
    [
      syntheticText,
      { kind: "member", id: `agent:${writer.id}`, name: writer.name },
      undefined,
      liveTask.id,
      [writer.id, editor.id],
    ],
    [
      unknownRecipientText,
      { kind: "member", id: `agent:${writer.id}`, name: writer.name },
      undefined,
      liveTask.id,
      [editor.id, randomUUID()],
    ],
    [
      routingText,
      { kind: "agent", id: writer.id, name: writer.name },
      channelRoutingConversationEventItemType("assigned", editor.id),
      liveTask.id,
    ],
    [
      legacyText,
      { kind: "agent", id: writer.id, name: writer.name },
      channelRoutingConversationEventItemType("assigned", editor.id),
      null,
    ],
  ] as const) {
    const id = randomUUID();
    source.agents.channels.store.captureMessage(source.agents.channels.store.get(channel.id), {
      id,
      channelId: channel.id,
      sequence: 0,
      taskId,
      superseded: false,
      author,
      ...(handoffRecipientAgentIds ? { handoffRecipientAgentIds: [...handoffRecipientAgentIds] } : {}),
      message: {
        id,
        author: itemType ? "system" : "user",
        text,
        status: "completed",
        createdAt: new Date().toISOString(),
        ...(itemType ? { itemType } : {}),
      },
    });
  }
  const addReply = (entry: {
    id: string;
    text: string;
    author: AgentSummary;
    replyToMessageId?: string;
    turnId?: string;
    commentary?: true;
    taskId?: string;
  }) => {
    const { id, text, author, replyToMessageId, turnId, commentary, taskId } = entry;
    const saved: ChannelMessage = {
      id,
      channelId: channel.id,
      sequence: 0,
      author: { kind: "agent", id: author.id, name: author.name },
      taskId: taskId ?? null,
      superseded: false,
      message: {
        id,
        author: "assistant",
        text,
        status: "completed",
        createdAt: new Date().toISOString(),
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(turnId ? { turnId } : {}),
        ...(commentary ? { itemType: "commentary" } : {}),
      },
    };
    source.agents.channels.store.captureMessage(source.agents.channels.store.get(channel.id), saved);
    return saved;
  };
  const directedTarget = addReply({ id: randomUUID(), text: "Editor's channel request.", author: editor });
  const directedRequest = addReply({
    id: `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`,
    text: "A directed reply for the editor.",
    author: writer,
    replyToMessageId: directedTarget.id,
  });
  const orphanedAnswer = addReply({
    id: randomUUID(),
    text: "An answer with no copy of its directed request.",
    author: writer,
    replyToMessageId: `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`,
  });
  const directedTurnId = randomUUID();
  const directedTaskId = randomUUID();
  const legacyCommentary = addReply({
    id: randomUUID(),
    text: "Commentary of the editor's directed answer.",
    author: editor,
    turnId: directedTurnId,
    commentary: true,
    taskId: directedTaskId,
  });
  const commentaryPath = join(root, "legacy-reply-notes.txt");
  await writeFile(commentaryPath, "A legacy commentary attachment.");
  const commentaryFiles = await runCauseEffect(
    source.mailbox.commitChannelAttachments({
      channelId: channel.id,
      messageId: legacyCommentary.id,
      text: legacyCommentary.message.text,
      draftIds: [],
      sourcePaths: [commentaryPath],
    }),
  );
  source.agents.channels.store.captureMessage(source.agents.channels.store.get(channel.id), {
    ...legacyCommentary,
    message: { ...legacyCommentary.message, attachments: commentaryFiles.attachments },
  });
  await runCauseEffect(commentaryFiles.accept);
  const ambiguousCommentary = addReply({
    id: randomUUID(),
    text: "Commentary with a mismatched author on the directed turn.",
    author: writer,
    turnId: directedTurnId,
    commentary: true,
  });
  const directedAnswer = addReply({
    id: randomUUID(),
    text: "The editor's directed answer.",
    author: editor,
    turnId: directedTurnId,
    replyToMessageId: directedRequest.id,
  });
  const lateCommentary = addReply({
    id: randomUUID(),
    text: "Late commentary of the editor's directed answer.",
    author: editor,
    turnId: randomUUID(),
    commentary: true,
    taskId: directedTaskId,
  });
  source.agents.channels.store.update(source.agents.channels.store.get(channel.id), {
    tasks: [
      {
        ...liveTask,
        id: directedTaskId,
        parentTaskId: liveTask.id,
        ownerAgentId: editor.id,
        requestMessageId: directedTarget.id,
        sourceMessageIds: [directedRequest.id, directedTarget.id],
        revision: 1,
        state: "completed",
        dependencies: [],
      },
    ],
    assignments: [
      {
        id: randomUUID(),
        channelId: channel.id,
        taskId: directedTaskId,
        agentId: editor.id,
        taskRevision: 0,
        requestMessageId: directedRequest.id,
        resources: [],
        awaitedTaskIds: [],
        pendingRevision: null,
        pendingOutcome: null,
        throughSequence: 0,
        summaryVersion: 0,
        deliveryId: null,
        turnId: directedTurnId,
        state: "completed",
      },
    ],
  });
  const sourceChannelMessages = source.agents.channels.store.messages(channel.id);

  const hooked = await runCauseEffect(
    source.events.saveRoutine({
      owner: { kind: "agent", id: writer.id },
      name: "Breaking news",
      instruction: "Write a short item.",
      active: true,
      timezone: "UTC",
      trigger: { kind: "webhook", eventType: "news.breaking", filters: [] },
    }),
  );
  source.positions.set(writer.id, [
    { nodeKey: `routine:${routine.id}`, x: 120, y: 40 },
    { nodeKey: `routine:${hooked.routine.id}`, x: 320, y: 40 },
    { nodeKey: `agent:${editor.id}`, x: 520, y: 40 },
  ]);

  const at = { x: 0, y: 0 };
  source.workflows.create(
    {
      title: "Paper pipeline",
      graph: {
        nodes: [
          { id: "hook", kind: "trigger", at, fields: { trigger: "webhook" } },
          {
            id: "slack",
            kind: "trigger",
            at,
            fields: { trigger: "slack", connectionId: "messaging-1", event: "message" },
          },
          {
            id: "telegram",
            kind: "trigger",
            at,
            fields: { trigger: "telegram", connectionId: "messaging-2", event: "mention" },
          },
          { id: "anyChat", kind: "trigger", at, fields: { trigger: "telegram", connectionId: "", event: "mention" } },
          {
            id: "discord",
            kind: "trigger",
            at,
            fields: {
              trigger: "discord",
              connectionId: "messaging-3",
              event: "mention",
              placeId: "channel-1",
              roles: "role-1\nrole-2",
            },
          },
          { id: "reply", kind: "output", at, fields: { target: "telegram", connectionId: "trigger", action: "reply" } },
          { id: "write", kind: "agent", at, fields: { agentId: writer.id, task: "Write it." } },
          { id: "post", kind: "output", at, fields: { target: "chat-channel", channelId: channel.id } },
        ],
        edges: [
          { id: "e1", from: "hook", to: "write", type: "text" },
          { id: "e2", from: "write", to: "post", type: "text" },
        ],
        strokes: [],
      },
    },
    new Date(),
    "saved",
  );

  source.workflows.create({
    title: "Channel digest",
    graph: {
      nodes: [{ id: "post", kind: "output", at, fields: { target: "chat-channel", channelId: channel.id } }],
      edges: [],
      strokes: [],
    },
  });
  source.workflows.create({
    title: "Archive sweep",
    graph: {
      nodes: [{ id: "sweep", kind: "agent", at, fields: { agentId: archivist.id, task: "Sweep the archive." } }],
      edges: [],
      strokes: [],
    },
  });
  const brokenRow = source.workflows.create({
    title: "Broken row",
    graph: { nodes: [{ id: "keep", kind: "text", at, fields: { text: "Keep me." } }], edges: [], strokes: [] },
  });
  source.database.connection
    .prepare("UPDATE workflow_nodes SET fields_json = ? WHERE workflow_id = ?")
    .run('{"text":{"rich":true}}', brokenRow.summary.id);

  Object.assign(source.serverPreferences, {
    timezone: "Europe/Warsaw",
    personality: { responseStyle: "classic" },
    sharedInstructions: {
      enabled: true,
      aboutUser: "I am Ada, an editor in Warsaw.",
      rules: "Write in British English.",
    },
    busyMessageMode: { mode: "steer" },
    agentDefaults: { ...DEFAULT_AGENT_DEFAULTS, commitCoAuthor: !DEFAULT_AGENT_DEFAULTS.commitCoAuthor },
    memoryLimit: { limit: 256 },
    memoryReview: { interval: 20 },
    skillLearning: { mode: "ask" },
    promptCacheTtl: "1h",
    ownerNotificationLevel: "needs-me",
    browsingMemory: { enabled: false },
    crossChannelRead: { enabled: true },
    claudeUserSetup: true,
    cacheExpiryCompaction: false,
    mediaApprovalCredits: {
      agents: false,
      askWhenBlocked: false,
      credits: 250,
      imageModel: "gpt-image-2",
      videoModel: null,
    },
    claudeCompactWindow: 400_000,
    contextCompactionSizes: [
      { provider: "codex", tokens: 300_000 },
      { provider: "pi", tokens: null },
    ],
    machineAlerts: { diskPercent: 70, memoryPercent: 75, cpuPercent: 80, responsibleMemberId: "member-on-old-server" },
    modelVisibility: [{ provider: "codex", hidden: ["gpt-old-model"] }],
    turnLimits: { turnLimit: "unlimited", agentTaskLimit: 6 },
    googleAppsUsage: {
      month: "2026-12",
      calls: { gmail: 640, calendar: 120, drive: 15 },
      paidCredits: 6,
      limitCredits: 40,
    },
  } satisfies typeof source.serverPreferences);

  const fflate = await import("fflate");
  const skillBundle = (name: string, body: string) =>
    fflate.zipSync({
      "SKILL.md": fflate.strToU8(`---\nname: ${name}\ndescription: ${name} for the newsroom.\n---\n\n${body}\n`),
    });
  await runCauseEffect(source.library.createFromBundle(skillBundle("Style guide", "Use short headlines.")));
  await runCauseEffect(source.library.createFromBundle(skillBundle("Fact check", "Check two sources.")));
  await runCauseEffect(target.library.createFromBundle(skillBundle("Fact check", "Check one source.")));

  const logoPath = join(root, "server-logo.png");
  const logoBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  await writeFile(logoPath, logoBytes);
  source.identity.logo = { path: logoPath, mimeType: "image/png" };

  source.members.set("account-ada", {
    accountId: "account-ada",
    server: "needs-me",
    agents: [{ agentId: editor.id, level: "nothing" }],
    pins: [
      { kind: "agent", id: writer.id },
      { kind: "channel", id: channel.id },
    ],
    folderPins: [{ kind: "agent", id: editor.id }],
  });
  source.members.set("account-bob", {
    accountId: "account-bob",
    server: "all",
    agents: [],
    pins: [],
    folderPins: [],
  });
  target.members.set("account-ada", { accountId: "account-ada", server: null, agents: [], pins: [], folderPins: [] });

  const chatsOnly = join(root, "chats-only.zip");
  await runCauseEffect(
    source.transfer.exportTo(chatsOnly, {
      agentIds: [writer.id, editor.id],
      includeFiles: false,
      includeSettings: false,
      includeHistory: true,
      includeChannelMessages: false,
    }),
  );
  {
    const { unzipSync } = await import("fflate");
    const entries = unzipSync(new Uint8Array(await readFile(chatsOnly)));
    const chatsManifest: {
      agents: { history?: string }[];
      channels?: { messages?: string[] }[];
      serverPreferences?: unknown;
    } = JSON.parse(new TextDecoder().decode(entries[INSTANCE_TRANSFER_MANIFEST]));
    pass(
      "a file without channel messages keeps the chats and the channel",
      chatsManifest.agents.some((agent) => agent.history) && (chatsManifest.channels?.length ?? 0) > 0,
    );
    pass(
      "a file without channel messages has none",
      (chatsManifest.channels ?? []).every((channel) => !channel.messages?.length) &&
        !Object.keys(entries).some((name) => /^channels\/[^/]+\/messages-/u.test(name)),
    );
    pass("a file without server preferences has none", chatsManifest.serverPreferences === undefined);
  }

  const file = join(root, "transfer.zip");
  const exported = await runCauseEffect(
    source.transfer.exportTo(file, {
      agentIds: [writer.id, editor.id, archivist.id, keeper.id],
      includeFiles: true,
      includeSettings: true,
      includeHistory: true,
      includeChannelMessages: true,
      includeServerPreferences: true,
    }),
  );
  report.exportWarnings = exported.warnings;
  const { unzipSync, zipSync } = await import("fflate");
  const archive = unzipSync(new Uint8Array(await readFile(file)));
  report.archiveEntries = Object.keys(archive).length;
  const manifestBytes = archive[INSTANCE_TRANSFER_MANIFEST];
  assert.ok(manifestBytes, "The file has no manifest.");
  const manifest: {
    agents: { name: string; preferences?: { hidden?: boolean; hiddenWorks?: boolean } }[];
    channels?: { name: string; messages?: string[] }[];
    serverPreferences?: {
      timezone?: unknown;
      promptCacheTtl?: unknown;
      ownerNotificationLevel?: unknown;
      claudeCompactWindow?: unknown;
      crossChannelRead?: { enabled?: unknown };
    };
    settings?: { workflows?: { title: string; format?: unknown; graph: unknown }[] };
  } = JSON.parse(new TextDecoder().decode(manifestBytes));
  const fileWorkflows = manifest.settings?.workflows ?? [];
  const paperInFile = fileWorkflows.find((workflow) => workflow.title === "Paper pipeline");
  pass("the file gives the graph format of each workflow", paperInFile?.format === 1, JSON.stringify(paperInFile));
  fileWorkflows.push(
    {
      title: "Newer steps",
      format: 99,
      graph: {
        nodes: [
          { id: "start", kind: "trigger", at, fields: { trigger: "manual" } },
          { id: "future", kind: "hologram", at, fields: { stepName: "Hologram", depth: 3 } },
          { id: "after", kind: "llm", at, fields: { prompt: "Sum it up." } },
        ],
        edges: [
          { id: "in", from: "start", to: "future", type: "text" },
          { id: "out", from: "future", to: "after", type: "text" },
          { id: "beam", from: "start", to: "after", type: "light" },
          { id: "kept", from: "start", to: "after", type: "text" },
        ],
        strokes: [],
      },
    },
    {
      title: "Linked media",
      graph: {
        nodes: [
          { id: "listen", kind: "trigger", at, fields: { trigger: "discord", connectionId: "", event: "mention" } },
          { id: "pic", kind: "asset", at, fields: { fileId: "source-attachment-1", file: "cover.png" } },
          {
            id: "clip",
            kind: "image",
            at,
            fields: { media: "video", firstFrame: "pic", lastFrame: "pic", prompt: "Move." },
          },
          {
            id: "reply",
            kind: "output",
            at,
            fields: { target: "discord", connectionId: "trigger", placeId: "trigger", message: "Done." },
          },
        ],
        edges: [
          { id: "frame", from: "pic", to: "clip", type: "image" },
          { id: "say", from: "listen", to: "reply", type: "text" },
        ],
        strokes: [],
      },
    },
    {
      title: "Huge notes",
      graph: {
        nodes: Array.from({ length: 60 }, (_, index) => ({
          id: `note-${index}`,
          kind: "text",
          at,
          fields: { text: "x".repeat(20_000) },
        })),
        edges: [],
        strokes: [],
      },
    },
  );
  pass(
    "the file has the server preferences",
    manifest.serverPreferences?.timezone === "Europe/Warsaw" &&
      manifest.serverPreferences.ownerNotificationLevel === "needs-me" &&
      manifest.serverPreferences.crossChannelRead?.enabled === true,
    JSON.stringify(manifest.serverPreferences),
  );
  if (manifest.serverPreferences) {
    manifest.serverPreferences.promptCacheTtl = "9h";
    manifest.serverPreferences.claudeCompactWindow = null;
  }
  target.serverPreferences.claudeCompactWindow = 200_000;
  const filePreferences = (name: string) => manifest.agents.find((agent) => agent.name === name)?.preferences;
  pass(
    "the file says that its hidden agents work",
    ["Archivist", "Keeper"].every(
      (name) => filePreferences(name)?.hidden === true && filePreferences(name)?.hiddenWorks === true,
    ),
    JSON.stringify([filePreferences("Archivist"), filePreferences("Keeper")]),
  );
  delete filePreferences("Archivist")?.hiddenWorks;
  const archivedParts = manifest.channels?.find(({ name }) => name === channel.name)?.messages;
  const firstReplyPart = archivedParts?.[0];
  assert.ok(archivedParts && firstReplyPart && archive[firstReplyPart] && archivedParts.length === 1);
  const archivedReplies: ChannelMessage[] = JSON.parse(new TextDecoder().decode(archive[firstReplyPart]));
  const legacyArchiveRow = archivedReplies.find(({ id }) => id === legacyCommentary.id);
  const answerIndex = archivedReplies.findIndex(({ id }) => id === directedAnswer.id);
  assert.equal(legacyArchiveRow?.message.replyToMessageId, directedRequest.id);
  assert.ok(legacyArchiveRow?.taskId === null && answerIndex > archivedReplies.indexOf(legacyArchiveRow));
  delete legacyArchiveRow.message.replyToMessageId;
  const laterReplyPart = firstReplyPart.replace(/messages-1\.json$/u, "messages-2.json");
  assert.notEqual(laterReplyPart, firstReplyPart);
  const encodeReplyPart = (rows: readonly ChannelMessage[]) => new TextEncoder().encode(JSON.stringify(rows));
  archive[firstReplyPart] = encodeReplyPart(archivedReplies.slice(0, answerIndex));
  archive[laterReplyPart] = encodeReplyPart(archivedReplies.slice(answerIndex));
  archivedParts.push(laterReplyPart);
  archive[INSTANCE_TRANSFER_MANIFEST] = new TextEncoder().encode(JSON.stringify(manifest));
  await writeFile(file, zipSync(archive));
  pass(
    "Shared/Transfers is not copied as files",
    !Object.keys(archive).some((name) => name.toLowerCase().startsWith("shared/transfers/")),
  );

  const preview = await runCauseEffect(target.transfer.stage(file));
  pass("preview offers each agent", preview.agents.length === 4);
  const published: { channelId: string; revision: number }[] = [];
  target.agents.on("event", (event: AgentEvent) => {
    if (event.type === "channels-changed") published.push({ channelId: event.channelId, revision: event.revision });
  });
  const result = await runCauseEffect(
    target.transfer.apply({
      token: preview.token,
      keys: preview.agents.map((agent) => agent.key),
      includeSettings: true,
      includeServerPreferences: true,
    }),
  );
  report.importWarnings = result.warnings;
  const releasedPreview = await runCauseEffect(released.transfer.stage(file));
  pass("the preview says that the file has server preferences", releasedPreview.hasServerPreferences === true);
  const releasedResult = await runCauseEffect(
    released.transfer.apply({
      token: releasedPreview.token,
      keys: releasedPreview.agents.filter((agent) => agent.name === "Editor").map((agent) => agent.key),
      includeSettings: true,
    }),
  );
  pass(
    "an import without server preferences, as a released client sends, replaces none of them",
    released.serverPreferences.timezone === null &&
      released.serverPreferences.personality.responseStyle === "natural" &&
      released.serverPreferences.sharedInstructions.rules === "" &&
      !released.serverPreferences.crossChannelRead.enabled &&
      released.identity.saved.length === 0 &&
      !released.identity.name.endsWith("source") &&
      !releasedResult.warnings.some((warning) => warning.includes("server preference")),
    JSON.stringify({ timezone: released.serverPreferences.timezone, saved: released.identity.saved.length }),
  );
  const {
    promptCacheTtl: _ttl,
    claudeCompactWindow: _sourceClaudeSize,
    ...movedPreferences
  } = {
    ...source.serverPreferences,
    machineAlerts: { ...source.serverPreferences.machineAlerts, responsibleMemberId: null },
  };
  const {
    promptCacheTtl: targetTtl,
    claudeCompactWindow: targetClaudeSize,
    ...arrivedPreferences
  } = target.serverPreferences;
  pass(
    "the server preferences arrive",
    JSON.stringify(arrivedPreferences) === JSON.stringify(movedPreferences),
    JSON.stringify(target.serverPreferences),
  );
  pass("a server preference that is not valid is left out", targetTtl === "5m", targetTtl);
  pass(
    "a file from an older host with no Claude context size keeps the size of this host",
    targetClaudeSize === 200_000,
    String(targetClaudeSize),
  );

  released.serverPreferences.crossChannelRead = { enabled: true };
  for (const { name, timezone, preferences, warns } of [
    { name: "older", timezone: "Europe/Warsaw", preferences: {}, warns: false },
    { name: "invalid", timezone: "Europe/Paris", preferences: { crossChannelRead: { enabled: "false" } }, warns: true },
  ]) {
    const compatibilityFile = join(root, `${name}-preferences.zip`);
    const compatibilityManifest = {
      format: INSTANCE_TRANSFER_FORMAT,
      version: INSTANCE_TRANSFER_VERSION,
      source: { appVersion: "e2e", exportedAt: null },
      agents: [],
      settings: null,
      shared: null,
      signedIn: [],
      serverPreferences: { timezone, ...preferences },
    };
    await writeFile(
      compatibilityFile,
      zipSync({ [INSTANCE_TRANSFER_MANIFEST]: new TextEncoder().encode(JSON.stringify(compatibilityManifest)) }),
    );
    const { token } = await runCauseEffect(released.transfer.stage(compatibilityFile));
    const { warnings } = await runCauseEffect(
      released.transfer.apply({ token, keys: [], includeSettings: false, includeServerPreferences: true }),
    );
    pass(
      `the ${name} file applies its time zone and keeps the Read other channels setting`,
      released.serverPreferences.timezone === timezone && released.serverPreferences.crossChannelRead.enabled,
    );
    pass(
      `the ${name} file gives the expected warning`,
      warnings.some((warning) => warning.startsWith("1 server preference in the file")) === warns,
      JSON.stringify(warnings),
    );
  }

  const targetSkills = await runCauseEffect(target.library.list());
  const factCheck = targetSkills.filter((skill) => skill.slug === "fact-check");
  pass(
    "a shared skill that no agent has moves",
    targetSkills.some((skill) => skill.slug === "style-guide"),
    JSON.stringify(targetSkills.map((skill) => skill.slug)),
  );
  pass(
    "a shared skill with a name that is already here is not replaced",
    factCheck.length === 1 &&
      factCheck[0]?.version === 1 &&
      factCheck[0].instructions.includes("one source") &&
      result.warnings.some((warning) => warning.includes("Fact check")),
    JSON.stringify(factCheck.map((skill) => ({ version: skill.version, instructions: skill.instructions }))),
  );
  const savedIdentity = target.identity.saved.at(-1);
  pass(
    "the server name and logo arrive through the save of Server settings",
    target.identity.name === "Newsroom source" &&
      savedIdentity?.logo?.mimeType === "image/png" &&
      sha(savedIdentity.logo.bytes) === sha(logoBytes),
    JSON.stringify({ name: target.identity.name, saved: target.identity.saved.length }),
  );
  pass(
    "the import says that one server preference was left out",
    result.warnings.some((warning) => warning.includes("1 server preference")),
    JSON.stringify(result.warnings),
  );
  pass("each agent is imported", result.agents.length === 4 && result.skipped.length === 0);
  const byName = (name: string): AgentSummary => {
    const agent = target.agents.listAgents().find((candidate) => candidate.name === name);
    assert.ok(agent, `${name} is missing.`);
    return agent;
  };
  const newWriter = byName("Writer");
  const newRoutine = target.agents.listRoutines(newWriter.id).find((item) => item.name === "Morning notes");
  const newRuns = newRoutine
    ? target.agents.listRoutineRuns({ agentId: newWriter.id, routineId: newRoutine.id }, true)
    : [];
  const movedRun = newRuns.find((run) => run.createdAt === finishedRun.createdAt);
  pass(
    "the run history of a routine moves as finished runs with their times",
    movedRun !== undefined &&
      movedRun.id !== finishedRun.id &&
      movedRun.status === finishedRun.status &&
      movedRun.source === "test" &&
      movedRun.triggerId === null &&
      movedRun.deliveryId === null,
    JSON.stringify({ finishedRun, newRuns }),
  );
  const runMessages = target.agents
    .readTransferHistory(newWriter.id)
    .flatMap((thread) => thread.messages)
    .filter((message) => message.routine);
  pass(
    "the chat names the imported run and routine",
    runMessages.length > 0 &&
      runMessages.every(
        (message) => message.routine?.runId === movedRun?.id && message.routine?.routineId === newRoutine?.id,
      ),
    JSON.stringify(runMessages.map((message) => message.routine)),
  );
  const newEditor = byName("Editor");

  pass(
    "memories move",
    target.agents.listMemories(newWriter.id).some((memory) => memory.text === "The user writes in British English."),
  );
  pass(
    "routines move",
    target.agents.listRoutines(newWriter.id).some((item) => item.name === routine.name && item.active),
  );
  const newArchivist = byName("Archivist");
  const newKeeper = byName("Keeper");
  const hiddenIds = target.agents.listHiddenAgents().agents.map((agent) => agent.agentId);
  pass(
    "hidden agents stay hidden",
    hiddenIds.includes(newArchivist.id) && hiddenIds.includes(newKeeper.id) && !hiddenIds.includes(newWriter.id),
    JSON.stringify(hiddenIds),
  );
  pass(
    "the routine of a hidden agent that worked stays on",
    target.agents.listRoutines(newKeeper.id).some((item) => item.name === "Night backup" && item.active),
  );
  const archivistRoutines = [
    ...target.agents.listRoutines(newArchivist.id),
    ...(await runCauseEffect(target.events.listRoutines({ owner: { kind: "agent", id: newArchivist.id } }))).filter(
      (item) => item.trigger.kind === "webhook",
    ),
  ];
  pass(
    "the routines of a hidden agent that an older app stopped are added turned off",
    archivistRoutines.length === 2 && archivistRoutines.every((item) => !item.active),
    JSON.stringify(archivistRoutines.map((item) => ({ name: item.name, active: item.active }))),
  );
  const newHooked = (
    await runCauseEffect(target.events.listRoutines({ owner: { kind: "agent", id: newWriter.id } }))
  ).find((item) => item.name === "Breaking news");
  pass(
    "the webhook routine moves with its event type and a new address",
    newHooked?.trigger.kind === "webhook" &&
      newHooked.trigger.eventType === "news.breaking" &&
      hooked.routine.trigger.kind === "webhook" &&
      newHooked.trigger.url !== hooked.routine.trigger.url,
  );
  pass(
    "the user is told about the new webhook address",
    result.warnings.some((warning) => warning.includes("Breaking news") && warning.includes("webhook")),
  );
  const newRoutineId = target.agents.listRoutines(newWriter.id).find((item) => item.name === routine.name)?.id;
  pass(
    "canvas places point to the new routines and agent",
    JSON.stringify(target.positions.get(newWriter.id)) ===
      JSON.stringify([
        { nodeKey: `routine:${newRoutineId}`, x: 120, y: 40 },
        { nodeKey: `routine:${newHooked?.id}`, x: 320, y: 40 },
        { nodeKey: `agent:${newEditor.id}`, x: 520, y: 40 },
      ]),
    JSON.stringify(target.positions.get(newWriter.id)),
  );
  pass("a restriction moves: Computer Use off", newEditor.computerUse === false);
  pass("a permission does not move: Local scripts stay off", newEditor.allowAutomation !== true);
  pass(
    "the user is told to turn Local scripts on again",
    result.warnings.some((warning) => warning.includes("Local scripts")),
  );
  pass(
    "the pin and the notification level move",
    target.pins.has(newWriter.id) && target.levels.get(newWriter.id) === "needs-me",
  );
  pass("the owner's folder pin moves", target.folderPins.has(newEditor.id) && !target.folderPins.has(newWriter.id));
  pass("an approval choice that restricts moves", target.approvals.get(newEditor.id) === false);
  pass(
    "no approval warning when this computer already allows the agent",
    !result.warnings.some((warning) => warning.startsWith("Writer:") && warning.includes("always allowed")),
  );
  pass(
    "API key names are listed",
    result.warnings.some((warning) => warning.includes("WEATHER_API_KEY")),
  );

  const channels = target.agents.channels.store.ids().map((id) => target.agents.channels.store.get(id));
  const newChannel = channels.find((item) => item.name === "Newsroom");
  pass("the channel moves", newChannel !== undefined);
  const newLongDesk = channels.find((item) => item.name === "Long desk");
  pass(
    "a channel with long stored instructions moves with the first 2,000 characters and a warning",
    newLongDesk?.instructions.length === 2_000 &&
      exported.warnings.some((warning) => warning.startsWith("Long desk:") && warning.includes("2000")),
    JSON.stringify({ length: newLongDesk?.instructions.length, warnings: exported.warnings }),
  );
  pass(
    "a workflow with a step that this OpenBot cannot read stays out of the file, and the user is told",
    !(manifest.settings?.workflows ?? []).some((workflow) => workflow.title === "Broken row") &&
      exported.warnings.some((warning) => warning.startsWith("Broken row is not imported.")),
    JSON.stringify(exported.warnings),
  );
  assert.ok(newChannel);
  pass(
    "channel members and lead are the new agents",
    newChannel.members.length === 2 &&
      newChannel.members.every((member) => [newWriter.id, newEditor.id].includes(member.agentId)) &&
      newChannel.leadAgentId === newEditor.id,
  );
  pass("channel settings move", newChannel.isolated === true && newChannel.icon?.name === "book");
  pass(
    "channel memory moves",
    target.agents
      .listChannelMemories(newChannel.id)
      .some((memory) => memory.text === "Headlines stay under ten words."),
  );
  pass(
    "channel routine moves",
    target.agents.listChannelRoutines(newChannel.id).some((item) => item.name === "Evening edition"),
  );

  const ada = target.members.get("account-ada");
  pass(
    "a member's levels and pins go to the same account on the new server",
    ada?.server === "needs-me" &&
      ada.agents.length === 1 &&
      ada.agents[0]?.agentId === newEditor.id &&
      ada.agents[0]?.level === "nothing" &&
      ada.pins.some((pin) => pin.kind === "agent" && pin.id === newWriter.id) &&
      ada.pins.some((pin) => pin.kind === "channel" && pin.id === newChannel.id) &&
      ada.folderPins.length === 1 &&
      ada.folderPins[0]?.kind === "agent" &&
      ada.folderPins[0]?.id === newEditor.id,
    JSON.stringify(ada),
  );
  pass("a member who is not on the new server gets nothing", !target.members.has("account-bob"));
  const newChannelMessages = target.agents.channels.store.messages(newChannel.id);
  const copiedReply = (entry: ChannelMessage) =>
    newChannelMessages.find(({ message }) => message.text === entry.message.text);
  const copiedReplyTarget = copiedReply(directedTarget);
  const copiedRequest = copiedReply(directedRequest);
  const copiedAnswer = copiedReply(directedAnswer);
  const copiedOrphan = copiedReply(orphanedAnswer);
  const copiedCommentary = copiedReply(legacyCommentary);
  const copiedAmbiguous = copiedReply(ambiguousCommentary);
  const copiedLateCommentary = copiedReply(lateCommentary);
  assert.ok(
    copiedReplyTarget &&
      copiedRequest &&
      copiedAnswer &&
      copiedOrphan &&
      copiedCommentary &&
      copiedAmbiguous &&
      copiedLateCommentary,
  );
  const channelHooks = target.agents.channels.hooks;
  const originalChannelHooks = {
    remotePerson: channelHooks.remotePerson,
    remotePersonActive: channelHooks.remotePersonActive,
    personCanAdminister: channelHooks.personCanAdminister,
    personAgentLevel: channelHooks.personAgentLevel,
  };
  const scopedMember = "copy-member";
  const editorMember = "copy-editor-member";
  const allAgentsMember = "copy-all-agents-member";
  const remotePerson = (id: string) => [scopedMember, editorMember, allAgentsMember].includes(id);
  Object.assign(channelHooks, {
    remotePerson,
    remotePersonActive: remotePerson,
    personCanAdminister: () => false,
    personAgentLevel: (id: string, agentId: string) =>
      (id === scopedMember && agentId === newEditor.id) || (id === editorMember && agentId === newWriter.id)
        ? "none"
        : "chat",
  });
  const commentaryAttachment = copiedCommentary.message.attachments?.[0];
  assert.ok(commentaryAttachment);
  const readCommentaryFile = (id: string) =>
    target.agents.channels.readCrossChannelHistory(newChannel.id, { attachmentId: commentaryAttachment.id }, [id]);
  const [restrictedHistory, editorHistory, ownerHistory, allAgentsHistory, blockedFile, allowedFile] =
    await runCauseEffect(
      Effect.all([
        target.agents.channels.readCrossChannelHistory(newChannel.id, {}, [scopedMember]),
        target.agents.channels.readCrossChannelHistory(newChannel.id, {}, [editorMember]),
        target.agents.channels.readCrossChannelHistory(newChannel.id, {}, ["local"]),
        target.agents.channels.readCrossChannelHistory(newChannel.id, {}, [allAgentsMember]),
        Effect.result(readCommentaryFile(editorMember)),
        Effect.result(readCommentaryFile(allAgentsMember)),
      ]).pipe(Effect.ensuring(Effect.sync(() => Object.assign(channelHooks, originalChannelHooks)))),
    );
  pass(
    "a legacy archive recovers directed commentary across parts and hides ambiguous commentary and restricted files",
    copiedCommentary.message.replyToMessageId === copiedRequest.id &&
      "messages" in allAgentsHistory &&
      allAgentsHistory.messages.some(({ id }) => id === copiedCommentary.id) &&
      !allAgentsHistory.messages.some(({ id }) => id === copiedAmbiguous.id) &&
      "messages" in ownerHistory &&
      ownerHistory.messages.some(({ id }) => id === copiedAmbiguous.id) &&
      Result.isFailure(blockedFile) &&
      Result.isSuccess(allowedFile) &&
      "name" in allowedFile.success &&
      allowedFile.success.name === "legacy-reply-notes.txt",
  );
  pass(
    "instance import keeps directed reply links and an unresolved reply stays hidden",
    copiedRequest.id !== directedRequest.id &&
      copiedRequest.id.startsWith(CHANNEL_REPLY_ID_PREFIX) &&
      copiedRequest.message.replyToMessageId === copiedReplyTarget.id &&
      copiedAnswer.message.replyToMessageId === copiedRequest.id &&
      copiedCommentary.message.replyToMessageId === copiedRequest.id &&
      copiedLateCommentary.message.replyToMessageId === copiedRequest.id &&
      copiedOrphan.message.replyToMessageId?.startsWith(CHANNEL_REPLY_ID_PREFIX) === true &&
      "messages" in restrictedHistory &&
      !restrictedHistory.messages.some(({ id }) => [copiedRequest.id, copiedAnswer.id, copiedOrphan.id].includes(id)) &&
      "messages" in editorHistory &&
      editorHistory.messages.some(({ id }) => id === copiedReplyTarget.id) &&
      !editorHistory.messages.some(({ id }) => id === copiedCommentary.id || id === copiedLateCommentary.id) &&
      "messages" in ownerHistory &&
      ownerHistory.messages.some(({ id }) => id === copiedLateCommentary.id),
  );
  pass(
    "channel handoff visibility follows the copied recipient",
    newChannelMessages.find(({ message }) => message.text === handoffText)?.handoffRecipientAgentId === newEditor.id,
  );
  const copiedSynthetic = newChannelMessages.find(({ message }) => message.text === syntheticText);
  const copiedUnknownRecipient = newChannelMessages.find(({ message }) => message.text === unknownRecipientText);
  const copiedRouting = newChannelMessages.find(({ message }) => message.text === routingText);
  const copiedLegacy = newChannelMessages.find(({ message }) => message.text === legacyText);
  pass(
    "channel history remaps synthetic senders, all handoff recipients, and routing targets to copied agents",
    copiedSynthetic?.author.id === `agent:${newWriter.id}` &&
      copiedSynthetic.importedAgentReferencesResolved === true &&
      copiedSynthetic.handoffRecipientAgentIds?.join() === [newWriter.id, newEditor.id].join() &&
      parseChannelRoutingConversationEventItemType(copiedRouting?.message.itemType)?.agentId === newEditor.id &&
      copiedRouting?.importedAgentReferencesResolved === true,
  );
  const knowsBoth = (id: string) => id === newWriter.id || id === newEditor.id;
  pass(
    "restricted readers need all copied recipients and cannot see a handoff with an unresolved recipient",
    copiedSynthetic !== undefined &&
      !channelMessageAgentsVisible(copiedSynthetic, (id) => id === newWriter.id, true) &&
      channelMessageAgentsVisible(copiedSynthetic, knowsBoth, true) &&
      copiedUnknownRecipient?.handoffRecipientAgentIds === null &&
      copiedUnknownRecipient.importedAgentReferencesResolved === undefined &&
      !channelMessageAgentsVisible(copiedUnknownRecipient, knowsBoth, true) &&
      channelMessageAgentsVisible(copiedUnknownRecipient, knowsBoth, false),
  );
  pass(
    "copying a legacy taskless routing event does not certify its agent ID",
    copiedLegacy !== undefined &&
      copiedLegacy.importedAgentReferencesResolved === undefined &&
      parseChannelRoutingConversationEventItemType(copiedLegacy.message.itemType) === null,
  );
  const channelFile = newChannelMessages.flatMap((entry) => entry.message.attachments ?? []).at(0);
  const sourceChannelFile = sourceChannelMessages.flatMap((entry) => entry.message.attachments ?? []).at(0);
  const storedChannelFile = channelFile ? await runCauseEffect(target.mailbox.resolveAttachment(channelFile.id)) : null;
  pass(
    "the file of a channel message opens with the same bytes",
    storedChannelFile !== null &&
      channelFile?.id !== sourceChannelFile?.id &&
      sha(new Uint8Array(await readFile(storedChannelFile.path))) === sha(layoutBytes),
    JSON.stringify({ channelFile, sourceChannelFile }),
  );
  pass(
    "channel messages move in order",
    JSON.stringify(newChannelMessages.map((entry) => entry.message.text)) ===
      JSON.stringify(sourceChannelMessages.map((entry) => entry.message.text)),
    JSON.stringify(newChannelMessages.map((entry) => entry.message.text)),
  );
  pass(
    "channel authors are the new agents and the importing person",
    newChannelMessages.every((entry) =>
      entry.author.kind === "agent"
        ? [newWriter.id, newEditor.id].includes(entry.author.id)
        : entry.author.kind !== "member" || entry.author.id === "local" || entry.author.id === `agent:${newWriter.id}`,
    ),
  );
  const newSummary = target.agents.channels.store.list("local").find((item) => item.id === newChannel.id);
  pass(
    "the open views get the imported channel messages",
    published.filter((entry) => entry.channelId === newChannel.id).at(-1)?.revision ===
      target.agents.channels.store.get(newChannel.id).revision,
    JSON.stringify(published.filter((entry) => entry.channelId === newChannel.id)),
  );
  pass(
    "imported channel messages are not unread",
    newSummary !== undefined && newSummary.unreadCount === 0,
    JSON.stringify(newSummary),
  );

  const newWorkflow = target.workflows.listWithGraphs().find((item) => item.summary.title === "Paper pipeline");
  pass("the workflow moves", newWorkflow !== undefined);
  const node = (id: string) => newWorkflow?.graph.nodes.find((item) => item.id === id)?.fields;
  pass(
    "workflow steps point to the new agent and channel",
    node("write")?.agentId === newWriter.id && node("post")?.channelId === newChannel.id,
    JSON.stringify(newWorkflow?.graph.nodes.map((item) => item.fields)),
  );
  pass(
    "the workflow's messaging connections need a new link",
    ["slack", "telegram", "discord"].every((id) => node(id)?.connectionId === WORKFLOW_UNLINKED_CONNECTION),
    JSON.stringify(newWorkflow?.graph.nodes.map((item) => item.fields)),
  );
  pass(
    "the old server's channel and roles are cleared with the link",
    node("discord")?.placeId === "" && node("discord")?.roles === "",
    JSON.stringify(node("discord")),
  );
  pass(
    "an any-chat trigger and a same-as-trigger reply keep their meaning",
    node("anyChat")?.connectionId === "" && node("reply")?.connectionId === "trigger",
    JSON.stringify([node("anyChat"), node("reply")]),
  );
  const unlinkedTelegram = newWorkflow?.graph.nodes.find((item) => item.id === "telegram");
  const mention = (connectionId: string) => ({
    connectionId,
    chatName: "Team chat",
    chatId: "chat-1",
    threadKey: "chat-1",
    messageId: randomUUID(),
    authorId: "author-1",
    authorName: "Ada",
    text: "@agent hello",
    receivedAt: new Date().toISOString(),
  });
  pass(
    "a moved Telegram trigger does not start for a chat on the new server",
    unlinkedTelegram !== undefined &&
      !telegramTriggerMatches(unlinkedTelegram, mention("messaging-new")) &&
      !telegramTriggerMatches(unlinkedTelegram, mention("messaging-2")),
  );
  pass("a saved value that this OpenBot does not know moves as it is", node("slack")?.event === "message");
  const movedWorkflows = target.workflows.listWithGraphs();
  pass(
    "every moved workflow is paused",
    movedWorkflows.length > 0 && movedWorkflows.every((item) => item.summary.paused),
    JSON.stringify(movedWorkflows.map((item) => [item.summary.title, item.summary.paused])),
  );
  pass(
    "the user is told that the moved workflows are paused",
    result.warnings.some((warning) => warning.includes("workflows are paused")),
  );
  const newer = movedWorkflows.find((item) => item.summary.title === "Newer steps");
  const future = newer?.graph.nodes.find((item) => item.id === "future");
  pass(
    "a step from a newer OpenBot is kept as a locked note with its settings",
    future?.kind === "note" &&
      future.locked === true &&
      future.fields.text === "Hologram" &&
      future.fields.depth === 3 &&
      JSON.stringify(newer?.graph.edges.map((edge) => edge.id)) === JSON.stringify(["kept"]),
    JSON.stringify({ graph: newer?.graph, warnings: result.warnings }),
  );
  pass(
    "the user is told which workflows need a newer OpenBot, and only a workflow with locked notes is told about notes",
    result.warnings.some((warning) => warning.startsWith("Newer steps:") && warning.includes("locked notes")) &&
      result.warnings.some((warning) => warning.startsWith("Paper pipeline:") && warning.includes("newer version")) &&
      !result.warnings.some((warning) => warning.startsWith("Paper pipeline:") && warning.includes("locked notes")),
    JSON.stringify(result.warnings),
  );
  const linked = movedWorkflows.find((item) => item.summary.title === "Linked media");
  const linkedNode = (id: string) => linked?.graph.nodes.find((item) => item.id === id)?.fields;
  pass(
    "a step that uses the connection of its trigger keeps it, and a file id from the file is cleared",
    linkedNode("reply")?.connectionId === "trigger" &&
      linkedNode("reply")?.placeId === "trigger" &&
      linkedNode("pic")?.fileId === "" &&
      linkedNode("clip")?.firstFrame === "pic",
    JSON.stringify(linked?.graph.nodes.map((item) => item.fields)),
  );
  pass(
    "a workflow over the size limit is not created and the user is told",
    !movedWorkflows.some((item) => item.summary.title === "Huge notes") &&
      result.warnings.some((warning) => warning.startsWith("Huge notes is not imported.")),
    JSON.stringify(result.warnings),
  );
  pass(
    "the user is told to make the webhook address and choose the connection again",
    result.warnings.some((warning) => warning.startsWith("Paper pipeline:") && warning.includes("webhook")) &&
      result.warnings.some((warning) => warning.startsWith("Paper pipeline:") && warning.includes("connection")),
  );

  const page = await runCauseEffect(target.agents.readConversationPageFor(newWriter.id, "local"));
  const texts = (messages: readonly { text: string }[]) => messages.map((message) => message.text);
  const sourcePage = await runCauseEffect(source.agents.readConversationPageFor(writer.id, "local"));
  pass(
    "the chat shows the same messages in order",
    JSON.stringify(texts(page.messages)) === JSON.stringify(texts(sourcePage.messages)),
    JSON.stringify({ source: texts(sourcePage.messages), target: texts(page.messages) }),
  );
  pass("the imported chat is not unread", page.readState?.unreadCount === 0, JSON.stringify(page.readState ?? null));
  const sourcePreview = source.agents.listAgents().find((agent) => agent.id === writer.id)?.preview;
  const targetPreview = target.agents.listAgents().find((agent) => agent.id === newWriter.id)?.preview;
  pass(
    "the sidebar shows the same last message",
    Boolean(sourcePreview) && targetPreview === sourcePreview,
    JSON.stringify({ source: sourcePreview, target: targetPreview }),
  );
  const imported = page.messages.find((message) => message.attachments?.length);
  const attachment = imported?.attachments?.[0];
  assert.ok(attachment, "The imported message has no file.");
  const stored = await runCauseEffect(target.mailbox.resolveAttachment(attachment.id));
  pass(
    "the file of the message opens with the same bytes",
    stored !== null && sha(new Uint8Array(await readFile(stored.path))) === sha(noteBytes),
  );
  const targetThreads = target.agents.readTransferHistory(newWriter.id);
  const side = targetThreads.find((thread) => !thread.main);
  pass("the side thread moves", side !== undefined && side.messages.length > 0);
  pass(
    "the side thread is in the side-thread list",
    target.agents.listTasks(newWriter.id).tasks.some((task) => task.title === side?.title),
  );
  pass(
    "the imported chat has the import event",
    newWriter.threadId !== null && target.database.threadHasEvent(newWriter.threadId, HISTORY_IMPORTED_EVENT),
  );

  const before = codexLog().length;
  await runCauseEffect(target.agents.sendMessage({ agentId: newWriter.id, text: "Where is the notebook?" }));
  await idle(target.agents, newWriter.id);
  const started = codexLog()
    .slice(before)
    .map((entry) => JSON.stringify(entry.params));
  pass(
    "the first turn of the imported agent gets the imported history",
    started.some((params) => params.includes(HISTORY_MARK)),
  );

  const copyFile = join(root, "copy.zip");
  await runCauseEffect(
    source.transfer.exportTo(copyFile, { agentIds: [writer.id, editor.id], includeFiles: true, includeSettings: true }),
  );
  const exportedCopy = new Uint8Array(await readFile(copyFile));
  const localCopyFile = join(root, "copy-local.zip");
  const localExport = await runCauseEffect(
    source.transfer.prepareExport(
      { agentIds: [writer.id, editor.id], includeFiles: true, includeSettings: true },
      undefined,
      undefined,
      { sharedSkills: false },
    ),
  );
  await runCauseEffect(localExport.write(localCopyFile));
  pass(
    "this computer's copy export has no shared skills",
    !Object.keys(unzipSync(new Uint8Array(await readFile(localCopyFile)))).some((name) =>
      name.startsWith("library/"),
    ) && Object.keys(unzipSync(exportedCopy)).some((name) => name.startsWith("library/")),
  );
  const phoneUpload = copiedTransferUpload({
    name: "copy.zip",
    mimeType: "application/zip",
    base64: Buffer.from(exportedCopy).toString("base64"),
  });
  assert.ok(phoneUpload, "The mobile copy could not read the file.");
  const phoneFile = join(root, "copy-on-phone.zip");
  await writeFile(phoneFile, Buffer.from(phoneUpload.base64, "base64"));
  await runCauseEffect(source.transfer.keepCopiedSettings(copyFile));
  const copiedBytes = new Uint8Array(await readFile(copyFile));
  pass("desktop and mobile make the same copy", sha(copiedBytes) === sha(new Uint8Array(await readFile(phoneFile))));
  pass("the copy does not copy the files again", copiedBytes.length < exportedCopy.length + 64 * 1024);
  const copyEntries = unzipSync(copiedBytes);
  const copyManifest: {
    settings: {
      mcpServers: unknown[];
      customProviders: unknown[];
      customAgents: unknown[];
      sidebarSections: unknown[];
      workflows?: { title: string }[];
      routineFlowPositions?: unknown[];
    } | null;
    sharedSkills?: unknown;
  } = JSON.parse(new TextDecoder().decode(copyEntries[INSTANCE_TRANSFER_MANIFEST]));
  pass(
    "the copy keeps only the workflows and routine canvas of the copied agents and their channel",
    JSON.stringify(copyManifest.settings?.workflows?.map((workflow) => workflow.title).sort()) ===
      JSON.stringify(["Channel digest", "Paper pipeline"]) &&
      (copyManifest.settings?.routineFlowPositions?.length ?? 0) > 0 &&
      copyManifest.settings?.mcpServers.length === 0 &&
      copyManifest.settings.customProviders.length === 0 &&
      copyManifest.settings.customAgents.length === 0 &&
      copyManifest.settings.sidebarSections.length === 0,
    JSON.stringify(copyManifest.settings),
  );
  pass(
    "the copy leaves the shared skills out",
    copyManifest.sharedSkills === undefined && !Object.keys(copyEntries).some((name) => name.startsWith("library/")),
  );
  for (const [label, destination, path] of [
    ["desktop", copied, copyFile],
    ["mobile", copiedOnPhone, phoneFile],
  ] as const) {
    const copyPreview = await runCauseEffect(destination.transfer.stage(path));
    await runCauseEffect(
      destination.transfer.apply({
        token: copyPreview.token,
        keys: copyPreview.agents.map((agent) => agent.key),
        includeSettings: true,
      }),
    );
    const copiedWriter = destination.agents.listAgents().find((agent) => agent.name === "Writer");
    assert.ok(copiedWriter, `The ${label} copy has no Writer.`);
    pass(
      `${label} copy: the routines arrive`,
      destination.agents.listRoutines(copiedWriter.id).some((item) => item.name === "Morning notes"),
    );
    const copiedWorkflows = destination.workflows.listWithGraphs();
    const paper = copiedWorkflows.find((item) => item.summary.title === "Paper pipeline");
    pass(
      `${label} copy: the workflows of the copied agents and their channel arrive`,
      JSON.stringify(copiedWorkflows.map((item) => item.summary.title).sort()) ===
        JSON.stringify(["Channel digest", "Paper pipeline"]) &&
        paper?.graph.nodes.find((item) => item.id === "write")?.fields.agentId === copiedWriter.id,
      JSON.stringify(copiedWorkflows.map((item) => item.summary.title)),
    );
    pass(
      `${label} copy: the places on the routine canvas arrive`,
      (destination.positions.get(copiedWriter.id)?.length ?? 0) > 0,
    );
    pass(`${label} copy: no shared skill is added`, (await runCauseEffect(destination.library.list())).length === 0);
  }

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `${JSON.stringify({ passed: report.passed, checks: report.checks.length, error: report.error }, null, 2)}\n`,
  );
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
  process.exit();
}
