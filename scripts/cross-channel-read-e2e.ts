import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  type Channel,
  type ChannelMessage,
  channelRoutingConversationEventItemType,
  type EventJsonValue,
} from "@openbot/contracts/ipc";
import { CHANNEL_PAGE_TASKS_CAPABILITY, CHANNEL_TASK_WAITS_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { channelFailure } from "../src/backend/channel-effects";
import { CHANNEL_REPLY_ID_PREFIX, channelReplyExpectedResult } from "../src/backend/channel-replies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/cross-channel-read-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-cross-channel-read-"));
const userData = join(root, "user-data");
const profileRoot = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const planFile = join(root, "plan.json");

process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(profileRoot, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const { CrossChannelReadPreferenceStore } = await import("../src/main/cross-channel-read-preference-store");
const {
  channelAgentVisibility,
  channelAttachmentVisible,
  channelMessageVisibility,
  channelReadPage,
  visiblePeerChannels,
} = await import("../src/main/team-api/route-channels");

const PERSON = { id: "local", name: "Alex" };
const MEMBER = { id: "member-remote", name: "Sam" };
const OTHER_MEMBER = { id: "member-other", name: "Taylor" };
const ADMIN = { id: "member-admin", name: "Casey" };
const preferencePath = join(userData, "cross-channel-read.json");
let preference = new CrossChannelReadPreferenceStore(preferencePath);

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const PLAN = ${JSON.stringify(planFile)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callTool = (threadId, turnId, step, plan) => {
  const call = plan[step];
  if (!call) return finish(threadId, turnId);
  const id = "tool-" + turnId + "-" + step;
  waiting.set(id, { threadId, turnId, step, plan, next: call.nextStep });
  return write({
    id,
    method: "item/tool/call",
    params: {
      threadId,
      turnId,
      callId: "call-" + turnId + "-" + step,
      namespace: "openbot",
      tool: "tool_call",
      arguments: { name: "openbot." + call.tool, arguments: call.args },
    },
  });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-sol", displayName: "GPT-6 Sol" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const plan = JSON.parse(readFileSync(PLAN, "utf8"));
      const completed = existsSync(LOG) ? readFileSync(LOG, "utf8") : "";
      const step = [...text.matchAll(/CROSS-CHANNEL-STEP:([a-z0-9-]+)/g)]
        .map((match) => match[1])
        .findLast((name) => plan[name] && !completed.includes(JSON.stringify({ step: name }).slice(0, -1) + ","));
      if (step && plan[step].useHandoffOffset) {
        const pointer = /Call channel_history with messageId "([^"]+)" and offset (\\d+)/.exec(text);
        if (pointer) plan[step].args = { messageId: pointer[1], offset: Number(pointer[2]) };
      }
      if (step && plan[step].hold) return;
      if (step && plan[step].selfStart) {
        finish(params.threadId, turnId);
        const ownTurnId = "turn-" + process.pid + "-" + (++turns);
        write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: ownTurnId }, unprompted: true } });
        return callTool(params.threadId, ownTurnId, step, plan);
      }
      return step
        ? callTool(params.threadId, turnId, step, plan)
        : finish(params.threadId, turnId);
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
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        appendFileSync(LOG, JSON.stringify({ step: turn.step, result: message.result ?? null, error: message.error ?? null }) + "\\n");
        if (turn.next) callTool(turn.threadId, turn.turnId, turn.next, turn.plan);
        else finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolLog {
  step: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: { message: string } | null;
}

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const report: {
  calls: { step: string; success: boolean }[];
  checks: string[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

const historyPage = z.object({
  channel: z.object({ id: z.string(), instructions: z.string(), archived: z.boolean() }),
  messages: z.array(
    z.object({
      id: z.string(),
      author: z.object({ id: z.string(), name: z.string() }),
      message: z.object({ text: z.string() }),
    }),
  ),
  memories: z.array(z.object({ id: z.string(), text: z.string() })),
  tasks: z.array(z.unknown()),
  cutMessages: z.array(z.object({ messageId: z.string(), totalCharacters: z.number() })),
  olderCursor: z.number().nullable(),
  untrustedData: z.string(),
  memoriesOmittedReason: z.string().optional(),
});
const messagePart = z.object({
  messageId: z.string(),
  text: z.string(),
  offset: z.number(),
  nextOffset: z.number().nullable(),
  totalCharacters: z.number(),
});
const attachmentFile = z.object({ path: z.string(), mimeType: z.string(), name: z.string() });
const listedChannels = z.object({ channels: z.array(z.object({ id: z.string() })) });
const startedTask = z.object({ taskId: z.string() });

function check(name: string, condition: boolean) {
  assert.ok(condition, name);
  report.checks.push(name);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(planFile, "{}");
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, profileRoot, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let hiddenAgentId = "";
let otherHiddenAgentId = "";
const revoked = new Set<string>();
const remotePerson = (personId: string) => [MEMBER.id, OTHER_MEMBER.id, ADMIN.id].includes(personId);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  crossChannelReadEnabled: () => preference.get().enabled,
  channelRemotePerson: remotePerson,
  channelRemotePersonActive: (personId) => !revoked.has(personId),
  channelPersonAgentLevel: (personId, agentId) =>
    revoked.has(personId) ||
    ((personId === MEMBER.id || personId === ADMIN.id) && agentId === hiddenAgentId) ||
    (personId === OTHER_MEMBER.id && agentId === otherHiddenAgentId)
      ? "none"
      : "chat",
  personCanAdminister: (personId) => personId === PERSON.id || personId === ADMIN.id,
  approvalAutomation: {
    autoApproves: () => true,
    set: () => Effect.succeed({ defaultAutoApprove: true, autoApproveOverrides: {} }),
  },
});
const channels = agents.channels;
const startedAgents: string[] = [];
agents.on("event", (event: AgentEvent) => {
  if (event.type === "turn-started") startedAgents.push(event.agentId);
});

function idle(agentId: string) {
  return waitFor("the agent to finish", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

function idleChannel(channelId: string) {
  return waitFor("the channel tasks to finish", () =>
    channels.store.tasks(channelId).every((task) => !["queued", "running", "waiting"].includes(task.state)),
  );
}

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: `${name} helps with tests.`,
      avatarSeed: name.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(agent.id);
  return agent;
}

function createChannel(name: string, instructions: string, members: string[], isolated = false) {
  return runCauseEffect(
    channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId: randomUUID(),
        draft: {
          name,
          title: "",
          instructions,
          members: members.map((agentId) => ({ agentId })),
          leadAgentId: members[0] ?? null,
          isolated,
        },
      },
      PERSON,
    ),
  );
}

async function addMessage(
  channel: Channel,
  author: ChannelMessage["author"],
  text: string,
  options: {
    file?: { name: string; text: string };
    itemType?: string;
    importedAgentReferencesResolved?: true;
    handoffRecipientAgentId?: string;
    createdAt?: string;
  } = {},
) {
  const { file, itemType } = options;
  const id = randomUUID();
  const sourcePath = file ? join(root, file.name) : null;
  if (file && sourcePath) await writeFile(sourcePath, file.text);
  const committed = sourcePath
    ? await runCauseEffect(
        mailbox.commitChannelAttachments({
          channelId: channel.id,
          messageId: id,
          text,
          draftIds: [],
          sourcePaths: [sourcePath],
        }),
      )
    : null;
  const message: ChannelMessage = {
    id,
    channelId: channel.id,
    sequence: 0,
    author,
    taskId: null,
    superseded: false,
    ...(options.importedAgentReferencesResolved ? { importedAgentReferencesResolved: true } : {}),
    ...(options.handoffRecipientAgentId ? { handoffRecipientAgentId: options.handoffRecipientAgentId } : {}),
    message: {
      id,
      author: itemType ? "system" : author.kind === "member" ? "user" : "assistant",
      text: committed?.text ?? text,
      createdAt: options.createdAt ?? new Date().toISOString(),
      status: "completed",
      ...(itemType ? { itemType, source: "system" } : {}),
      ...(committed ? { attachments: committed.attachments } : {}),
    },
  };
  channels.store.captureMessage(channels.store.get(channel.id), message);
  if (committed) await runCauseEffect(committed.accept);
  return message;
}

function sendChannel(
  channelId: string,
  agentId: string | null,
  text: string,
  sender: typeof PERSON,
  replyToMessageId: string | null = null,
  attachmentDraftIds: string[] = [],
) {
  return runCauseEffect(
    channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId: agentId,
        replyToMessageId,
        attachmentDraftIds,
      },
      sender,
    ),
  );
}

function channelTaskAction(
  channelId: string,
  taskId: string,
  type: "stop" | "resume" | "reassign",
  sender: typeof PERSON,
  recipientAgentId: string | null = null,
) {
  return runCauseEffect(
    channels.command({ type, operationId: randomUUID(), channelId, taskId, recipientAgentId }, sender),
  );
}

interface ToolCall {
  tool: string;
  args: Record<string, EventJsonValue>;
  nextStep?: string;
  selfStart?: true;
  useHandoffOffset?: true;
  hold?: true;
  expectRpcError?: true;
}

type CallSource =
  | { kind: "direct"; sender?: typeof PERSON }
  | { kind: "side"; taskId?: string }
  | { kind: "channel"; channelId: string; sender?: typeof PERSON; replyToMessageId?: string }
  | { kind: "external"; connectionId: string }
  | { kind: "handoff"; external?: true };

const readHistory = (args: ToolCall["args"] = {}): ToolCall => ({ tool: "channel_history", args });
const stepText = (step: string) => `CROSS-CHANNEL-STEP:${step}`;

function createAgentForStep(name: string, step: string): ToolCall {
  return {
    tool: "create_agent",
    args: { name, description: "Reads channel history for this test.", initialMessage: stepText(step) },
  };
}

function writePlan(plan: Record<string, ToolCall>) {
  return writeFile(planFile, JSON.stringify(plan));
}

async function queueUserDelivery(agentId: string, sender: typeof PERSON) {
  const {
    deliveries: [delivery],
  } = await runCauseEffect(
    mailbox.enqueue({
      sender: { kind: "user" },
      senderMember: sender,
      recipientAgentIds: [agentId],
      text: "Original request.",
    }),
  );
  assert.ok(delivery);
  return delivery.id;
}

async function recordCompletedUserDelivery(agentId: string, turnId: string, sender: typeof PERSON) {
  const deliveryId = await queueUserDelivery(agentId, sender);
  await runCauseEffect(mailbox.markStarting(deliveryId));
  await runCauseEffect(mailbox.markRunning(deliveryId, turnId));
  await runCauseEffect(mailbox.markTerminal(deliveryId, "completed"));
}

async function resultForStep(step: string, expectRpcError = false) {
  const entry = await waitFor(`the ${step} tool result`, () => toolLogs().find((item) => item.step === step));
  const result = entry.result
    ? { success: entry.result.success, text: entry.result.contentItems.map((item) => item.text).join("\n") }
    : { success: false, text: entry.error?.message ?? "" };
  assert.ok(
    entry.result || (expectRpcError && entry.error),
    `The ${step} tool call failed before it reached its handler.`,
  );
  report.calls.push({ step, success: result.success });
  return result;
}

async function invoke(
  step: string,
  agentId: string,
  call: ToolCall,
  source: CallSource = { kind: "direct" },
  related: Record<string, ToolCall> = {},
) {
  await writePlan({ [step]: call, ...related });
  const text = stepText(step);
  let taskId: string | undefined;
  let linkId: string | undefined;
  if (source.kind === "channel") {
    await sendChannel(source.channelId, agentId, text, source.sender ?? PERSON, source.replyToMessageId);
  } else if (source.kind === "side") {
    if (source.taskId) {
      taskId = source.taskId;
      await runCauseEffect(agents.sendMessage({ agentId, taskId, text }, PERSON));
    } else {
      const task = await runCauseEffect(agents.startTask({ agentId, text }, PERSON));
      taskId = task.id;
    }
  } else if (source.kind === "external") {
    const delivery = await runCauseEffect(
      agents.messaging.receive({
        connectionId: source.connectionId,
        agentId,
        platformChannelId: "channel-e2e",
        threadKey: "channel-e2e",
        isDirect: false,
        title: "Cross-channel read E2E",
        text,
        sourcePaths: [],
        origin: { authorId: "author-e2e", authorName: "Sam", platformMessageId: step },
        idempotencyKey: `messaging:${source.connectionId}:${step}`,
      }),
    );
    assert.equal(delivery.status, "queued");
    linkId = delivery.link.linkId;
  } else if (source.kind === "handoff") {
    await runCauseEffect(
      agents.enqueueRoutineHandoff({
        run: {
          id: randomUUID(),
          routineId: "workflow-test",
          routineName: "Workflow test",
          scheduledFor: new Date().toISOString(),
        },
        agentId,
        text,
        idempotencyKey: `workflow-step:${step}`,
        ...(source.external ? { taskRequestOrigin: "external-chat" } : {}),
      }),
    );
  } else {
    await runCauseEffect(agents.sendMessage({ agentId, text }, source.sender ?? PERSON));
  }
  const result = await resultForStep(step, call.expectRpcError);
  if (source.kind === "channel") {
    await idleChannel(source.channelId);
  } else if (linkId) {
    await waitFor(
      `the ${step} external message to finish`,
      () => mailbox.unresolvedMessagingDeliveries(linkId).length === 0,
    );
  } else if (taskId) {
    const id = taskId;
    await waitFor(`the ${step} side thread turn to finish`, () => agents.readTask(agentId, id).activeTurnId === null);
  } else {
    await idle(agentId);
  }
  return { ...result, taskId };
}

function payload<T>(result: { success: boolean; text: string }, schema: z.ZodType<T>): T {
  assert.ok(result.success, result.text);
  return schema.parse(JSON.parse(result.text));
}

async function reloadPreference(enabled: boolean) {
  preference = new CrossChannelReadPreferenceStore(preferencePath);
  await runCauseEffect(preference.load());
  assert.equal(preference.get().enabled, enabled);
}

try {
  await runCauseEffect(preference.load());
  check("The setting is off by default", !preference.get().enabled);
  await runCauseEffect(agents.initialize());
  const reader = await createAgent("Reader");
  const targetAgent = await createAgent("Target");
  const hiddenAgent = await createAgent("Hidden");
  const otherHiddenAgent = await createAgent("Private");
  hiddenAgentId = hiddenAgent.id;
  otherHiddenAgentId = otherHiddenAgent.id;
  const source = await createChannel("Source", "Source instructions.", [reader.id, hiddenAgent.id]);
  const target = await createChannel("Target notes", "Check the release checklist.", [targetAgent.id, hiddenAgent.id]);
  const archived = await createChannel("Archived notes", "Archive instructions.", [targetAgent.id]);
  const isolated = await createChannel("Isolated notes", "Isolation instructions.", [targetAgent.id], true);
  const hidden = await createChannel("Restricted notes", "Restricted channel instructions.", [hiddenAgent.id]);
  const channelSource = { kind: "channel" as const, channelId: source.id };
  const personAuthor = { kind: "member" as const, ...PERSON };
  const targetAuthor = { kind: "agent" as const, id: targetAgent.id, name: targetAgent.name };
  const hiddenAuthor = { kind: "agent" as const, id: hiddenAgent.id, name: hiddenAgent.name };
  const otherHiddenAuthor = { kind: "agent" as const, id: otherHiddenAgent.id, name: otherHiddenAgent.name };
  const sourceMessage = await addMessage(source, personAuthor, "Source history fixture.");
  const visibleFile = { name: "release-notes.txt", text: "Visible release attachment fixture." };
  const visible = await addMessage(target, targetAuthor, "Visible release history fixture.", { file: visibleFile });
  const hiddenFile = { name: "restricted-notes.txt", text: "Restricted release attachment fixture." };
  const hiddenInTarget = await addMessage(target, hiddenAuthor, "Restricted target history fixture.", {
    file: hiddenFile,
  });
  const visibleAttachmentId = visible.message.attachments?.[0]?.id;
  const hiddenTargetAttachmentId = hiddenInTarget.message.attachments?.[0]?.id;
  assert.ok(visibleAttachmentId && hiddenTargetAttachmentId);
  const longText = `Long message head. ${"Release checklist notes. ".repeat(1_800)} Long message tail.`;
  const long = await addMessage(target, personAuthor, longText);
  const archivedMessage = await addMessage(archived, personAuthor, "Archived history fixture.");
  const isolatedMessage = await addMessage(isolated, personAuthor, "Isolated history fixture.");
  const memory = channels.memories.createManual(target.id, "The release window is Tuesday.");
  const isolatedMemory = channels.memories.createManual(isolated.id, "The isolated release window is Thursday.");
  await runCauseEffect(
    channels.command({ type: "archive", operationId: randomUUID(), channelId: archived.id }, PERSON),
  );
  const startsBefore = startedAgents.length;
  const targetStates = [target, archived, isolated, hidden].map(({ id }) => ({
    id,
    revision: channels.store.get(id).revision,
    tasks: channels.store.tasks(id).length,
  }));

  const directOff = await invoke("off-direct", reader.id, readHistory({ channelId: target.id }));
  check("Direct chat cannot read another channel while the setting is off", !directOff.success);
  const sideOff = await invoke("off-side", reader.id, readHistory({ channelId: target.id }), { kind: "side" });
  check("A side thread cannot read another channel while the setting is off", !sideOff.success);
  assert.ok(sideOff.taskId);
  const otherOff = await invoke("off-channel", reader.id, readHistory({ channelId: target.id }), channelSource);
  check("A channel task cannot read another channel while the setting is off", !otherOff.success);
  for (const [step, args] of [
    ["off-current-default", {}],
    ["off-current-explicit", { channelId: source.id }],
  ] satisfies [string, ToolCall["args"]][]) {
    const result = await invoke(step, reader.id, readHistory(args), channelSource);
    check(
      "A channel task can read its own channel while the setting is off",
      result.success && result.text.includes(sourceMessage.id),
    );
  }

  await runCauseEffect(preference.set({ enabled: true }));
  await reloadPreference(true);
  check("The enabled setting survives reload", preference.get().enabled);
  const noTarget = await invoke("on-no-target", reader.id, readHistory());
  check("Direct chat must specify a target channel", !noTarget.success && noTarget.text.includes("channelId"));
  const listed = payload(await invoke("list-channels", reader.id, { tool: "list_channels", args: {} }), listedChannels);
  check(
    "The agent can find the target by channel ID",
    listed.channels.some(({ id }) => id === target.id),
  );
  for (const [step, callSource] of [
    ["on-direct", { kind: "direct" }],
    ["on-side", { kind: "side", taskId: sideOff.taskId }],
    ["on-channel", channelSource],
  ] satisfies [string, CallSource][]) {
    const result = await invoke(step, reader.id, readHistory({ channelId: target.id }), callSource);
    const page = payload(result, historyPage);
    check(
      `${step} reads the channel instructions, messages, and saved memory`,
      page.channel.id === target.id &&
        page.channel.instructions === target.instructions &&
        page.messages.some(({ id, message }) => id === visible.id && message.text === visible.message.text) &&
        page.memories.some(({ id, text }) => id === memory.id && text === memory.text) &&
        page.cutMessages.some(
          ({ messageId, totalCharacters }) => messageId === long.id && totalCharacters === longText.length,
        ) &&
        page.untrustedData.length > 0,
    );
  }

  const senderChannel = await createChannel("Message senders", "", [targetAgent.id]);
  const namedSender = { kind: "member" as const, id: MEMBER.id, name: "Sam\nLee" };
  const emailSender = { kind: "member" as const, id: OTHER_MEMBER.id, name: "name@example.com" };
  const namedMessage = await addMessage(senderChannel, namedSender, "First status.");
  const emailMessage = await addMessage(senderChannel, emailSender, "Second status.");
  const senderHistory = await invoke("person-senders", reader.id, readHistory({ channelId: senderChannel.id }));
  const senderMessages = payload(senderHistory, historyPage).messages;
  check(
    "History names people by display name and member ID without showing an email address",
    senderMessages.some(
      ({ id, author }) => id === namedMessage.id && author.id === MEMBER.id && author.name === "Sam Lee",
    ) &&
      senderMessages.some(({ id, author }) => id === emailMessage.id && author.id === OTHER_MEMBER.id) &&
      !senderHistory.text.includes(emailSender.name),
  );

  const offset = 18_000;
  const part = payload(
    await invoke("long-message", reader.id, readHistory({ channelId: target.id, messageId: long.id, offset })),
    messagePart,
  );
  check(
    "A long message can be read by ID and offset",
    part.messageId === long.id &&
      part.offset === offset &&
      part.totalCharacters === longText.length &&
      part.nextOffset !== null &&
      part.nextOffset > offset &&
      part.text === longText.slice(offset, part.nextOffset),
  );
  const storedLong = channels.store.message(target.id, long.id);
  assert.ok(storedLong);
  const older = payload(
    await invoke("older-page", reader.id, readHistory({ channelId: target.id, beforeSequence: storedLong.sequence })),
    historyPage,
  );
  check(
    "A page cursor reads only earlier messages",
    older.messages.some(({ id }) => id === visible.id) && !older.messages.some(({ id }) => id === long.id),
  );
  const file = payload(
    await invoke("attachment", reader.id, readHistory({ channelId: target.id, attachmentId: visibleAttachmentId })),
    attachmentFile,
  );
  check(
    "An attachment ID resolves to the stored file",
    file.name === visibleFile.name &&
      file.mimeType === "text/plain" &&
      readFileSync(file.path, "utf8") === visibleFile.text,
  );
  const archivedPage = payload(
    await invoke("archived", reader.id, readHistory({ channelId: archived.id })),
    historyPage,
  );
  check(
    "An archived channel can be read",
    archivedPage.channel.archived && archivedPage.messages.some(({ id }) => id === archivedMessage.id),
  );
  const isolatedPage = payload(
    await invoke("isolated", reader.id, readHistory({ channelId: isolated.id })),
    historyPage,
  );
  check(
    "An isolated channel returns messages and omits its saved memories",
    isolatedPage.messages.some(({ id }) => id === isolatedMessage.id) &&
      isolatedPage.memories.length === 0 &&
      Boolean(isolatedPage.memoriesOmittedReason) &&
      !JSON.stringify(isolatedPage).includes(isolatedMemory.text),
  );

  const remote = { kind: "direct" as const, sender: MEMBER };
  const hiddenChannel = await invoke("remote-hidden-channel", reader.id, readHistory({ channelId: hidden.id }), remote);
  const missingChannel = await invoke(
    "remote-unknown-channel",
    reader.id,
    readHistory({ channelId: randomUUID() }),
    remote,
  );
  check(
    "A remote member gets the same refusal for a hidden channel and an unknown channel",
    !hiddenChannel.success &&
      !missingChannel.success &&
      hiddenChannel.text === missingChannel.text &&
      !hiddenChannel.text.includes(hidden.id),
  );
  for (const retry of [
    { step: "retry-remote-actor", requesterId: MEMBER.id, refusal: missingChannel.text },
    { step: "retry-mixed-requesters", priorSender: MEMBER, refusal: missingChannel.text },
    { step: "retry-external-source", priorOrigin: "external-chat", refusal: "External chats cannot read" },
    { step: "retry-unverified-source", legacyAgent: true, refusal: "no verified requester" },
  ] as const) {
    const turnId = randomUUID();
    if (retry.priorSender) await recordCompletedUserDelivery(reader.id, turnId, retry.priorSender);
    if ("priorOrigin" in retry || "legacyAgent" in retry) {
      const input = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "agent", agentId: targetAgent.id },
          recipientAgentIds: [reader.id],
          text: "An earlier input to the failed turn.",
          ...("priorOrigin" in retry ? { taskRequestOrigin: retry.priorOrigin } : {}),
        }),
      );
      const [delivery] = input.deliveries;
      assert.ok(delivery);
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
      await runCauseEffect(mailbox.markTerminal(delivery.id, "completed"));
    }
    const input = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "user" },
        senderMember: PERSON,
        recipientAgentIds: [reader.id],
        text: stepText(retry.step),
      }),
    );
    const [delivery] = input.deliveries;
    assert.ok(delivery);
    await runCauseEffect(mailbox.markStarting(delivery.id));
    await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
    await runCauseEffect(mailbox.markTerminal(delivery.id, "failed", "Provider unavailable."));
    await writePlan({ [retry.step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(
      agents.retryTurn({ agentId: reader.id, turnId }, "requesterId" in retry ? retry.requesterId : null),
    );
    const result = await resultForStep(retry.step);
    await idle(reader.id);
    check(`${retry.step} preserves the history refusal`, !result.success && result.text.includes(retry.refusal));
  }
  const remoteMixed = await invoke("remote-mixed", reader.id, readHistory({ channelId: target.id }), remote);
  const remotePage = payload(remoteMixed, historyPage);
  check(
    "A remote member can read visible messages in a mixed channel",
    remotePage.messages.some(({ id }) => id === visible.id) &&
      !remotePage.messages.some(({ author }) => author.id === hiddenAgent.id) &&
      !remoteMixed.text.includes(hiddenInTarget.id) &&
      !remoteMixed.text.includes(hiddenTargetAttachmentId),
  );
  const hiddenPart = await invoke(
    "remote-hidden-message",
    reader.id,
    readHistory({ channelId: target.id, messageId: hiddenInTarget.id }),
    remote,
  );
  const hiddenFileResult = await invoke(
    "remote-hidden-attachment",
    reader.id,
    readHistory({ channelId: target.id, attachmentId: hiddenTargetAttachmentId }),
    remote,
  );
  check(
    "A remote member cannot use IDs to read a hidden message or its attachment",
    !hiddenPart.success && !hiddenFileResult.success,
  );
  const remoteChannelSource = { ...channelSource, sender: MEMBER };
  const remoteChannel = await invoke(
    "remote-channel-mixed",
    reader.id,
    readHistory({ channelId: target.id }),
    remoteChannelSource,
  );
  check(
    "A remote member's channel task can read visible target history",
    remoteChannel.success &&
      remoteChannel.text.includes(visible.id) &&
      !remoteChannel.text.includes(hiddenInTarget.id) &&
      !remoteChannel.text.includes(hiddenTargetAttachmentId),
  );
  const remoteOther = await invoke(
    "remote-other-channel",
    reader.id,
    readHistory({ channelId: hidden.id }),
    remoteChannelSource,
  );
  check("The remote member's active channel task also refuses a hidden target channel", !remoteOther.success);

  const connection = agents.messaging.store.ensureConnection("discord", "guild-e2e", "OpenBot E2E");
  const external = await invoke("external", reader.id, readHistory({ channelId: target.id }), {
    kind: "external",
    connectionId: connection.connectionId,
  });
  check(
    "An external chat cannot read another channel",
    !external.success && external.text.includes("External chats cannot read other OpenBot channels."),
  );
  const writeDirect = await invoke("write-direct", reader.id, {
    tool: "channel_set_instructions",
    args: { channelId: target.id, instructions: "Changed from an agent chat." },
  });
  const writeSide = await invoke(
    "write-side",
    reader.id,
    {
      tool: "channel_remember",
      args: { channelId: target.id, text: "A side thread cannot add this memory." },
    },
    { kind: "side", taskId: sideOff.taskId },
  );
  check(
    "The enabled setting gives no channel write access outside a channel task",
    !writeDirect.success && !writeSide.success,
  );
  check(
    "History reads did not start the target agents or change the target channels",
    startedAgents.slice(startsBefore).every((id) => id === reader.id) &&
      targetStates.every(
        ({ id, revision, tasks }) =>
          channels.store.get(id).revision === revision && channels.store.tasks(id).length === tasks,
      ) &&
      channels.memories.list(target.id).length === 1,
  );

  const continuation = await createChannel("Continued work", "", [reader.id, targetAgent.id]);
  const continuationSource = { kind: "channel" as const, channelId: continuation.id };
  const assignedSource = await addMessage(continuation, personAuthor, "Work to assign.");
  const assigned = payload(
    await invoke(
      "assign-local-root",
      reader.id,
      {
        tool: "channel_assign",
        args: {
          recipientAgentId: targetAgent.id,
          task: stepText("answer-local-subtask"),
          expectedResult: "A result for the local task.",
          sourceMessageIds: [assignedSource.id],
        },
      },
      continuationSource,
      { "answer-local-subtask": { tool: "channel_result", args: { text: "The assigned work is complete." } } },
    ),
    z.object({ accepted: z.literal(true), taskId: z.string() }),
  );
  const originalChild = channels.store.task(continuation.id, assigned.taskId);
  assert.ok(originalChild?.parentTaskId);
  const originalRoot = channels.store.task(continuation.id, originalChild.rootTaskId);
  const originalReply = channels.store
    .messages(continuation.id)
    .find(
      (message) => message.taskId === originalChild.id && message.message.text === "The assigned work is complete.",
    );
  assert.ok(originalRoot && originalReply);
  const continuedMixed = await invoke(
    "continue-subtask-mixed",
    targetAgent.id,
    { ...readHistory({ channelId: target.id }), nextStep: "continue-subtask-hidden" },
    { ...continuationSource, sender: MEMBER, replyToMessageId: originalReply.id },
    { "continue-subtask-hidden": readHistory({ channelId: hidden.id }) },
  );
  const continuedHidden = await resultForStep("continue-subtask-hidden");
  const firstChild = channels.store.task(continuation.id, originalChild.id);
  const firstRoot = channels.store.task(continuation.id, originalRoot.id);
  check(
    "The remote member's continuation of a local subtask has the member's read limits",
    firstChild?.revision !== originalChild.revision &&
      firstRoot?.requestMessageId === originalRoot.requestMessageId &&
      continuedMixed.success &&
      continuedMixed.text.includes(visible.id) &&
      !continuedMixed.text.includes(hiddenInTarget.id) &&
      continuedHidden.text === missingChannel.text &&
      !continuedHidden.success,
  );
  assert.ok(firstChild);

  const sharedTarget = await createChannel("Shared history", "", [reader.id, otherHiddenAgent.id, hiddenAgent.id]);
  const visibleToBoth = await addMessage(sharedTarget, personAuthor, "Both members can read this message.");
  const hiddenFromFirst = await addMessage(sharedTarget, hiddenAuthor, "The first member cannot read this message.");
  const hiddenFromSecond = await addMessage(
    sharedTarget,
    otherHiddenAuthor,
    "The second member cannot read this message.",
  );
  const sharedPage = await invoke(
    "continue-subtask-second-member",
    targetAgent.id,
    { ...readHistory({ channelId: sharedTarget.id }), nextStep: "continue-subtask-first-member-hidden" },
    { ...continuationSource, sender: OTHER_MEMBER, replyToMessageId: firstChild.requestMessageId },
    { "continue-subtask-first-member-hidden": readHistory({ channelId: hidden.id }) },
  );
  const sharedPageDenied = await resultForStep("continue-subtask-first-member-hidden");
  check(
    "A later continuation applies the read limits of both remote members",
    sharedPage.success &&
      sharedPage.text.includes(visibleToBoth.id) &&
      !sharedPage.text.includes(hiddenFromFirst.id) &&
      !sharedPage.text.includes(hiddenFromSecond.id) &&
      !sharedPageDenied.success &&
      sharedPageDenied.text === missingChannel.text,
  );

  const marker = await addMessage(
    sharedTarget,
    { kind: "agent", id: reader.id, name: reader.name },
    "Assigned to Hidden.",
    {
      itemType: channelRoutingConversationEventItemType("assigned", hiddenAgent.id),
      importedAgentReferencesResolved: true,
    },
  );
  const markerLocal = await invoke("routing-marker-local", reader.id, readHistory({ channelId: sharedTarget.id }));
  const markerRemote = await invoke(
    "routing-marker-remote",
    reader.id,
    readHistory({ channelId: sharedTarget.id }),
    remote,
  );
  const markerPart = await invoke(
    "routing-marker-part",
    reader.id,
    readHistory({ channelId: sharedTarget.id, messageId: marker.id }),
    remote,
  );
  check(
    "A routing event from a visible lead is hidden when it names an inaccessible agent",
    markerLocal.success &&
      markerLocal.text.includes(marker.id) &&
      markerRemote.success &&
      markerRemote.text.includes(visibleToBoth.id) &&
      !markerRemote.text.includes(marker.id) &&
      !markerRemote.text.includes(hiddenAgent.id) &&
      !markerPart.success,
  );

  const imported = await createChannel("Imported channel history", "", [reader.id, hiddenAgent.id]);
  const visibleImported = await addMessage(
    imported,
    { kind: "member", id: `agent:${reader.id}`, name: reader.name },
    "A remapped sender.",
    { importedAgentReferencesResolved: true, handoffRecipientAgentId: reader.id },
  );
  const visibleImportedRouting = await addMessage(
    imported,
    { kind: "agent", id: reader.id, name: reader.name },
    "A remapped target.",
    { importedAgentReferencesResolved: true, itemType: channelRoutingConversationEventItemType("assigned", reader.id) },
  );
  const hiddenImported = await addMessage(
    imported,
    { kind: "member", id: `agent:${hiddenAgent.id}`, name: hiddenAgent.name },
    "Private imported handoff.",
    { importedAgentReferencesResolved: true, file: { name: "imported-note.txt", text: "Private note fixture." } },
  );
  const missingAgentId = `agent-${randomUUID()}`;
  const staleImported = await addMessage(
    imported,
    { kind: "member", id: `agent:${missingAgentId}`, name: "Old sender" },
    "Unresolved imported sender.",
  );
  const staleImportedRouting = await addMessage(
    imported,
    { kind: "agent", id: reader.id, name: reader.name },
    "Unresolved imported target.",
    { itemType: channelRoutingConversationEventItemType("assigned", missingAgentId) },
  );
  const oldImportMatchingLiveAgent = await addMessage(
    imported,
    { kind: "member", id: `agent:${reader.id}`, name: reader.name },
    "Unverified sender from an old import.",
  );
  const excluded = [hiddenImported, staleImported, staleImportedRouting, oldImportMatchingLiveAgent];
  const memberImport = payload(
    await invoke("restricted-imported-history", reader.id, readHistory({ channelId: imported.id }), remote),
    historyPage,
  );
  const ownerImport = payload(
    await invoke("owner-imported-history", reader.id, readHistory({ channelId: imported.id })),
    historyPage,
  );
  check(
    "Restricted history includes resolved visible imports and omits hidden, stale, and unverified references",
    [visibleImported, visibleImportedRouting].every((entry) =>
      memberImport.messages.some(({ id }) => id === entry.id),
    ) &&
      excluded.every(
        (entry) =>
          !memberImport.messages.some(({ id }) => id === entry.id) &&
          ownerImport.messages.some(({ id }) => id === entry.id),
      ),
  );
  const hiddenImportedFile = hiddenImported.message.attachments?.[0];
  assert.ok(hiddenImportedFile);
  const deniedImportFile = await invoke(
    "restricted-imported-file",
    reader.id,
    readHistory({ channelId: imported.id, attachmentId: hiddenImportedFile.id }),
    remote,
  );
  const deniedImportMessage = await invoke(
    "restricted-imported-routing-message",
    reader.id,
    readHistory({ channelId: imported.id, messageId: staleImportedRouting.id }),
    remote,
  );
  check(
    "Restricted direct reads omit imported messages and their files",
    !deniedImportFile.success && !deniedImportMessage.success,
  );

  const deniedAgents = new Set([hiddenAgent.id]);
  const knownAgents = () => new Set(agents.listAgents().map(({ id }) => id));
  const canSeeAgent = channelAgentVisibility(knownAgents, deniedAgents, "member");
  const messageVisible = channelMessageVisibility(channels.store, knownAgents, deniedAgents, "member");
  const teamPage = channelReadPage(channels, imported.id, undefined, {
    capabilities: new Set(),
    hiddenAgentIds: deniedAgents,
    channelHiddenAgentIds: deniedAgents,
    messageVisible,
    canSeeAgent,
    restricted: true,
  });
  const teamSummary = visiblePeerChannels(
    channels,
    { id: MEMBER.id, role: "member" },
    deniedAgents,
    messageVisible,
  ).find(({ id }) => id === imported.id);
  check(
    "The Team channel page and preview respect imported agent visibility",
    teamSummary?.lastMessage === null &&
      teamPage.messages.some(({ id }) => id === visibleImported.id) &&
      excluded.every((entry) => !teamPage.messages.some(({ id }) => id === entry.id)),
  );

  const rerouted = await createChannel("Rerouted handoff", "", [targetAgent.id, hiddenAgent.id]);
  const originalHooks = { agents: channels.hooks.agents, generate: channels.hooks.generate };
  const backupModel = `${targetAgent.model}-backup`;
  const routingModels: string[] = [];
  const rerouteStep = "rerouted-handoff-read";
  await writePlan({ [rerouteStep]: readHistory({ channelId: hidden.id }) });
  const reroutedRead = await (async () => {
    try {
      channels.hooks.agents = () =>
        originalHooks
          .agents()
          .map((agent) =>
            agent.id === targetAgent.id && routingModels.length > 0 ? { ...agent, model: backupModel } : agent,
          );
      channels.hooks.generate = (lead, prompt, fallbacks, background) => {
        if (!prompt.includes(stepText(rerouteStep))) return originalHooks.generate(lead, prompt, fallbacks, background);
        routingModels.push(lead.model);
        return lead.model === backupModel
          ? Effect.succeed(JSON.stringify({ agentId: hiddenAgent.id }))
          : Effect.fail(channelFailure(new Error("The routing model changed.")));
      };
      await runCauseEffect(
        channels.handoff({
          operationId: randomUUID(),
          channelId: rerouted.id,
          senderAgentId: reader.id,
          requesterIds: [MEMBER.id],
          recipientAgentIds: [],
          sourcePaths: [],
          text: stepText(rerouteStep),
        }),
      );
      const result = await resultForStep(rerouteStep);
      await idleChannel(rerouted.id);
      return result;
    } finally {
      Object.assign(channels.hooks, originalHooks);
    }
  })();
  const dispatch = channels.store
    .messages(rerouted.id)
    .find(({ message }) => message.itemType === channelRoutingConversationEventItemType("assigned", hiddenAgent.id));
  const reroutedMemberPage = payload(
    await invoke("rerouted-member-history", reader.id, readHistory({ channelId: rerouted.id }), remote),
    historyPage,
  );
  check(
    "A model change reroutes the same handoff and keeps its requester and restricted routing event",
    routingModels.length === 2 &&
      routingModels[0] === targetAgent.model &&
      routingModels[1] === backupModel &&
      !reroutedRead.success &&
      reroutedRead.text === missingChannel.text &&
      dispatch !== undefined &&
      !reroutedMemberPage.messages.some(({ id }) => id === dispatch.id),
  );

  const previewSecret = "ALPHABETICALPREVIEWSECRET";
  const partSecret = "NUMERICALHISTORYPARTSECRET";
  registerSecretValue(previewSecret);
  registerSecretValue(partSecret);
  const previewFixture = `${"a".repeat(11_989)} ${previewSecret} `;
  const partFixture = `${previewFixture}${"b".repeat(15_989 - previewFixture.length)} ${partSecret} ${"c".repeat(5_000)}`;
  const secretChannel = await createChannel("Redacted history", "", [targetAgent.id]);
  const secretMessage = await addMessage(secretChannel, personAuthor, partFixture);
  const redactedText = partFixture.replace(previewSecret, "[redacted]").replace(partSecret, "[redacted]");
  const secretPage = payload(
    await invoke("redacted-preview", reader.id, readHistory({ channelId: secretChannel.id })),
    historyPage,
  );
  const secretPreview = secretPage.messages.find(({ id }) => id === secretMessage.id)?.message.text;
  check(
    "The history preview masks a secret that crosses its cut",
    secretPreview?.startsWith(redactedText.slice(0, 12_000)) === true &&
      secretPage.cutMessages.some(({ totalCharacters }) => totalCharacters === redactedText.length),
  );
  const firstSecretPart = payload(
    await invoke(
      "redacted-first-part",
      reader.id,
      readHistory({ channelId: secretChannel.id, messageId: secretMessage.id }),
    ),
    messagePart,
  );
  assert.equal(firstSecretPart.nextOffset, 16_000);
  const nextSecretPart = payload(
    await invoke(
      "redacted-next-part",
      reader.id,
      readHistory({ channelId: secretChannel.id, messageId: secretMessage.id, offset: firstSecretPart.nextOffset }),
    ),
    messagePart,
  );
  check(
    "Message parts mask the full secret before they apply offsets",
    firstSecretPart.text + nextSecretPart.text === redactedText &&
      nextSecretPart.totalCharacters === redactedText.length &&
      nextSecretPart.nextOffset === null,
  );

  const handoffChannel = await createChannel("Handoff history", "", [reader.id, hiddenAgent.id]);
  const handoffSource = await addMessage(handoffChannel, personAuthor, "Source for handoffs.");
  const maskedPrefix = `${stepText("handoff-offset-read")} [redacted] `;
  const nextText = "Start of the omitted text.";
  const instruction = `${stepText("handoff-offset-read")} ${partSecret} ${"x".repeat(18_000 - maskedPrefix.length)}${nextText}${"y".repeat(8_000)}`;
  for (const tool of ["channel_assign", "channel_transfer"]) {
    const assigned = await invoke(
      `handoff-${tool === "channel_assign" ? "assign" : "transfer"}`,
      reader.id,
      {
        tool,
        args: {
          recipientAgentId: hiddenAgent.id,
          task: tool === "channel_assign" ? instruction : "Transferred task fixture.",
          expectedResult: "A handoff result.",
          sourceMessageIds: [handoffSource.id],
        },
      },
      { kind: "channel", channelId: handoffChannel.id },
      { "handoff-offset-read": { ...readHistory(), useHandoffOffset: true } },
    );
    assert.equal(payload(assigned, z.object({ accepted: z.boolean() })).accepted, true);
  }
  const handoffPart = payload(await resultForStep("handoff-offset-read"), messagePart);
  check(
    "A handoff continuation starts at the first omitted character of the masked message",
    handoffPart.text.startsWith(nextText) && !handoffPart.text.includes(partSecret),
  );
  const generatedHandoffs = channels.store
    .messages(handoffChannel.id)
    .filter(({ handoffRecipientAgentId }) => handoffRecipientAgentId === hiddenAgent.id);
  assert.equal(generatedHandoffs.length, 2);
  const legacyHandoff = await addMessage(
    handoffChannel,
    { kind: "agent", id: reader.id, name: reader.name },
    "Former agent name: Legacy handoff text.",
  );
  channels.store.captureMessage(channels.store.get(handoffChannel.id), {
    ...legacyHandoff,
    message: { ...legacyHandoff.message, author: "system" },
  });
  const hiddenHandoffs = [...generatedHandoffs, legacyHandoff];
  const ownerHandoffPage = await invoke("owner-handoff-page", reader.id, readHistory({ channelId: handoffChannel.id }));
  const memberHandoffPage = payload(
    await invoke("member-handoff-page", reader.id, readHistory({ channelId: handoffChannel.id }), remote),
    historyPage,
  );
  for (const [index, entry] of hiddenHandoffs.entries()) {
    const ownerPart = await invoke(
      `owner-handoff-part-${index}`,
      reader.id,
      readHistory({ channelId: handoffChannel.id, messageId: entry.id }),
    );
    const memberPart = await invoke(
      `member-handoff-part-${index}`,
      reader.id,
      readHistory({ channelId: handoffChannel.id, messageId: entry.id }),
      remote,
    );
    check(
      `Restricted reads omit handoff fixture ${index + 1}, and the owner can read it`,
      ownerHandoffPage.success &&
        ownerPart.success &&
        !memberPart.success &&
        memberHandoffPage.messages.some(({ id }) => id === handoffSource.id) &&
        !memberHandoffPage.messages.some(({ id }) => id === entry.id),
    );
  }

  const sharedHandoffs = await createChannel("Addressed handoffs", "", [targetAgent.id, hiddenAgent.id]);
  const handoffPath = join(root, "addressed-handoff.txt");
  await writeFile(handoffPath, "Brief for the addressed recipients.");
  const restrictedBrief = "Brief for the visible and restricted recipients.";
  const visibleBrief = "Brief for the visible recipient.";
  const postBrief = async (step: string, recipientAgentIds: string[], text: string, paths: string[] = []) => {
    const posted = await invoke(step, reader.id, {
      tool: "send_to_channel",
      args: { channelId: sharedHandoffs.id, recipientAgentIds, text, paths },
    });
    assert.ok(posted.success, posted.text);
    await idleChannel(sharedHandoffs.id);
    const entry = channels.store.messages(sharedHandoffs.id).find(({ message }) => message.text === text);
    assert.ok(entry);
    return entry;
  };
  const publicHandoff = await postBrief("send-visible-handoff", [targetAgent.id], visibleBrief, [handoffPath]);
  const restrictedHandoff = await postBrief(
    "send-restricted-handoff",
    [targetAgent.id, hiddenAgent.id],
    restrictedBrief,
    [handoffPath],
  );
  const [restrictedHandoffFile] = restrictedHandoff.message.attachments ?? [];
  assert.ok(restrictedHandoffFile);
  const memberSharedPage = payload(
    await invoke("member-addressed-handoff-page", reader.id, readHistory({ channelId: sharedHandoffs.id }), remote),
    historyPage,
  );
  const memberSharedPart = await invoke(
    "member-addressed-handoff-part",
    reader.id,
    readHistory({ channelId: sharedHandoffs.id, messageId: restrictedHandoff.id }),
    remote,
  );
  const memberSharedFile = await invoke(
    "member-addressed-handoff-file",
    reader.id,
    readHistory({ channelId: sharedHandoffs.id, attachmentId: restrictedHandoffFile.id }),
    remote,
  );
  const ownerSharedFile = payload(
    await invoke(
      "owner-addressed-handoff-file",
      reader.id,
      readHistory({ channelId: sharedHandoffs.id, attachmentId: restrictedHandoffFile.id }),
    ),
    attachmentFile,
  );
  const resolveSharedFile = (role: "member" | "owner") =>
    runCauseEffect(
      mailbox.resolveAttachment(restrictedHandoffFile.id, (origin) =>
        channelAttachmentVisible(
          channels,
          restrictedHandoffFile.id,
          origin,
          () => new Set(agents.listAgents().map(({ id }) => id)),
          role === "member" ? deniedAgents : new Set(),
          role,
        ),
      ),
    );
  check(
    "A handoff is visible only to readers who can see every recipient",
    memberSharedPage.messages.some(({ id }) => id === publicHandoff.id) &&
      !memberSharedPage.messages.some(({ id }) => id === restrictedHandoff.id) &&
      !memberSharedPart.success &&
      !memberSharedFile.success &&
      ownerSharedFile.name === restrictedHandoffFile.name &&
      (await resolveSharedFile("member")) === null &&
      (await resolveSharedFile("owner"))?.name === restrictedHandoffFile.name,
  );

  assert.ok(restrictedHandoff.taskId && publicHandoff.taskId);
  const [publicHandoffFile] = publicHandoff.message.attachments ?? [];
  assert.ok(publicHandoffFile);
  const publicTime = publicHandoff.message.createdAt;
  const handoffMemory = channels.memories.createManual(sharedHandoffs.id, "A note with no history position.");
  const publicFilters = {
    channelId: sharedHandoffs.id,
    after: publicTime,
    before: new Date(Date.parse(publicTime) + 1).toISOString(),
    taskIds: [publicHandoff.id],
  };
  const filtered = payload(
    await invoke("member-filtered-page", reader.id, readHistory(publicFilters), remote),
    historyPage,
  );
  check(
    "A filtered cross-channel page includes the start time and returns only authorized matching messages",
    filtered.messages.length === 1 &&
      filtered.messages[0]?.id === publicHandoff.id &&
      filtered.tasks.length === 0 &&
      filtered.memories.length === 0 &&
      !JSON.stringify(filtered).includes(handoffMemory.text),
  );
  const sharedRequestChannel = await createChannel("Shared request filters", "", [hiddenAgent.id, targetAgent.id]);
  const sharedRequestText = `@${targetAgent.name} Check the shared release notes.`;
  const sharedNotes = "Shared release notes attachment.";
  const sharedNotesPath = join(root, "shared-release-notes.txt");
  await writeFile(sharedNotesPath, sharedNotes);
  const sharedDrafts = await runCauseEffect(mailbox.prepareAttachments([sharedNotesPath]));
  await sendChannel(
    sharedRequestChannel.id,
    hiddenAgent.id,
    sharedRequestText,
    PERSON,
    null,
    sharedDrafts.map(({ id }) => id),
  );
  await idleChannel(sharedRequestChannel.id);
  const sharedRequest = channels.store
    .messages(sharedRequestChannel.id)
    .find(({ message }) => message.text === sharedRequestText);
  assert.ok(sharedRequest);
  const sharedRoots = channels.store
    .tasks(sharedRequestChannel.id)
    .filter((task) => task.parentTaskId === null && task.requestMessageId === sharedRequest.id);
  const hiddenRoot = sharedRoots.find((task) => task.ownerAgentId === hiddenAgent.id);
  const visibleRoot = sharedRoots.find((task) => task.ownerAgentId === targetAgent.id);
  assert.ok(hiddenRoot && visibleRoot);
  assert.equal(sharedRoots.length, 2);
  assert.equal(sharedRequest.taskId, hiddenRoot.id);
  const outsideRun = await addMessage(sharedRequestChannel, personAuthor, "A message outside the shared run.");
  const sharedPageShape = z.object({
    messages: z.array(historyPage.shape.messages.element.extend({ taskId: z.string().nullable() })),
  });
  const sharedMemberPage = (result: Awaited<ReturnType<typeof resultForStep>>, read: string) => {
    assert.ok(result.success, result.text);
    assert.ok(!result.text.includes(hiddenRoot.id), `The raw ${read} response contains the hidden root ID.`);
    return payload(result, sharedPageShape);
  };
  for (const [key, id] of [
    ["visible-root", visibleRoot.id],
    ["shared-request", sharedRequest.id],
  ] as const) {
    const included = sharedMemberPage(
      await invoke(
        `include-${key}`,
        reader.id,
        readHistory({ channelId: sharedRequestChannel.id, taskIds: [id] }),
        remote,
      ),
      `include-${key}`,
    );
    const excluded = sharedMemberPage(
      await invoke(
        `exclude-${key}`,
        reader.id,
        readHistory({ channelId: sharedRequestChannel.id, excludeTaskIds: [id] }),
        remote,
      ),
      `exclude-${key}`,
    );
    check(
      `Including the ${key} returns the shared request without the hidden root ID`,
      included.messages.some(({ id, taskId }) => id === sharedRequest.id && taskId === null) &&
        !included.messages.some(({ id }) => id === outsideRun.id),
    );
    check(
      `Excluding the ${key} omits the shared request but keeps unrelated messages`,
      !excluded.messages.some(({ id }) => id === sharedRequest.id) &&
        excluded.messages.some(({ id }) => id === outsideRun.id),
    );
  }
  const unfilteredSharedPage = sharedMemberPage(
    await invoke("shared-member-history", reader.id, readHistory({ channelId: sharedRequestChannel.id }), remote),
    "unfiltered member history",
  );
  const unfilteredOwnerPage = payload(
    await invoke("shared-owner-history", reader.id, readHistory({ channelId: sharedRequestChannel.id })),
    sharedPageShape,
  );
  check(
    "Unfiltered history keeps authorized task IDs and clears only the hidden task reference for the member",
    unfilteredSharedPage.messages.some(({ id, taskId }) => id === sharedRequest.id && taskId === null) &&
      unfilteredSharedPage.messages.some(({ taskId }) => taskId === visibleRoot.id) &&
      unfilteredOwnerPage.messages.some(({ id, taskId }) => id === sharedRequest.id && taskId === hiddenRoot.id),
  );

  const [sharedAttachment] = sharedRequest.message.attachments ?? [];
  assert.ok(sharedAttachment);
  const sharedHistoryArgs = { channelId: sharedRequestChannel.id, taskIds: [visibleRoot.id] };
  const sharedPartResult = await invoke(
    "shared-member-message-part",
    reader.id,
    readHistory({ ...sharedHistoryArgs, messageId: sharedRequest.id }),
    remote,
  );
  const sharedFileResult = await invoke(
    "shared-member-attachment",
    reader.id,
    readHistory({ ...sharedHistoryArgs, attachmentId: sharedAttachment.id }),
    remote,
  );
  check(
    "Message parts and attachment reads do not return the hidden task ID",
    !sharedPartResult.text.includes(hiddenRoot.id) &&
      !sharedFileResult.text.includes(hiddenRoot.id) &&
      payload(sharedPartResult, messagePart).text === sharedRequestText &&
      readFileSync(payload(sharedFileResult, attachmentFile).path, "utf8") === sharedNotes,
  );

  for (const filter of ["taskIds", "excludeTaskIds"]) {
    const unknownRoot = randomUUID();
    const hiddenResult = await invoke(
      `shared-hidden-root-${filter.toLowerCase()}`,
      reader.id,
      readHistory({ channelId: sharedRequestChannel.id, [filter]: [hiddenRoot.id] }),
      remote,
    );
    const unknown = await invoke(
      `shared-unknown-root-${filter.toLowerCase()}`,
      reader.id,
      readHistory({ channelId: sharedRequestChannel.id, [filter]: [unknownRoot] }),
      remote,
    );
    check(
      `${filter} treats the hidden root of a visible shared request as unknown`,
      !hiddenResult.success &&
        !unknown.success &&
        hiddenResult.text.replaceAll(hiddenRoot.id, "<id>") === unknown.text.replaceAll(unknownRoot, "<id>"),
    );
  }

  const sharedScopeStep = "read-shared-scoped-handoff";
  const sharedScopeText = stepText(sharedScopeStep);
  const sharedScopeHandoff = await invoke(
    "post-shared-scoped-handoff",
    reader.id,
    {
      tool: "send_to_channel",
      args: {
        channelId: sharedRequestChannel.id,
        recipientAgentIds: [targetAgent.id],
        text: sharedScopeText,
        historyScope: { taskIds: [sharedRequest.id] },
      },
    },
    remote,
    { [sharedScopeStep]: readHistory({ channelId: sharedRequestChannel.id }) },
  );
  assert.ok(sharedScopeHandoff.success, sharedScopeHandoff.text);
  const sharedScopePage = sharedMemberPage(await resultForStep(sharedScopeStep), "stored handoff history");
  await idleChannel(sharedRequestChannel.id);
  const storedSharedScope = channels.store
    .tasks(sharedRequestChannel.id)
    .find(({ instruction }) => instruction === sharedScopeText)?.historyScope;
  check(
    "A stored scope saves only the visible root and reads the shared request without its hidden task ID",
    storedSharedScope?.taskIds?.length === 1 &&
      storedSharedScope.taskIds[0] === visibleRoot.id &&
      sharedScopePage.messages.some(({ id, taskId }) => id === sharedRequest.id && taskId === null) &&
      !sharedScopePage.messages.some(({ id }) => id === outsideRun.id),
  );

  const pagedChannel = await createChannel("Filtered pages", "", [targetAgent.id]);
  const earlierTime = new Date(Date.parse(publicTime) - 1).toISOString();
  const pagedIds = new Set<string>();
  for (let index = 0; index < 125; index++) {
    const inWindow = index % 5 !== 0;
    const entry = await addMessage(pagedChannel, targetAuthor, `Page fixture ${index}.`, {
      createdAt: inWindow ? publicTime : earlierTime,
    });
    if (inWindow) pagedIds.add(entry.id);
  }
  const seen = new Set<string>();
  let cursor: number | null = null;
  let pages = 0;
  do {
    const page: z.infer<typeof historyPage> = payload(
      await invoke(
        `filtered-page-${++pages}`,
        reader.id,
        readHistory({
          channelId: pagedChannel.id,
          after: publicTime,
          ...(cursor === null ? {} : { beforeSequence: cursor }),
        }),
        remote,
      ),
      historyPage,
    );
    for (const { id } of page.messages) {
      assert.ok(pagedIds.has(id) && !seen.has(id));
      seen.add(id);
    }
    assert.ok(cursor === null || page.olderCursor === null || page.olderCursor < cursor);
    cursor = page.olderCursor;
  } while (cursor !== null);
  check(
    "Filtered cross-channel pages keep the filter and do not skip matching rows",
    pages > 1 && seen.size === pagedIds.size,
  );

  const filteredPart = payload(
    await invoke(
      "member-filtered-part",
      reader.id,
      readHistory({ ...publicFilters, messageId: publicHandoff.id, offset: 1 }),
      remote,
    ),
    messagePart,
  );
  const beforePart = await invoke(
    "member-filtered-before",
    reader.id,
    readHistory({ channelId: sharedHandoffs.id, before: publicTime, messageId: publicHandoff.id }),
    remote,
  );
  const filteredFile = payload(
    await invoke(
      "member-filtered-file",
      reader.id,
      readHistory({ ...publicFilters, attachmentId: publicHandoffFile.id }),
      remote,
    ),
    attachmentFile,
  );
  const excludedFile = await invoke(
    "owner-excluded-file",
    reader.id,
    readHistory({
      channelId: sharedHandoffs.id,
      excludeTaskIds: [restrictedHandoff.taskId],
      attachmentId: restrictedHandoffFile.id,
    }),
  );
  check(
    "Cross-channel filters also apply to message parts and attachments",
    filteredPart.text === visibleBrief.slice(1) &&
      !beforePart.success &&
      filteredFile.name === publicHandoffFile.name &&
      !excludedFile.success,
  );
  const unknownRunId = randomUUID();
  const hiddenAndUnknown = [
    { id: restrictedHandoff.id, step: "hidden-request" },
    { id: restrictedHandoff.taskId, step: "hidden-task" },
    { id: unknownRunId, step: "unknown-task" },
  ];
  const historyRefusals: string[] = [];
  const handoffRefusals: string[] = [];
  for (const { id, step } of hiddenAndUnknown) {
    const history = await invoke(
      `history-filter-${step}`,
      reader.id,
      readHistory({ channelId: sharedHandoffs.id, taskIds: [id] }),
      remote,
    );
    const handoff = await invoke(
      `handoff-filter-${step}`,
      reader.id,
      {
        tool: "send_to_channel",
        args: {
          channelId: sharedHandoffs.id,
          recipientAgentIds: [targetAgent.id],
          text: "Do not start this handoff.",
          historyScope: { taskIds: [id] },
        },
        expectRpcError: true,
      },
      remote,
    );
    assert.ok(!history.success && !handoff.success);
    historyRefusals.push(history.text.replaceAll(id, "<id>"));
    handoffRefusals.push(handoff.text.replaceAll(id, "<id>"));
  }
  check(
    "History reads and handoffs reject hidden request and task IDs the same way as unknown IDs",
    new Set(historyRefusals).size === 1 && new Set(handoffRefusals).size === 1,
  );

  const scopedStep = "scoped-active-page";
  const scopedRequestText = stepText(scopedStep);
  const scopedHandoff = await invoke(
    "post-scoped-handoff",
    reader.id,
    {
      tool: "send_to_channel",
      args: {
        channelId: sharedHandoffs.id,
        recipientAgentIds: [targetAgent.id],
        text: scopedRequestText,
        historyScope: { taskIds: [publicHandoff.id] },
      },
    },
    remote,
    {
      [scopedStep]: { ...readHistory({ channelId: sharedHandoffs.id }), nextStep: "scoped-active-part" },
      "scoped-active-part": {
        ...readHistory({ messageId: restrictedHandoff.id }),
        nextStep: "scoped-active-file",
      },
      "scoped-active-file": {
        ...readHistory({ attachmentId: restrictedHandoffFile.id }),
        nextStep: "scoped-other-channel",
      },
      "scoped-other-channel": readHistory({ channelId: target.id }),
    },
  );
  assert.ok(scopedHandoff.success, scopedHandoff.text);
  const scopedPage = payload(await resultForStep(scopedStep), historyPage.pick({ messages: true, tasks: true }));
  const scopedPart = await resultForStep("scoped-active-part");
  const scopedFile = await resultForStep("scoped-active-file");
  const scopedOther = await resultForStep("scoped-other-channel");
  await idleChannel(sharedHandoffs.id);
  const scopedRequest = channels.store
    .messages(sharedHandoffs.id)
    .find(({ message }) => message.text === scopedRequestText);
  const scopedRoot = scopedRequest?.taskId ? channels.store.task(sharedHandoffs.id, scopedRequest.taskId) : null;
  check(
    "The router stores the scope and requester and keeps scoped reads in that channel",
    scopedRoot?.historyScope?.taskIds?.includes(publicHandoff.taskId) === true &&
      channels.taskHistoryRequesterIds(scopedRoot, channels.store.tasks(sharedHandoffs.id))?.includes(MEMBER.id) ===
        true &&
      scopedPage.messages.some(({ id }) => id === publicHandoff.id) &&
      !scopedPage.messages.some(({ id }) => id === restrictedHandoff.id) &&
      scopedPage.tasks.length === 0 &&
      !scopedPart.success &&
      !scopedFile.success &&
      !scopedOther.success &&
      scopedOther.text.includes("limits history to its own channel"),
  );

  await runCauseEffect(preference.set({ enabled: false }));
  for (const sender of [MEMBER, PERSON]) {
    const step = sender === MEMBER ? "active-member-history" : "active-owner-history";
    const detail = `${step}-detail`;
    const file = `${step}-file`;
    const page = await invoke(
      step,
      targetAgent.id,
      { ...readHistory(), nextStep: detail },
      { kind: "channel", channelId: sharedHandoffs.id, sender },
      {
        [detail]: {
          ...readHistory({ channelId: sharedHandoffs.id, messageId: restrictedHandoff.id }),
          nextStep: file,
        },
        [file]: readHistory({ attachmentId: restrictedHandoffFile.id }),
      },
    );
    const part = await resultForStep(detail);
    const attachment = await resultForStep(file);
    check(
      sender === MEMBER
        ? "Active history hides restricted handoffs in the page, message detail and attachment with cross-channel reads off"
        : "An owner can read the active handoff in all three modes with cross-channel reads off",
      page.success &&
        page.text.includes(publicHandoff.id) &&
        (sender === MEMBER
          ? !page.text.includes(restrictedBrief) &&
            !page.text.includes(restrictedHandoff.id) &&
            !part.success &&
            !attachment.success
          : page.text.includes(restrictedHandoff.id) &&
            payload(part, messagePart).text === restrictedBrief &&
            payload(attachment, attachmentFile).name === restrictedHandoffFile.name),
    );
  }
  await runCauseEffect(preference.set({ enabled: true }));

  assert.ok(restrictedHandoff.taskId && publicHandoff.taskId);
  const originalTask = channels.store.task(sharedHandoffs.id, restrictedHandoff.taskId);
  const publicTask = channels.store.task(sharedHandoffs.id, publicHandoff.taskId);
  assert.ok(originalTask && publicTask);
  const asLegacyTask = ({ requestHistoryIds: _history, ...task }: typeof originalTask) => task;
  channels.store.update(channels.store.get(sharedHandoffs.id), {
    tasks: [{ ...asLegacyTask(originalTask), sourceMessageIds: [] }, asLegacyTask(publicTask)],
  });
  const followUpText = "Continue the existing handoff.";
  await sendChannel(sharedHandoffs.id, targetAgent.id, followUpText, MEMBER, restrictedHandoff.id);
  await idleChannel(sharedHandoffs.id);
  const resumedHandoff = channels.store.task(sharedHandoffs.id, originalTask.id);
  assert.ok(resumedHandoff && resumedHandoff.requestMessageId !== restrictedHandoff.id);
  const memberTaskPage = channelReadPage(channels, sharedHandoffs.id, undefined, {
    capabilities: new Set(),
    hiddenAgentIds: deniedAgents,
    channelHiddenAgentIds: deniedAgents,
    messageVisible,
    canSeeAgent,
    restricted: true,
  });
  const ownerTaskPage = channelReadPage(channels, sharedHandoffs.id, undefined, {
    capabilities: new Set(),
    hiddenAgentIds: new Set(),
    channelHiddenAgentIds: new Set(),
    messageVisible: () => true,
    canSeeAgent: () => true,
    restricted: false,
  });
  check(
    "A visible follow-up cannot expose the retained instruction of a legacy handoff",
    resumedHandoff.instruction === restrictedBrief &&
      !resumedHandoff.requestHistoryIds?.includes(restrictedHandoff.id) &&
      !resumedHandoff.sourceMessageIds.includes(restrictedHandoff.id) &&
      memberTaskPage.messages.some(({ id }) => id === resumedHandoff.requestMessageId) &&
      memberTaskPage.tasks.some(({ id, instruction }) => id === publicTask.id && instruction === visibleBrief) &&
      !memberTaskPage.tasks.some(({ id }) => id === resumedHandoff.id) &&
      ownerTaskPage.tasks.some(({ id, instruction }) => id === resumedHandoff.id && instruction === restrictedBrief),
  );

  const replyChannel = await createChannel("Directed replies", "", [reader.id, targetAgent.id, hiddenAgent.id]);
  const readerAuthor = { kind: "agent" as const, id: reader.id, name: reader.name };
  const hiddenTarget = await addMessage(replyChannel, hiddenAuthor, "A message from the restricted agent.");
  const visibleTarget = await addMessage(replyChannel, targetAuthor, "A message from a visible agent.");
  const readerTarget = await addMessage(replyChannel, readerAuthor, "Another message from a visible agent.");
  const postDirectedReply = async (step: string, senderId: string, target: ChannelMessage, text: string) => {
    const sent = payload(
      await invoke(
        step,
        senderId,
        { tool: "channel_reply", args: { messageId: target.id, text } },
        { kind: "channel", channelId: replyChannel.id },
      ),
      z.object({ accepted: z.literal(true), messageId: z.string() }),
    );
    const request = channels.store.message(replyChannel.id, sent.messageId);
    const answer = channels.store
      .messages(replyChannel.id)
      .find(({ author, message }) => author.id === target.author.id && message.replyToMessageId === sent.messageId);
    assert.ok(request);
    assert.ok(request.id.startsWith(CHANNEL_REPLY_ID_PREFIX) && answer);
    return { request, answer };
  };
  const replyToRestricted = await postDirectedReply(
    "send-reply-to-restricted",
    reader.id,
    hiddenTarget,
    "Question for the restricted agent.",
  );
  const replyFromRestricted = await postDirectedReply(
    "send-reply-from-restricted",
    hiddenAgent.id,
    readerTarget,
    "Question from the restricted agent.",
  );
  const visibleReply = await postDirectedReply(
    "send-visible-reply",
    reader.id,
    visibleTarget,
    "Question for a visible agent.",
  );
  const nestedReply = await postDirectedReply(
    "send-nested-directed-reply",
    targetAgent.id,
    replyToRestricted.request,
    "Follow-up on the directed reply.",
  );
  assert.ok(replyFromRestricted.answer.taskId);
  const commentary = await addMessage(replyChannel, readerAuthor, "Work from the directed reply turn.", {
    file: { name: "directed-commentary.txt", text: "A file from the directed reply turn." },
  });
  const commentaryFile = commentary.message.attachments?.[0];
  assert.ok(commentaryFile);
  channels.store.captureMessage(channels.store.get(replyChannel.id), {
    ...commentary,
    taskId: replyFromRestricted.answer.taskId,
    message: { ...commentary.message, itemType: "commentary", turnId: replyFromRestricted.answer.message.turnId },
  });

  const savedReplyPath = join(root, "saved-reply.txt");
  await writeFile(savedReplyPath, "File attached to a saved directed reply.");
  const committedReply = await runCauseEffect(
    mailbox.commitChannelAttachments({
      channelId: replyChannel.id,
      messageId: replyToRestricted.request.id,
      text: replyToRestricted.request.message.text,
      draftIds: [],
      sourcePaths: [savedReplyPath],
    }),
  );
  const [replyFile] = committedReply.attachments;
  assert.ok(replyFile);
  channels.store.captureMessage(channels.store.get(replyChannel.id), {
    ...replyToRestricted.request,
    message: {
      ...replyToRestricted.request.message,
      text: committedReply.text,
      attachments: committedReply.attachments,
    },
  });
  await runCauseEffect(committedReply.accept);

  const unverifiedReplyId = `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`;
  channels.store.captureMessage(channels.store.get(replyChannel.id), {
    ...visibleReply.request,
    id: unverifiedReplyId,
    message: { ...visibleReply.request.message, id: unverifiedReplyId, replyToMessageId: visible.id },
  });
  const memberThread = await addMessage(replyChannel, personAuthor, "A person's threaded message.");
  const agentThread = await addMessage(replyChannel, readerAuthor, "An ordinary threaded message.");
  for (const [entry, replyToMessageId] of [
    [memberThread, replyToRestricted.request.id],
    [agentThread, hiddenTarget.id],
  ] as const) {
    channels.store.captureMessage(channels.store.get(replyChannel.id), {
      ...entry,
      message: { ...entry.message, replyToMessageId },
    });
  }
  await sendChannel(
    replyChannel.id,
    reader.id,
    "Continue the answer with a new request.",
    PERSON,
    replyFromRestricted.answer.id,
  );
  await idleChannel(replyChannel.id);
  assert.ok(
    !channels.store
      .task(replyChannel.id, replyFromRestricted.answer.taskId)
      ?.requestMessageId.startsWith(CHANNEL_REPLY_ID_PREFIX),
  );

  const readReplyHistory = async (role: string, source?: CallSource) => {
    const step = `${role}-directed-reply-history`;
    const detail = `${step}-detail`;
    const answer = `${step}-answer`;
    const file = `${step}-file`;
    const uncertain = `${step}-uncertain`;
    const notes = `${step}-commentary`;
    const notesFile = `${step}-commentary-file`;
    const page = payload(
      await invoke(step, reader.id, { ...readHistory({ channelId: replyChannel.id }), nextStep: detail }, source, {
        [detail]: {
          ...readHistory({ channelId: replyChannel.id, messageId: replyToRestricted.request.id }),
          nextStep: answer,
        },
        [answer]: {
          ...readHistory({ channelId: replyChannel.id, messageId: replyFromRestricted.answer.id }),
          nextStep: file,
        },
        [file]: { ...readHistory({ channelId: replyChannel.id, attachmentId: replyFile.id }), nextStep: uncertain },
        [uncertain]: { ...readHistory({ channelId: replyChannel.id, messageId: unverifiedReplyId }), nextStep: notes },
        [notes]: { ...readHistory({ channelId: replyChannel.id, messageId: commentary.id }), nextStep: notesFile },
        [notesFile]: readHistory({ channelId: replyChannel.id, attachmentId: commentaryFile.id }),
      }),
      historyPage,
    );
    return {
      ids: new Set(page.messages.map(({ id }) => id)),
      detail: await resultForStep(detail),
      answer: await resultForStep(answer),
      file: await resultForStep(file),
      uncertain: await resultForStep(uncertain),
      commentary: await resultForStep(notes),
      commentaryFile: await resultForStep(notesFile),
    };
  };
  const memberReplies = await readReplyHistory("member", remote);
  const otherMemberReplies = await readReplyHistory("other-member", { kind: "direct", sender: OTHER_MEMBER });
  const ownerReplies = await readReplyHistory("owner");
  check(
    "A directed reply turn keeps commentary, message detail, and attachments in the reply scope",
    !memberReplies.ids.has(commentary.id) &&
      !memberReplies.commentary.success &&
      !memberReplies.commentaryFile.success &&
      otherMemberReplies.ids.has(commentary.id) &&
      otherMemberReplies.commentary.success &&
      otherMemberReplies.commentaryFile.success &&
      ownerReplies.ids.has(commentary.id),
  );
  const teamReplyPage = (blocked: ReadonlySet<string>) =>
    channelReadPage(channels, replyChannel.id, undefined, {
      capabilities: new Set(),
      hiddenAgentIds: blocked,
      channelHiddenAgentIds: blocked,
      messageVisible: channelMessageVisibility(channels.store, knownAgents, blocked, "member"),
      canSeeAgent: channelAgentVisibility(knownAgents, blocked, "member"),
      restricted: true,
    });
  const teamCommentaryFile = (blocked: ReadonlySet<string>) =>
    channelAttachmentVisible(
      channels,
      commentaryFile.id,
      { channelId: replyChannel.id, messageId: commentary.id },
      knownAgents,
      blocked,
      "member",
    );
  const noBlockedAgents = new Set<string>();
  check(
    "Team channel pages and attachment checks use the same directed reply scope",
    !teamReplyPage(deniedAgents).messages.some(({ id }) => id === commentary.id) &&
      !teamCommentaryFile(deniedAgents) &&
      teamReplyPage(noBlockedAgents).messages.some(({ id }) => id === commentary.id) &&
      teamCommentaryFile(noBlockedAgents),
  );
  const restrictedReplyIds = [
    replyToRestricted.request.id,
    replyFromRestricted.answer.id,
    nestedReply.request.id,
    nestedReply.answer.id,
    unverifiedReplyId,
  ];
  check(
    "Restricted history hides directed messages and files without hiding ordinary threaded messages",
    [visibleReply.request.id, visibleReply.answer.id, memberThread.id, agentThread.id].every((id) =>
      memberReplies.ids.has(id),
    ) &&
      restrictedReplyIds.every((id) => !memberReplies.ids.has(id)) &&
      !memberReplies.detail.success &&
      !memberReplies.answer.success &&
      !memberReplies.file.success &&
      !memberReplies.uncertain.success,
  );
  check(
    "A member who can see both agents reads the directed reply, but not a reply with no same-channel target",
    otherMemberReplies.ids.has(replyToRestricted.request.id) &&
      otherMemberReplies.ids.has(replyFromRestricted.answer.id) &&
      otherMemberReplies.ids.has(nestedReply.request.id) &&
      otherMemberReplies.ids.has(nestedReply.answer.id) &&
      !otherMemberReplies.ids.has(unverifiedReplyId) &&
      payload(otherMemberReplies.detail, messagePart).messageId === replyToRestricted.request.id &&
      payload(otherMemberReplies.answer, messagePart).messageId === replyFromRestricted.answer.id &&
      payload(otherMemberReplies.file, attachmentFile).name === replyFile.name &&
      !otherMemberReplies.uncertain.success,
  );
  check(
    "An owner can read the directed replies, file and unverified history entry",
    restrictedReplyIds.every((id) => ownerReplies.ids.has(id)) &&
      ownerReplies.detail.success &&
      ownerReplies.answer.success &&
      ownerReplies.file.success &&
      ownerReplies.uncertain.success,
  );

  const reassignReplyChannel = await createChannel("Reassigned directed reply", "", [
    reader.id,
    hiddenAgent.id,
    targetAgent.id,
  ]);
  const originalReplyTarget = await addMessage(reassignReplyChannel, hiddenAuthor, "The original recipient's message.");
  const askReplyStep = "ask-directed-reply-before-reassign";
  const answerReplyStep = "answer-reassigned-directed-reply";
  await writePlan({
    [askReplyStep]: {
      tool: "channel_reply",
      args: { messageId: originalReplyTarget.id, text: stepText(answerReplyStep) },
    },
    [answerReplyStep]: { tool: "channel_result", args: {}, hold: true },
  });
  await sendChannel(reassignReplyChannel.id, reader.id, stepText(askReplyStep), PERSON);
  const asked = payload(
    await resultForStep(askReplyStep),
    z.object({ accepted: z.literal(true), messageId: z.string() }),
  );
  const replyTask = await waitFor("the directed reply to run before reassignment", () =>
    channels.store
      .tasks(reassignReplyChannel.id)
      .find((task) => task.requestMessageId === asked.messageId && task.state === "running"),
  );
  await waitFor(
    "the parent to wait for the directed reply",
    () =>
      replyTask.parentTaskId &&
      channels.store.task(reassignReplyChannel.id, replyTask.parentTaskId)?.state === "waiting",
  );
  await channelTaskAction(reassignReplyChannel.id, replyTask.id, "stop", PERSON);
  await writePlan({
    [answerReplyStep]: { tool: "channel_result", args: { text: "The replacement agent's directed answer." } },
  });
  await channelTaskAction(reassignReplyChannel.id, replyTask.id, "reassign", PERSON, targetAgent.id);
  assert.ok((await resultForStep(answerReplyStep)).success);
  await idleChannel(reassignReplyChannel.id);
  const reassignedAnswer = channels.store
    .messages(reassignReplyChannel.id)
    .find(
      ({ author, message }) =>
        author.id === targetAgent.id &&
        message.replyToMessageId === asked.messageId &&
        message.text === "The replacement agent's directed answer.",
    );
  assert.ok(reassignedAnswer);
  const reassignedCommentary = await addMessage(
    reassignReplyChannel,
    targetAuthor,
    "Commentary of the replacement agent.",
  );
  channels.store.captureMessage(channels.store.get(reassignReplyChannel.id), {
    ...reassignedCommentary,
    taskId: replyTask.id,
    message: { ...reassignedCommentary.message, itemType: "commentary", turnId: reassignedAnswer.message.turnId },
  });
  const reassignedVisible = await invoke(
    "read-reassigned-directed-reply",
    reader.id,
    {
      ...readHistory({ channelId: reassignReplyChannel.id }),
      nextStep: "read-reassigned-directed-detail",
    },
    { kind: "direct", sender: OTHER_MEMBER },
    {
      "read-reassigned-directed-detail": readHistory({
        channelId: reassignReplyChannel.id,
        messageId: reassignedCommentary.id,
      }),
    },
  );
  const reassignedBlocked = await invoke(
    "hide-reassigned-directed-reply",
    reader.id,
    readHistory({ channelId: reassignReplyChannel.id }),
    remote,
  );
  const reassignedDetail = await resultForStep("read-reassigned-directed-detail");
  const shownReassignment = payload(reassignedVisible, historyPage).messages;
  const hiddenReassignment = payload(reassignedBlocked, historyPage).messages;
  check(
    "A verified directed reply reassignment keeps the answer and commentary visible to members who can see every participant",
    shownReassignment.some(({ id }) => id === reassignedAnswer.id) &&
      shownReassignment.some(({ id }) => id === reassignedCommentary.id) &&
      hiddenReassignment.every(({ id }) => id !== reassignedAnswer.id && id !== reassignedCommentary.id) &&
      payload(reassignedDetail, messagePart).text === reassignedCommentary.message.text,
  );

  const legacyChannel = await createChannel("Legacy delegated tasks", "", [reader.id, targetAgent.id, hiddenAgent.id]);
  const legacyRequest = await addMessage(legacyChannel, personAuthor, "Check the release files.");
  const privateSource = await addMessage(
    legacyChannel,
    { kind: "agent", id: hiddenAgent.id, name: hiddenAgent.name },
    "An agent-only source.",
  );
  const legacyRoot = {
    ...asLegacyTask(publicTask),
    id: "legacy-root",
    channelId: legacyChannel.id,
    parentTaskId: null,
    rootTaskId: "legacy-root",
    ownerAgentId: reader.id,
    requestMessageId: legacyRequest.id,
    instruction: legacyRequest.message.text,
    sourceMessageIds: [legacyRequest.id],
    dependencies: ["legacy-visible-child", "legacy-restricted-child"],
    state: "waiting" as const,
    revision: 0,
  };
  const legacyChild = {
    ...legacyRoot,
    id: "legacy-visible-child",
    parentTaskId: legacyRoot.id,
    ownerAgentId: targetAgent.id,
    instruction: "Compare the two release manifests.",
    expectedResult: "A list of differences.",
    dependencies: [],
    state: "queued" as const,
  };
  const legacyRestrictedChild = {
    ...legacyChild,
    id: "legacy-restricted-child",
    instruction: "Compare the agent-only source.",
    expectedResult: "An agent-only result.",
    sourceMessageIds: [legacyRequest.id, privateSource.id],
  };
  const blocker = {
    ...legacyRoot,
    id: "legacy-blocker",
    rootTaskId: "legacy-blocker",
    ownerAgentId: targetAgent.id,
    dependencies: [],
    state: "running" as const,
  };
  channels.store.update(channels.store.get(legacyChannel.id), {
    tasks: [legacyRoot, legacyChild, legacyRestrictedChild, blocker],
    assignments: [
      {
        id: "legacy-busy-assignment",
        channelId: legacyChannel.id,
        taskId: blocker.id,
        agentId: targetAgent.id,
        taskRevision: 0,
        requestMessageId: legacyRequest.id,
        resources: [],
        deliveryId: null,
        turnId: null,
        state: "running",
        throughSequence: legacyRequest.sequence,
        summaryVersion: 0,
        awaitedTaskIds: [],
        pendingRevision: null,
        pendingOutcome: null,
      },
    ],
  });
  const readLegacyTasks = (hidden: ReadonlySet<string>, channelId = legacyChannel.id) =>
    channelReadPage(channels, channelId, undefined, {
      capabilities: new Set([CHANNEL_TASK_WAITS_CAPABILITY]),
      hiddenAgentIds: hidden,
      channelHiddenAgentIds: hidden,
      messageVisible: channelMessageVisibility(channels.store, knownAgents, hidden, "member"),
      canSeeAgent: channelAgentVisibility(knownAgents, hidden, "member"),
      restricted: true,
    });
  const visibleLegacy = readLegacyTasks(new Set());
  check(
    "A member can read a legacy delegated instruction and its wait without matching the parent request text",
    [legacyChild, legacyRestrictedChild].every(
      ({ id, instruction, expectedResult }) =>
        visibleLegacy.tasks.some(
          (task) => task.id === id && task.instruction === instruction && task.expectedResult === expectedResult,
        ) && visibleLegacy.waits?.some((wait) => wait.taskId === id),
    ),
  );
  const restrictedLegacy = readLegacyTasks(deniedAgents);
  const hiddenDelegator = readLegacyTasks(new Set([reader.id]));
  const hiddenRecipient = readLegacyTasks(new Set([targetAgent.id]));
  check(
    "A legacy delegation and its wait stay hidden if a source, delegating agent, or recipient is hidden",
    restrictedLegacy.tasks.some(({ id }) => id === legacyChild.id) &&
      !restrictedLegacy.tasks.some(({ id }) => id === legacyRestrictedChild.id) &&
      !restrictedLegacy.waits?.some(({ taskId }) => taskId === legacyRestrictedChild.id) &&
      [hiddenDelegator, hiddenRecipient].every(
        (page) =>
          !page.tasks.some(({ id }) => id === legacyChild.id || id === legacyRestrictedChild.id) &&
          !page.waits?.some(({ taskId }) => taskId === legacyChild.id || taskId === legacyRestrictedChild.id),
      ),
  );

  const unrelatedRequest = await addMessage(legacyChannel, personAuthor, "An earlier, unrelated request.");
  const unrelatedTask = {
    ...legacyRoot,
    id: "unrelated-legacy-task",
    rootTaskId: "unrelated-legacy-task",
    requestMessageId: unrelatedRequest.id,
    sourceMessageIds: [unrelatedRequest.id],
    instruction: unrelatedRequest.message.text,
    dependencies: [],
    state: "completed" as const,
  };
  const completedLegacyRoot = {
    ...legacyRoot,
    sourceMessageIds: [legacyRequest.id, privateSource.id],
    state: "completed" as const,
  };
  channels.store.update(channels.store.get(legacyChannel.id), {
    tasks: [
      completedLegacyRoot,
      { ...legacyChild, state: "completed" },
      { ...legacyRestrictedChild, state: "completed" },
      { ...blocker, state: "completed" },
      unrelatedTask,
    ],
    messages: Array.from({ length: 101 }, (_, index) => {
      const id = randomUUID();
      return {
        ...legacyRequest,
        id,
        taskId: index === 100 ? legacyChild.id : null,
        message: { ...legacyRequest.message, id, text: `Later message ${index}.` },
      };
    }),
  });
  const proofReads: string[][] = [];
  const messagesById = channels.store.messagesById.bind(channels.store);
  channels.store.messagesById = (id, ids, includeDeleted) => {
    if (id === legacyChannel.id) proofReads.push([...ids].sort());
    return messagesById(id, ids, includeDeleted);
  };
  const readBoundedTasks = (role: "member" | "owner", hidden: ReadonlySet<string>, pageTasks: boolean) =>
    channelReadPage(channels, legacyChannel.id, undefined, {
      capabilities: new Set(pageTasks ? [CHANNEL_PAGE_TASKS_CAPABILITY] : []),
      hiddenAgentIds: hidden,
      channelHiddenAgentIds: hidden,
      messageVisible: channelMessageVisibility(channels.store, knownAgents, hidden, role),
      canSeeAgent: channelAgentVisibility(knownAgents, hidden, role),
      restricted: role !== "owner" || hidden.size > 0,
    });
  try {
    const allowed = readBoundedTasks("member", new Set(), true);
    check(
      "The requested page verifies a legacy child against its off-page parent without reading unrelated requests",
      allowed.tasks.length === 1 &&
        allowed.tasks[0]?.id === legacyChild.id &&
        !allowed.messages.some(({ id }) => id === legacyRequest.id || id === privateSource.id) &&
        proofReads.length === 1 &&
        proofReads[0]?.join() === [legacyRequest.id, privateSource.id].sort().join(),
    );
    check(
      "An off-page hidden ancestor source still blocks a legacy child",
      readBoundedTasks("member", deniedAgents, true).tasks.length === 0,
    );
    proofReads.length = 0;
    const owner = readBoundedTasks("owner", new Set(), true);
    check(
      "An unrestricted owner gets page tasks without a request-message lookup",
      owner.tasks.length === 1 && owner.tasks[0]?.id === legacyChild.id && proofReads.length === 0,
    );
    check(
      "A legacy client that does not request page tasks still gets authorized off-page tasks",
      readBoundedTasks("member", new Set(), false).tasks.some(({ id }) => id === unrelatedTask.id),
    );
  } finally {
    channels.store.messagesById = messagesById;
  }

  const legacyReplyTarget = await addMessage(
    legacyChannel,
    { kind: "agent", id: targetAgent.id, name: targetAgent.name },
    "The release manifests are ready.",
  );
  const replySender = { kind: "agent" as const, id: reader.id, name: reader.name };
  const parentAssignment = {
    id: "legacy-parent-first-assignment",
    channelId: legacyChannel.id,
    taskId: legacyRoot.id,
    agentId: reader.id,
    taskRevision: 0,
    requestMessageId: legacyRequest.id,
    resources: [],
    deliveryId: null,
    turnId: "legacy-parent-first-turn",
    state: "completed" as const,
    throughSequence: legacyRequest.sequence,
    summaryVersion: 0,
    awaitedTaskIds: [],
    pendingRevision: null,
    pendingOutcome: null,
  };
  const replyId = `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`;
  const savedLegacyReply: ChannelMessage = {
    ...legacyRequest,
    id: replyId,
    taskId: legacyRoot.id,
    author: replySender,
    message: {
      ...legacyRequest.message,
      id: replyId,
      author: "assistant",
      text: "Did the file names change?",
      replyToMessageId: legacyReplyTarget.id,
      turnId: parentAssignment.turnId,
    },
  };
  const legacyReplyTask = {
    ...legacyChild,
    id: "legacy-reply-answer",
    sourceMessageIds: [replyId],
    requestMessageId: replyId,
    instruction: `${replySender.name}: ${savedLegacyReply.message.text}`,
    expectedResult: channelReplyExpectedResult(replySender),
  };
  channels.store.update(channels.store.get(legacyChannel.id), {
    tasks: [{ ...legacyRoot, dependencies: [legacyReplyTask.id] }, legacyReplyTask, blocker],
    messages: [savedLegacyReply],
    assignments: [parentAssignment],
  });
  const replyPage = readLegacyTasks(new Set());
  check(
    "A legacy reply keeps its task and wait when its own request and parent are visible",
    replyPage.tasks.some(({ id, requestMessageId }) => id === legacyReplyTask.id && requestMessageId === replyId) &&
      replyPage.waits?.some(({ taskId }) => taskId === legacyReplyTask.id) === true,
  );
  check(
    "A legacy reply is hidden from a member who cannot see the sender or the recipient's message",
    [reader.id, targetAgent.id].every(
      (id) => !readLegacyTasks(new Set([id])).tasks.some((task) => task.id === legacyReplyTask.id),
    ),
  );
  channels.store.captureMessage(channels.store.get(legacyChannel.id), { ...savedLegacyReply, taskId: blocker.id });
  check(
    "A visible reply without its saved parent link does not verify the answer task",
    !readLegacyTasks(new Set()).tasks.some(({ id }) => id === legacyReplyTask.id),
  );

  const secondChild = { ...legacyChild, id: "legacy-second-delegation", instruction: "Check the release signatures." };
  const resumedParent = { ...legacyRoot, revision: 1, dependencies: [legacyChild.id, secondChild.id] };
  const resumedAssignment = {
    ...parentAssignment,
    id: "legacy-parent-resumed-assignment",
    taskRevision: 1,
    turnId: "legacy-parent-resumed-turn",
    awaitedTaskIds: [legacyChild.id],
  };
  channels.store.update(channels.store.get(legacyChannel.id), {
    tasks: [resumedParent, secondChild],
    assignments: [resumedAssignment],
  });
  const resumedPage = readLegacyTasks(deniedAgents);
  check(
    "A second legacy delegation stays visible after a same-owner parent resume with the same request",
    resumedPage.tasks.some(({ id, instruction }) => id === secondChild.id && instruction === secondChild.instruction) &&
      resumedPage.waits?.some(({ taskId }) => taskId === secondChild.id) === true,
  );
  channels.store.update(channels.store.get(legacyChannel.id), {
    assignments: [{ ...parentAssignment, turnId: null }],
  });
  check(
    "Missing accepted assignment history does not verify the resumed legacy delegation",
    !readLegacyTasks(new Set()).tasks.some(({ id }) => id === secondChild.id),
  );
  channels.store.update(channels.store.get(legacyChannel.id), {
    assignments: [parentAssignment, { ...resumedAssignment, id: "legacy-conflicting-owner", agentId: hiddenAgent.id }],
  });
  check(
    "Conflicting owner history does not verify the resumed legacy delegation",
    !readLegacyTasks(new Set()).tasks.some(({ id }) => id === secondChild.id),
  );

  const stopChannel = await createChannel("Legacy stop and resume", "", [reader.id, targetAgent.id, hiddenAgent.id]);
  const stopRequest = await addMessage(stopChannel, personAuthor, "Check the stopped release work.");
  const stopParent = {
    ...legacyRoot,
    id: "legacy-stopped-parent",
    rootTaskId: "legacy-stopped-parent",
    channelId: stopChannel.id,
    requestMessageId: stopRequest.id,
    sourceMessageIds: [stopRequest.id],
    instruction: stopRequest.message.text,
    dependencies: [],
  };
  const stopBlocker = {
    ...stopParent,
    id: "legacy-stop-blocker",
    rootTaskId: "legacy-stop-blocker",
    ownerAgentId: targetAgent.id,
    state: "running" as const,
  };
  const initialStopAssignment = {
    ...parentAssignment,
    id: "legacy-stop-first-assignment",
    channelId: stopChannel.id,
    taskId: stopParent.id,
    requestMessageId: stopRequest.id,
  };
  channels.store.update(channels.store.get(stopChannel.id), {
    tasks: [stopParent, stopBlocker],
    assignments: [
      initialStopAssignment,
      {
        ...initialStopAssignment,
        id: "legacy-stop-blocking-assignment",
        taskId: stopBlocker.id,
        agentId: targetAgent.id,
        state: "running",
        turnId: null,
      },
    ],
  });
  await channelTaskAction(stopChannel.id, stopParent.id, "stop", PERSON);
  const stopped = channels.store.task(stopChannel.id, stopParent.id);
  assert.ok(stopped?.state === "paused" && stopped.revision === 1);
  const afterStopChild = {
    ...legacyChild,
    id: "legacy-after-stop-child",
    channelId: stopChannel.id,
    parentTaskId: stopped.id,
    rootTaskId: stopped.id,
    requestMessageId: stopRequest.id,
    sourceMessageIds: [stopRequest.id],
  };
  const afterStopParent = {
    ...stopped,
    state: "waiting" as const,
    error: null,
    revision: 2,
    dependencies: [afterStopChild.id],
  };
  const afterStopAssignment = {
    ...initialStopAssignment,
    id: "legacy-stop-resumed-assignment",
    taskRevision: 2,
    turnId: "legacy-stop-resumed-turn",
  };
  const gapParent = {
    ...afterStopParent,
    id: "legacy-unexplained-gap",
    rootTaskId: "legacy-unexplained-gap",
    dependencies: ["legacy-gap-child"],
  };
  const gapChild = { ...afterStopChild, id: "legacy-gap-child", parentTaskId: gapParent.id, rootTaskId: gapParent.id };
  channels.store.update(channels.store.get(stopChannel.id), {
    tasks: [afterStopParent, afterStopChild, gapParent, gapChild],
    assignments: [
      afterStopAssignment,
      { ...initialStopAssignment, id: "legacy-gap-first", taskId: gapParent.id },
      { ...afterStopAssignment, id: "legacy-gap-resumed", taskId: gapParent.id },
    ],
  });
  const afterStopPage = readLegacyTasks(deniedAgents, stopChannel.id);
  check(
    "A legacy delegation and its wait stay visible when a saved stop proves the missing assignment revision",
    afterStopPage.tasks.some(({ id }) => id === afterStopChild.id) &&
      afterStopPage.waits?.some(({ taskId }) => taskId === afterStopChild.id) === true,
  );
  check(
    "A stop for a different task cannot verify an otherwise unexplained assignment gap",
    !afterStopPage.tasks.some(({ id }) => id === gapChild.id) &&
      !afterStopPage.waits?.some(({ taskId }) => taskId === gapChild.id),
  );
  await channelTaskAction(stopChannel.id, afterStopChild.id, "stop", MEMBER);
  const stoppedChild = readLegacyTasks(deniedAgents, stopChannel.id).tasks.find(({ id }) => id === afterStopChild.id);
  check(
    "A joined member still sees a stopped legacy child that has not started a turn",
    stoppedChild?.state === "paused" && stoppedChild.revision === 1,
  );
  await channelTaskAction(stopChannel.id, afterStopChild.id, "resume", MEMBER);
  const resumedChildPage = readLegacyTasks(deniedAgents, stopChannel.id);
  const resumedChild = resumedChildPage.tasks.find(({ id }) => id === afterStopChild.id);
  check(
    "Resuming the same legacy child restores its wait with the original owner and request",
    resumedChild?.revision === 2 &&
      resumedChild.ownerAgentId === afterStopChild.ownerAgentId &&
      resumedChild.requestMessageId === afterStopChild.requestMessageId &&
      resumedChildPage.waits?.some(({ taskId }) => taskId === afterStopChild.id) === true,
  );
  channels.store.update(channels.store.get(stopChannel.id), {
    assignments: [
      {
        ...afterStopAssignment,
        id: "legacy-child-resumed-assignment",
        taskId: afterStopChild.id,
        agentId: targetAgent.id,
        turnId: "legacy-child-resumed-turn",
      },
    ],
  });
  check(
    "An accepted assignment on the resumed legacy child preserves its delegation",
    readLegacyTasks(deniedAgents, stopChannel.id).tasks.some(({ id }) => id === afterStopChild.id),
  );

  const rootProofChannel = await createChannel("Legacy root task proof", "", [
    reader.id,
    targetAgent.id,
    hiddenAgent.id,
  ]);
  const rootRequest = await addMessage(rootProofChannel, personAuthor, "Prepare the signed release.");
  const rootSource = await addMessage(rootProofChannel, hiddenAuthor, "The draft release notes.");
  const rootTask = {
    ...legacyRoot,
    id: "legacy-root-proof",
    rootTaskId: "legacy-root-proof",
    channelId: rootProofChannel.id,
    requestMessageId: rootRequest.id,
    sourceMessageIds: [rootRequest.id],
    instruction: rootRequest.message.text,
    ownerAgentId: reader.id,
    dependencies: [],
    state: "running" as const,
  };
  const transferAssignment = {
    ...parentAssignment,
    id: "legacy-root-proof-assignment",
    channelId: rootProofChannel.id,
    taskId: rootTask.id,
    agentId: reader.id,
    requestMessageId: rootRequest.id,
    state: "interrupted" as const,
  };
  const siblingRoot = {
    ...rootTask,
    id: "legacy-root-proof-sibling",
    rootTaskId: "legacy-root-proof-sibling",
    ownerAgentId: hiddenAgent.id,
  };
  const transferredRoot = {
    ...rootTask,
    revision: 1,
    state: "paused" as const,
    ownerAgentId: targetAgent.id,
    instruction: "Sign the approved release.",
    expectedResult: "The signed release.",
    sourceMessageIds: [rootSource.id],
  };
  channels.store.update(channels.store.get(rootProofChannel.id), {
    tasks: [rootTask, siblingRoot],
    assignments: [transferAssignment],
  });
  channels.store.update(channels.store.get(rootProofChannel.id), { tasks: [transferredRoot] });
  const rootTaskFor = (hidden: ReadonlySet<string>) =>
    readLegacyTasks(hidden, rootProofChannel.id).tasks.find(({ id }) => id === rootTask.id);
  const visibleRootTask = () => rootTaskFor(new Set());
  check(
    "A joined member can see a paused legacy root after a verified transfer",
    visibleRootTask()?.instruction === transferredRoot.instruction && visibleRootTask()?.state === "paused",
  );
  check(
    "A legacy transfer stays hidden if its previous owner or source is hidden",
    !rootTaskFor(new Set([reader.id])) && !rootTaskFor(deniedAgents),
  );
  channels.store.update(channels.store.get(rootProofChannel.id), {
    assignments: [{ ...transferAssignment, turnId: null }],
  });
  check("A legacy transfer without an accepted prior assignment stays hidden", !visibleRootTask());
  channels.store.update(channels.store.get(rootProofChannel.id), { assignments: [transferAssignment] });

  const rootFollowUp = await addMessage(rootProofChannel, personAuthor, "Continue with the stable release.");
  const followedRoot = {
    ...transferredRoot,
    revision: 2,
    requestMessageId: rootFollowUp.id,
    sourceMessageIds: [...transferredRoot.sourceMessageIds, rootFollowUp.id],
  };
  const followedSibling = {
    ...siblingRoot,
    revision: 1,
    state: "paused" as const,
    requestMessageId: rootFollowUp.id,
    sourceMessageIds: [...siblingRoot.sourceMessageIds, rootFollowUp.id],
  };
  channels.store.update(channels.store.get(rootProofChannel.id), {
    tasks: [followedRoot, followedSibling],
    messages: [{ ...rootFollowUp, taskId: rootTask.id }],
  });
  check(
    "A joined member can see the retained legacy instruction after a verified follow-up",
    visibleRootTask()?.instruction === transferredRoot.instruction &&
      visibleRootTask()?.requestMessageId === rootFollowUp.id,
  );
  check(
    "One saved legacy follow-up can verify sibling roots with the same request",
    readLegacyTasks(new Set(), rootProofChannel.id).tasks.some(
      ({ id, requestMessageId }) => id === siblingRoot.id && requestMessageId === rootFollowUp.id,
    ),
  );
  const mismatchedFollowUp = await addMessage(rootProofChannel, personAuthor, "Unrelated later request.");
  channels.store.update(channels.store.get(rootProofChannel.id), {
    tasks: [
      {
        ...followedRoot,
        revision: 3,
        requestMessageId: mismatchedFollowUp.id,
        sourceMessageIds: [...followedRoot.sourceMessageIds, mismatchedFollowUp.id],
      },
    ],
  });
  check("An unrelated legacy follow-up cannot verify the retained root instruction", !visibleRootTask());

  const sameTextRoot = {
    ...rootTask,
    id: "legacy-root-same-text",
    rootTaskId: "legacy-root-same-text",
    ownerAgentId: hiddenAgent.id,
  };
  channels.store.update(channels.store.get(rootProofChannel.id), {
    tasks: [sameTextRoot],
    assignments: [
      {
        ...transferAssignment,
        id: "legacy-root-same-text-assignment",
        taskId: sameTextRoot.id,
        agentId: hiddenAgent.id,
      },
    ],
  });
  channels.store.update(channels.store.get(rootProofChannel.id), {
    tasks: [
      {
        ...sameTextRoot,
        revision: 1,
        ownerAgentId: targetAgent.id,
        state: "paused",
        expectedResult: "The earlier agent's private result brief.",
      },
    ],
  });
  check(
    "Matching request text cannot expose a legacy transfer from a hidden owner",
    readLegacyTasks(new Set(), rootProofChannel.id).tasks.some(({ id }) => id === sameTextRoot.id) &&
      !readLegacyTasks(deniedAgents, rootProofChannel.id).tasks.some(({ id }) => id === sameTextRoot.id),
  );
  channels.store.update(channels.store.get(stopChannel.id), {
    tasks: [{ ...stopped, ownerAgentId: hiddenAgent.id }],
  });
  channels.store.update(channels.store.get(stopChannel.id), { tasks: [afterStopParent] });
  check(
    "A conflicting owner snapshot at the stopped revision keeps the legacy delegation hidden",
    !readLegacyTasks(new Set(), stopChannel.id).tasks.some(({ id }) => id === afterStopChild.id),
  );

  const paginationChannel = await createChannel("Long history", "", [reader.id]);
  const oldest = await addMessage(paginationChannel, personAuthor, "First saved message.");
  channels.store.update(channels.store.get(paginationChannel.id), {
    messages: Array.from({ length: 101 }, (_, index) => {
      const id = randomUUID();
      return { ...oldest, id, message: { ...oldest.message, id, text: `History entry ${index}.` } };
    }),
  });
  const olderExtent = channels.store.olderExtent.bind(channels.store);
  let historyExtentReads = 0;
  channels.store.olderExtent = (channelId, before) => {
    if (channelId === paginationChannel.id) historyExtentReads++;
    return olderExtent(channelId, before);
  };
  try {
    const latest = payload(
      await invoke("history-page-newest", reader.id, readHistory({ channelId: paginationChannel.id })),
      historyPage,
    );
    assert.ok(latest.olderCursor);
    const earlier = payload(
      await invoke(
        "history-page-older",
        reader.id,
        readHistory({ channelId: paginationChannel.id, beforeSequence: latest.olderCursor }),
      ),
      historyPage,
    );
    check(
      "Channel history returns older messages without counting them",
      historyExtentReads === 0 && earlier.messages.some(({ id }) => id === oldest.id) && earlier.olderCursor === null,
    );
  } finally {
    channels.store.olderExtent = olderExtent;
  }

  const sourceState = () => {
    const { revision: _revision, ...channel } = channels.store.get(source.id);
    return { channel, memories: channels.memories.list(source.id) };
  };
  const targetState = () => ({
    channel: channels.store.get(target.id),
    messages: channels.store.messages(target.id),
    tasks: channels.store.tasks(target.id),
    memories: channels.memories.list(target.id),
  });
  const sourceBeforeWrongWrite = structuredClone(sourceState());
  const targetBeforeWrongWrite = structuredClone(targetState());
  const wrongWrite = await invoke(
    "write-wrong-channel",
    reader.id,
    { tool: "channel_set_instructions", args: { channelId: target.id, instructions: "Unexpected instruction." } },
    channelSource,
  );
  assert.deepEqual(sourceState(), sourceBeforeWrongWrite);
  assert.deepEqual(targetState(), targetBeforeWrongWrite);
  check(
    "A write that names another channel leaves both channels intact",
    !wrongWrite.success && wrongWrite.text.includes("only change the active channel"),
  );

  const fromExternal = { kind: "external" as const, connectionId: connection.connectionId };
  const directBackground = await invoke(
    "external-start-task",
    reader.id,
    { tool: "start_task", args: { title: "External task", brief: "Read the target channel." } },
    fromExternal,
  );
  check(
    "An external chat cannot start a task directly",
    !directBackground.success && directBackground.text.includes("Start a task only from your own chat."),
  );

  const teammateSend = await invoke(
    "external-send-to-teammate",
    reader.id,
    {
      tool: "send_message",
      args: {
        recipientAgentIds: [targetAgent.id],
        text: stepText("external-teammate-start-task"),
        expectsReply: false,
      },
    },
    fromExternal,
    {
      "external-teammate-start-task": {
        tool: "start_task",
        args: { title: "Teammate task", brief: stepText("external-teammate-task-read") },
      },
      "external-teammate-task-read": readHistory({ channelId: target.id }),
    },
  );
  assert.ok(teammateSend.success, teammateSend.text);
  const teammateBackground = payload(await resultForStep("external-teammate-start-task"), startedTask);
  const teammateTaskRead = await resultForStep("external-teammate-task-read");
  await waitFor(
    "the teammate's task to finish",
    () => agents.readTask(targetAgent.id, teammateBackground.taskId).activeTurnId === null,
  );
  const taskFollowUp = await invoke("external-task-follow-up", targetAgent.id, readHistory({ channelId: target.id }), {
    kind: "side",
    taskId: teammateBackground.taskId,
  });
  check(
    "A teammate's background task and its later local turn keep the external chat's read limit",
    !teammateTaskRead.success &&
      teammateTaskRead.text === external.text &&
      !taskFollowUp.success &&
      taskFollowUp.text === external.text,
  );

  for (const selfStart of [false, true]) {
    const step = selfStart ? "self-started-task" : "owner-started-task";
    const read = `${step}-read`;
    const task = payload(
      await invoke(
        step,
        reader.id,
        {
          tool: "start_task",
          args: { title: "Read history", brief: stepText(read) },
          ...(selfStart ? { selfStart } : {}),
        },
        { kind: "direct", sender: PERSON },
        { [read]: readHistory({ channelId: target.id }) },
      ),
      startedTask,
    );
    const result = await resultForStep(read);
    await waitFor("the history task to finish", () => agents.readTask(reader.id, task.taskId).activeTurnId === null);
    check(
      selfStart ? "A self-started task needs a verified requester" : "An owner can start a task that reads history",
      selfStart ? !result.success && result.text.includes("no verified requester") : result.success,
    );
  }

  const memberTask = payload(
    await invoke(
      "member-start-task",
      reader.id,
      { tool: "start_task", args: { title: "Member task", brief: stepText("member-task-first-read") } },
      { kind: "direct", sender: MEMBER },
      { "member-task-first-read": readHistory({ channelId: hidden.id }) },
    ),
    startedTask,
  );
  const memberTaskRead = await resultForStep("member-task-first-read");
  await waitFor(
    "the member's task to finish",
    () => agents.readTask(reader.id, memberTask.taskId).activeTurnId === null,
  );
  const memberTaskFollowUp = await invoke("member-task-follow-up", reader.id, readHistory({ channelId: hidden.id }), {
    kind: "side",
    taskId: memberTask.taskId,
  });
  check(
    "A local follow-up keeps the member's channel visibility limits for the same task",
    !memberTaskRead.success &&
      memberTaskRead.text === missingChannel.text &&
      !memberTaskFollowUp.success &&
      memberTaskFollowUp.text === missingChannel.text,
  );

  for (const retry of [
    { name: "member", origin: undefined, refusal: missingChannel.text },
    { name: "external", origin: "external-chat", refusal: external.text },
    { name: "unverified", origin: "unverified-channel-return", refusal: "no verified requester" },
  ] as const) {
    const task = payload(
      await invoke(`retry-task-${retry.name}`, reader.id, {
        tool: "start_task",
        args: { title: "Local task", brief: "Prepare a short answer." },
      }),
      startedTask,
    );
    await idle(reader.id);
    const turnId = randomUUID();
    if (retry.origin) {
      const prior = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "user" },
          senderMember: PERSON,
          taskRequestOrigin: retry.origin,
          recipientAgentIds: [reader.id],
          text: "Another input in the failed turn.",
        }),
      );
      const [delivery] = prior.deliveries;
      assert.ok(delivery);
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
      await runCauseEffect(mailbox.markTerminal(delivery.id, "completed"));
    }
    const input = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: reader.id },
        requesterIds: [],
        taskId: task.taskId,
        recipientAgentIds: [reader.id],
        text: "Finish the local task.",
      }),
    );
    const [delivery] = input.deliveries;
    assert.ok(delivery);
    await runCauseEffect(mailbox.markStarting(delivery.id));
    await runCauseEffect(mailbox.markRunning(delivery.id, turnId));
    await runCauseEffect(mailbox.markTerminal(delivery.id, "failed", "Provider unavailable."));
    await runCauseEffect(agents.retryTurn({ agentId: reader.id, turnId }, MEMBER.id));
    const reportDelivery = await waitFor("the retried task report", () => {
      const retried = mailbox.getDelivery(delivery.id)?.delivery;
      return retried?.turnId ? mailbox.deliveryForKey(`task-report:${retried.turnId}`) : null;
    });
    const reportMessage = z
      .object({
        messages: z.array(
          z.object({
            id: z.string(),
            requesterIds: z.array(z.string()).optional(),
            taskRequestOrigin: z.string().optional(),
          }),
        ),
      })
      .parse(database.readMailboxState())
      .messages.find(({ id }) => id === reportDelivery.delivery.messageId);
    assert.deepEqual(reportMessage?.requesterIds, [MEMBER.id]);
    assert.equal(reportMessage?.taskRequestOrigin, retry.origin);
    const followUp = await invoke(
      `retry-task-follow-up-${retry.name}`,
      reader.id,
      readHistory({ channelId: hidden.id }),
      {
        kind: "side",
        taskId: task.taskId,
      },
    );
    check(
      `The task report and later task turn keep ${retry.name} retry restrictions`,
      !followUp.success && followUp.text.includes(retry.refusal),
    );
  }

  const ownTurn = payload(
    await invoke(
      "self-started-create-agent",
      reader.id,
      {
        ...createAgentForStep("Background delegate", "self-started-created-agent-read"),
        selfStart: true,
        nextStep: "self-started-send-message",
      },
      { kind: "side", taskId: memberTask.taskId },
      {
        "self-started-created-agent-read": readHistory({ channelId: hidden.id }),
        "self-started-send-message": {
          tool: "send_message",
          args: { recipientAgentIds: [targetAgent.id], text: stepText("self-started-teammate-read") },
        },
        "self-started-teammate-read": { ...readHistory({ channelId: hidden.id }), nextStep: "self-started-reply" },
        "self-started-reply": {
          tool: "send_message",
          args: { recipientAgentIds: [reader.id], text: "Answer for the self-started task.", expectsReply: false },
        },
      },
    ),
    z.object({ id: z.string() }),
  );
  const createdAgentRead = await resultForStep("self-started-created-agent-read");
  const ownTurnRequest = payload(await resultForStep("self-started-send-message"), z.object({ messageId: z.string() }));
  const ownTurnTeammateRead = await resultForStep("self-started-teammate-read");
  const reply = payload(await resultForStep("self-started-reply"), z.object({ messageId: z.string() }));
  const childRequest = mailbox
    .conversationMessages(ownTurn.id)
    .find(({ text }) => text.includes(stepText("self-started-created-agent-read")))?.exchange;
  const replyDelivery = mailbox.deliveryForMessage(reply.messageId, reader.id);
  check(
    "Requests from a self-started turn keep the member and the task that receives the reply",
    childRequest?.direction === "incoming" &&
      childRequest.senderTaskId === memberTask.taskId &&
      mailbox.requesterIds(childRequest.messageId).includes(MEMBER.id) &&
      mailbox.requesterIds(ownTurnRequest.messageId).includes(MEMBER.id) &&
      !createdAgentRead.success &&
      createdAgentRead.text === missingChannel.text &&
      !ownTurnTeammateRead.success &&
      ownTurnTeammateRead.text === missingChannel.text &&
      replyDelivery !== null &&
      mailbox.taskIdForDelivery(replyDelivery.delivery.id) === memberTask.taskId,
  );
  await idle(targetAgent.id);

  const unlinkedCreate = await invoke(
    "unlinked-create-agent",
    reader.id,
    {
      ...createAgentForStep("Unlinked delegate", "unlinked-created-agent-read"),
      selfStart: true,
      nextStep: "unlinked-send-message",
    },
    { kind: "direct" },
    {
      "unlinked-created-agent-read": readHistory({ channelId: target.id }),
      "unlinked-send-message": {
        tool: "send_message",
        args: { recipientAgentIds: [targetAgent.id], text: stepText("unlinked-teammate-read"), expectsReply: false },
      },
      "unlinked-teammate-read": readHistory({ channelId: target.id }),
    },
  );
  assert.ok(unlinkedCreate.success, unlinkedCreate.text);
  const unlinkedSend = await resultForStep("unlinked-send-message");
  assert.ok(unlinkedSend.success, unlinkedSend.text);
  const unlinkedReads = await Promise.all([
    resultForStep("unlinked-created-agent-read"),
    resultForStep("unlinked-teammate-read"),
  ]);
  check(
    "A self-started turn with no linked requester cannot pass channel reads to either agent",
    unlinkedReads.every(({ success, text }) => !success && text.includes("no verified requester")),
  );
  await idle(targetAgent.id);

  const emptyHistory = await createChannel("Member history", "", []);
  const emptyHistoryMessage = await addMessage(emptyHistory, personAuthor, "Retained message in an empty channel.");
  const beforeRevocation = payload(
    await invoke("member-empty-channel", reader.id, readHistory({ channelId: emptyHistory.id }), remote),
    historyPage,
  );
  const remoteSideTask = await runCauseEffect(
    agents.startTask({ agentId: reader.id, text: "Member side task." }, MEMBER),
  );
  await idle(reader.id);
  revoked.add(MEMBER.id);
  const afterRevocation = await invoke(
    "revoked-task-requester",
    reader.id,
    readHistory({ channelId: emptyHistory.id, messageId: emptyHistoryMessage.id }),
    { kind: "side", taskId: remoteSideTask.id },
  );
  revoked.delete(MEMBER.id);
  check(
    "Revocation also denies access to retained history in a channel with no members",
    beforeRevocation.messages.some(({ id }) => id === emptyHistoryMessage.id) &&
      !afterRevocation.success &&
      afterRevocation.text === missingChannel.text,
  );

  for (const { sender, late, retried, earlyOwner } of [
    { sender: PERSON, late: false },
    { sender: MEMBER, late: false },
    { sender: null, late: false },
    { sender: PERSON, late: true },
    { sender: PERSON, late: true, retried: true },
    { sender: MEMBER, late: true, earlyOwner: true },
    { sender: MEMBER, late: true, earlyOwner: true, retried: true },
  ]) {
    const turnId = randomUUID();
    const step = `legacy-teammate-${late ? `late-${sender?.id}` : (sender?.id ?? "unlinked")}${retried ? "-retried" : ""}`;
    const lateDelivery = late && sender ? await queueUserDelivery(reader.id, sender) : null;
    const original = earlyOwner ? await queueUserDelivery(reader.id, PERSON) : null;
    if (original) {
      await runCauseEffect(mailbox.markStarting(original));
      await runCauseEffect(mailbox.markRunning(original, turnId));
      await runCauseEffect(mailbox.markTerminal(original, retried ? "failed" : "completed"));
    }
    if (sender && !late) await recordCompletedUserDelivery(reader.id, turnId, sender);
    await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: reader.id },
        recipientAgentIds: [targetAgent.id],
        text: stepText(step),
        expectsReply: false,
        idempotencyKey: `${reader.threadId}:${turnId}:fixture-call`,
      }),
    );
    if (lateDelivery) {
      await runCauseEffect(mailbox.markSteering(lateDelivery, turnId));
      await runCauseEffect(mailbox.markRunning(lateDelivery, turnId));
      await runCauseEffect(mailbox.markTerminal(lateDelivery, retried ? "failed" : "completed"));
      if (retried) {
        await runCauseEffect(agents.retryTurn({ agentId: reader.id, turnId }));
        const delivery = await waitFor("the requeued message to finish", () => {
          const retried = mailbox.getDelivery(lateDelivery)?.delivery;
          return retried?.status === "completed" ? retried : null;
        });
        assert.notEqual(delivery.turnId, turnId);
        assert.equal(mailbox.steeredIntoOtherWork(delivery.id), false);
        assert.equal(Object.hasOwn(delivery, "retryProvenance"), false);
        await idle(reader.id);
      }
    }
    await writePlan({ [step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(agents.sendMessage({ agentId: targetAgent.id, text: "Process the queued message." }, PERSON));
    const result = await resultForStep(step);
    await idle(targetAgent.id);
    check(
      earlyOwner
        ? `A later member steer cannot narrow an earlier owner delegation${retried ? " after retry" : ""}`
        : late
          ? `A later steered owner message cannot verify an earlier request${retried ? " after retry" : ""}`
          : sender
            ? `A legacy teammate request keeps the ${sender.name} turn's access`
            : "An unlinked legacy request cannot read history",
      earlyOwner || (sender === PERSON && !late)
        ? result.success
        : !result.success &&
            (sender === MEMBER ? result.text === missingChannel.text : result.text.includes("no verified requester")),
    );
  }

  for (const notice of ["legacy-member", "new-member", "new-unverified", "missing-request"] as const) {
    const step = `failure-notice-${notice}`;
    const turnId = randomUUID();
    const memberNotice = notice === "legacy-member" || notice === "new-member";
    const newNotice = notice === "new-member" || notice === "new-unverified";
    if (memberNotice) await recordCompletedUserDelivery(reader.id, turnId, MEMBER);
    let requestId: string = randomUUID();
    if (notice !== "missing-request") {
      const failed = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "agent", agentId: reader.id },
          recipientAgentIds: [targetAgent.id],
          text: "Teammate work that failed.",
          idempotencyKey: `${reader.threadId}:${turnId}:fixture-call`,
        }),
      );
      requestId = failed.messageId;
      const [delivery] = failed.deliveries;
      assert.ok(delivery);
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markTerminal(delivery.id, "failed", stepText(step)));
      if (newNotice) {
        assert.equal(
          await runCauseEffect(
            mailbox.answerFailedRequest(
              delivery.id,
              () => false,
              () => true,
            ),
          ),
          reader.id,
        );
        const saved = mailbox.deliveryForKey(`failed-request:${delivery.id}`);
        assert.ok(saved);
        assert.deepEqual(mailbox.requesterIds(saved.delivery.messageId), memberNotice ? [MEMBER.id] : []);
      }
    }
    if (!newNotice)
      await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "agent", agentId: targetAgent.id },
          recipientAgentIds: [reader.id],
          text: stepText(step),
          replyToMessageId: requestId,
          expectsReply: false,
          idempotencyKey: `failed-request:${randomUUID()}`,
        }),
      );
    await writePlan({ [step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(agents.sendMessage({ agentId: reader.id, text: "Process the failure notice." }, PERSON));
    const result = await resultForStep(step);
    await idle(reader.id);
    check(
      `A failure notice with ${notice.replaceAll("-", " ")} provenance cannot widen channel access`,
      !result.success &&
        (memberNotice ? result.text === missingChannel.text : result.text.includes("no verified requester")),
    );
  }

  for (const { externalOrigin, restart } of [
    { externalOrigin: false, restart: false },
    { externalOrigin: true, restart: false },
    { externalOrigin: false, restart: true },
    { externalOrigin: true, restart: true },
  ]) {
    const mode = restart ? "restarted" : "resumed";
    const step = `${mode}-${externalOrigin ? "external" : "member"}-request`;
    const priorTurn = randomUUID();
    const enqueue = async (sender: typeof PERSON, text: string, fromExternalChat = false) => {
      const {
        deliveries: [delivery],
      } = await runCauseEffect(
        mailbox.enqueue({
          sender: { kind: "user" },
          senderMember: sender,
          ...(fromExternalChat ? { taskRequestOrigin: "external-chat" } : {}),
          recipientAgentIds: [reader.id],
          text,
          replyToMessageId: null,
        }),
      );
      assert.ok(delivery);
      await runCauseEffect(mailbox.markStarting(delivery.id));
      await runCauseEffect(mailbox.markRunning(delivery.id, priorTurn));
      return delivery.id;
    };
    const finished = await enqueue(MEMBER, "The first request was answered.", externalOrigin);
    const resumed = await enqueue(PERSON, stepText(step));
    await runCauseEffect(mailbox.markTerminal(finished, "completed"));
    if (restart) {
      assert.ok(await runCauseEffect(mailbox.requeueAfterRestart(resumed, false, true, remotePerson)));
      assert.equal(mailbox.getDelivery(resumed)?.restartedTurnId, priorTurn);
    } else {
      await runCauseEffect(
        mailbox.requeueRefused(resumed, { turnId: priorTurn, previousTurnIds: [priorTurn], workSteps: stepText(step) }),
      );
    }
    await writePlan({ [step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(agents.sendMessage({ agentId: reader.id, text: "Continue the remaining work." }, PERSON));
    const result = await resultForStep(step);
    await idle(reader.id);
    check(
      externalOrigin
        ? `A ${mode} turn keeps the external origin of a completed request`
        : `A ${mode} turn keeps the visibility of a completed member request`,
      !result.success &&
        result.text === (externalOrigin ? external.text : missingChannel.text) &&
        mailbox.getDelivery(finished)?.delivery.status === "completed",
    );
  }

  const heldExternalRequest = payload(teammateSend, z.object({ messageId: z.string() }));
  for (const recoverExternal of [false, true]) {
    const task = await runCauseEffect(agents.startTask({ agentId: reader.id, text: "Legacy task fixture." }, PERSON));
    await idle(reader.id);
    await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: reader.id },
        taskId: task.id,
        recipientAgentIds: [reader.id],
        text: "Saved task input.",
        replyToMessageId: null,
        idempotencyKey: `${recoverExternal ? "start-task" : "message-task"}:${randomUUID()}`,
        ...(recoverExternal ? { heldRequestIds: [heldExternalRequest.messageId] } : {}),
      }),
    );
    const legacy = await invoke(
      recoverExternal ? "legacy-task-external" : "legacy-task-unverified",
      reader.id,
      readHistory({ channelId: target.id }),
      { kind: "side", taskId: task.id },
    );
    check(
      recoverExternal
        ? "A legacy task recovers the external origin of its held request"
        : "A legacy task with no requester metadata denies cross-channel reads",
      !legacy.success &&
        (recoverExternal ? legacy.text === external.text : legacy.text.includes("no verified requester")),
    );
  }

  const memberCreatedAgent = await invoke(
    "member-create-agent",
    reader.id,
    createAgentForStep("Member delegate", "member-created-agent-mixed"),
    remoteChannelSource,
    {
      "member-created-agent-mixed": {
        ...readHistory({ channelId: target.id }),
        nextStep: "member-created-agent-hidden",
      },
      "member-created-agent-hidden": readHistory({ channelId: hidden.id }),
    },
  );
  assert.ok(memberCreatedAgent.success, memberCreatedAgent.text);
  const memberCreatedMixed = payload(await resultForStep("member-created-agent-mixed"), historyPage);
  const memberCreatedHidden = await resultForStep("member-created-agent-hidden");
  check(
    "An agent created from a member's channel task keeps the member's history visibility",
    memberCreatedMixed.messages.some(({ id }) => id === visible.id) &&
      !memberCreatedMixed.messages.some(({ author }) => author.id === hiddenAgent.id) &&
      !memberCreatedHidden.success &&
      memberCreatedHidden.text === hiddenChannel.text,
  );

  const externalCreatedAgent = await invoke(
    "external-task-create-agent",
    targetAgent.id,
    {
      ...createAgentForStep("External delegate", "external-task-created-agent-read"),
      selfStart: true,
      nextStep: "external-task-handoff",
    },
    { kind: "side", taskId: teammateBackground.taskId },
    {
      "external-task-created-agent-read": readHistory({ channelId: target.id }),
      "external-task-handoff": { tool: "send_to_channel", args: { channelId: target.id, text: "External work." } },
    },
  );
  assert.ok(externalCreatedAgent.success, externalCreatedAgent.text);
  const externalCreatedRead = await resultForStep("external-task-created-agent-read");
  const externalTaskHandoff = await resultForStep("external-task-handoff");
  check(
    "A self-started external task cannot hand work to a channel or pass channel reads to a new agent",
    !externalCreatedRead.success &&
      externalCreatedRead.text === external.text &&
      !externalTaskHandoff.success &&
      externalTaskHandoff.text.includes("came from an external chat"),
  );

  const ownerCreatedAgent = await invoke(
    "owner-create-agent",
    reader.id,
    createAgentForStep("Owner delegate", "owner-created-agent-read"),
    { kind: "direct", sender: PERSON },
    { "owner-created-agent-read": readHistory({ channelId: hidden.id }) },
  );
  assert.ok(ownerCreatedAgent.success, ownerCreatedAgent.text);
  const ownerCreatedRead = payload(await resultForStep("owner-created-agent-read"), historyPage);
  check(
    "An agent created from the owner's direct chat can read channel history",
    ownerCreatedRead.channel.id === hidden.id,
  );

  const workflowRead = await invoke("workflow-unverified-read", reader.id, readHistory({ channelId: target.id }), {
    kind: "handoff",
  });
  check(
    "A workflow handoff without a verified requester cannot read another channel",
    !workflowRead.success && workflowRead.text.includes("has no verified requester"),
  );
  const externalWorkflowRead = await invoke(
    "workflow-external-read",
    reader.id,
    readHistory({ channelId: target.id }),
    { kind: "handoff", external: true },
  );
  check(
    "An external workflow handoff keeps the external chat restriction",
    !externalWorkflowRead.success && externalWorkflowRead.text === external.text,
  );

  const returnChannel = await createChannel("Work and return", "", [targetAgent.id]);
  const remotePost = await invoke(
    "remote-send-to-channel",
    reader.id,
    {
      tool: "send_to_channel",
      args: {
        channelId: returnChannel.id,
        recipientAgentIds: [targetAgent.id],
        text: stepText("remote-channel-result"),
      },
    },
    remote,
    {
      "remote-channel-result": { tool: "channel_result", args: { text: stepText("remote-return-mixed") } },
      "remote-return-mixed": { ...readHistory({ channelId: target.id }), nextStep: "remote-return-hidden" },
      "remote-return-hidden": readHistory({ channelId: hidden.id }),
    },
  );
  assert.ok(remotePost.success, remotePost.text);
  const postedResult = await resultForStep("remote-channel-result");
  assert.ok(postedResult.success, postedResult.text);
  const returnMixed = await resultForStep("remote-return-mixed");
  const returnHidden = await resultForStep("remote-return-hidden");
  await idle(reader.id);
  check(
    "A channel result return keeps the remote member's read limits",
    returnMixed.success &&
      returnMixed.text.includes(visible.id) &&
      !returnMixed.text.includes(hiddenInTarget.id) &&
      !returnHidden.success &&
      returnHidden.text === missingChannel.text,
  );
  const ownNote = await invoke(
    "channel-self-note",
    targetAgent.id,
    { tool: "send_message", args: { recipientAgentIds: [targetAgent.id], text: stepText("self-note-main-read") } },
    { kind: "channel", channelId: returnChannel.id, sender: MEMBER },
    {
      "self-note-main-read": { ...readHistory({ channelId: hidden.id }), nextStep: "self-note-visible-main-read" },
      "self-note-visible-main-read": readHistory({ channelId: target.id }),
    },
  );
  const selfNoteRead = await resultForStep("self-note-main-read");
  const selfNoteVisibleRead = await resultForStep("self-note-visible-main-read");
  await idle(targetAgent.id);
  check(
    "A channel agent can send a self-note but its main chat keeps the remote requester's history limits",
    ownNote.success &&
      ownNote.text.includes("OpenBot sent this note to your main chat") &&
      !selfNoteRead.success &&
      selfNoteRead.text === missingChannel.text &&
      selfNoteVisibleRead.success &&
      selfNoteVisibleRead.text.includes(visible.id) &&
      !selfNoteVisibleRead.text.includes(hiddenInTarget.id),
  );
  const legacyNoteStep = "legacy-channel-self-note-read";
  await writePlan({ [legacyNoteStep]: readHistory({ channelId: hidden.id }) });
  await runCauseEffect(
    mailbox.enqueue({
      sender: { kind: "agent", agentId: targetAgent.id },
      senderChannelId: returnChannel.id,
      requesterIds: [ADMIN.id],
      recipientAgentIds: [targetAgent.id],
      text: stepText(legacyNoteStep),
      expectsReply: false,
    }),
  );
  await runCauseEffect(agents.sendQueuedMessage({ agentId: targetAgent.id, text: "Process the queued note." }));
  const legacyNoteRead = await resultForStep(legacyNoteStep);
  await idle(targetAgent.id);
  check(
    "A queued legacy self-note with an admin ID cannot read another channel without verified requester history",
    !legacyNoteRead.success && legacyNoteRead.text.includes("no verified requester"),
  );

  await runCauseEffect(preference.set({ enabled: false }));
  for (const mode of ["limit", "separate-interrupt"] as const) {
    const limitChannel = await createChannel(`Legacy local history ${mode}`, "", [targetAgent.id, hiddenAgent.id]);
    const earlier = await addMessage(limitChannel, hiddenAuthor, "Earlier work before the usage limit.", {
      file: { name: `legacy-${mode}.txt`, text: "Earlier file before the usage limit." },
    });
    const file = earlier.message.attachments?.[0];
    assert.ok(file);
    const step = `legacy-usage-${mode}`;
    const detail = `${step}-detail`;
    const attachment = `${step}-attachment`;
    const request = await addMessage(limitChannel, personAuthor, stepText(step));
    const taskId = randomUUID();
    const task = {
      ...rootTask,
      id: taskId,
      rootTaskId: taskId,
      channelId: limitChannel.id,
      ownerAgentId: targetAgent.id,
      requestMessageId: request.id,
      sourceMessageIds: [request.id],
      instruction: request.message.text,
      dependencies: [],
      revision: 0,
      state: "queued" as const,
    };
    const assignment = {
      id: randomUUID(),
      channelId: limitChannel.id,
      taskId,
      agentId: targetAgent.id,
      taskRevision: 0,
      requestMessageId: request.id,
      resources: [],
      deliveryId: randomUUID(),
      turnId: null,
      state: "starting" as const,
      throughSequence: 0,
      summaryVersion: 0,
      awaitedTaskIds: [],
      pendingRevision: null,
      pendingOutcome: null,
    };
    await writePlan({
      [step]: { ...readHistory(), nextStep: detail },
      [detail]: { ...readHistory({ messageId: earlier.id }), nextStep: attachment },
      [attachment]: readHistory({ attachmentId: file.id }),
    });
    channels.store.update(channels.store.get(limitChannel.id), {
      tasks: [task],
      assignments: [assignment],
      messages: [{ ...request, taskId }],
    });
    if (mode === "limit") {
      assert.ok(await runCauseEffect(channels.requeueForLimit(assignment.deliveryId)));
    } else {
      channels.store.update(channels.store.get(limitChannel.id), { tasks: [{ ...task, revision: 1, error: null }] });
      channels.store.update(channels.store.get(limitChannel.id), {
        assignments: [{ ...assignment, state: "interrupted" }],
      });
    }
    await runCauseEffect(channels.wake(limitChannel.id));
    const page = payload(await resultForStep(step), historyPage.pick({ messages: true }));
    const savedDetail = await resultForStep(detail);
    const savedFile = await resultForStep(attachment);
    await idleChannel(limitChannel.id);
    const resumed = channels.store.task(limitChannel.id, taskId);
    assert.ok(resumed?.revision === 1 && !resumed.restartRequesterIds?.length);
    assert.equal(channels.store.assignment(limitChannel.id, assignment.id)?.state, "interrupted");
    const found = page.messages.some(({ id }) => id === earlier.id);
    check(
      mode === "limit"
        ? "A legacy local task keeps its history and files after a saved usage-limit requeue"
        : "An untracked restart cannot borrow proof from a separately interrupted assignment",
      mode === "limit"
        ? found &&
            payload(savedDetail, messagePart).text === earlier.message.text &&
            payload(savedFile, attachmentFile).name === file.name
        : !found && !savedDetail.success && !savedFile.success,
    );
  }
  const autoResumeChannel = await createChannel("Legacy subtask continuation", "", [targetAgent.id, hiddenAgent.id]);
  const autoResumeEarlier = await addMessage(autoResumeChannel, hiddenAuthor, "Earlier work before the subtask.", {
    file: { name: "legacy-auto-resume.txt", text: "Earlier file before the subtask." },
  });
  const autoResumeFile = autoResumeEarlier.message.attachments?.[0];
  assert.ok(autoResumeFile);
  const autoResumeRequest = await addMessage(autoResumeChannel, personAuthor, "Check the two release files.");
  const autoResumeParentId = randomUUID();
  const autoResumeChildId = randomUUID();
  const autoResumeParent = {
    ...rootTask,
    id: autoResumeParentId,
    rootTaskId: autoResumeParentId,
    channelId: autoResumeChannel.id,
    ownerAgentId: targetAgent.id,
    requestMessageId: autoResumeRequest.id,
    sourceMessageIds: [autoResumeRequest.id],
    instruction: autoResumeRequest.message.text,
    dependencies: [autoResumeChildId],
    revision: 0,
    state: "waiting" as const,
  };
  channels.store.update(channels.store.get(autoResumeChannel.id), {
    tasks: [
      autoResumeParent,
      {
        ...autoResumeParent,
        id: autoResumeChildId,
        parentTaskId: autoResumeParentId,
        ownerAgentId: hiddenAgent.id,
        instruction: stepText("legacy-auto-resume-child"),
        dependencies: [],
        state: "queued",
      },
    ],
    messages: [{ ...autoResumeRequest, taskId: autoResumeParentId }],
  });
  await writePlan({
    "legacy-auto-resume-child": { tool: "channel_result", args: { text: stepText("legacy-auto-resume-parent") } },
    "legacy-auto-resume-parent": { ...readHistory(), nextStep: "legacy-auto-resume-detail" },
    "legacy-auto-resume-detail": {
      ...readHistory({ messageId: autoResumeEarlier.id }),
      nextStep: "legacy-auto-resume-file",
    },
    "legacy-auto-resume-file": readHistory({ attachmentId: autoResumeFile.id }),
  });
  await runCauseEffect(channels.wake(autoResumeChannel.id));
  const autoResumeChildResult = await resultForStep("legacy-auto-resume-child");
  const autoResumePage = payload(
    await resultForStep("legacy-auto-resume-parent"),
    historyPage.pick({ messages: true }),
  );
  const autoResumeDetail = await resultForStep("legacy-auto-resume-detail");
  const autoResumeAttachment = await resultForStep("legacy-auto-resume-file");
  await idleChannel(autoResumeChannel.id);
  const autoResumed = channels.store.task(autoResumeChannel.id, autoResumeParentId);
  check(
    "A legacy local task keeps same-channel history and files after a subtask automatically resumes it",
    autoResumeChildResult.success &&
      autoResumed?.revision === 1 &&
      !autoResumed.restartRequesterIds?.length &&
      autoResumePage.messages.some(({ id }) => id === autoResumeEarlier.id) &&
      payload(autoResumeDetail, messagePart).text === autoResumeEarlier.message.text &&
      payload(autoResumeAttachment, attachmentFile).name === autoResumeFile.name,
  );
  for (const legacyCase of ["local", "member-resume", "replaced-request"] as const) {
    const activeChannel = await createChannel(`Legacy active history ${legacyCase}`, "", [
      targetAgent.id,
      hiddenAgent.id,
    ]);
    const earlier = await addMessage(activeChannel, hiddenAuthor, "Earlier agent output.", {
      file: { name: `legacy-history-${legacyCase}.txt`, text: "Earlier agent attachment." },
    });
    const file = earlier.message.attachments?.[0];
    assert.ok(file);
    const step = `legacy-active-${legacyCase}`;
    const detail = `${step}-detail`;
    const attachment = `${step}-attachment`;
    const oldRequest = await addMessage(activeChannel, personAuthor, stepText(step));
    const taskId = randomUUID();
    const pausedTask = {
      ...rootTask,
      id: taskId,
      rootTaskId: taskId,
      channelId: activeChannel.id,
      ownerAgentId: targetAgent.id,
      requestMessageId: oldRequest.id,
      sourceMessageIds: [oldRequest.id],
      instruction: oldRequest.message.text,
      state: "paused" as const,
    };
    channels.store.update(channels.store.get(activeChannel.id), {
      tasks: [pausedTask],
      messages: [{ ...oldRequest, taskId }],
    });
    if (legacyCase === "replaced-request") {
      const replacement = await addMessage(activeChannel, personAuthor, oldRequest.message.text);
      channels.store.update(channels.store.get(activeChannel.id), {
        tasks: [{ ...pausedTask, revision: 1, requestMessageId: replacement.id, sourceMessageIds: [replacement.id] }],
        messages: [{ ...replacement, taskId }],
      });
    }
    await writePlan({
      [step]: { ...readHistory(), nextStep: detail },
      [detail]: { ...readHistory({ messageId: earlier.id }), nextStep: attachment },
      [attachment]: readHistory({ attachmentId: file.id }),
    });
    await channelTaskAction(activeChannel.id, taskId, "resume", legacyCase === "member-resume" ? MEMBER : PERSON);
    const page = payload(await resultForStep(step), historyPage.pick({ messages: true }));
    const part = await resultForStep(detail);
    const savedFile = await resultForStep(attachment);
    await idleChannel(activeChannel.id);
    const names = {
      local:
        "A resumed legacy local request can read earlier agent history and attachments with cross-channel reads off",
      "member-resume": "A resumed legacy local request keeps the remote restarter's history limits",
      "replaced-request": "A same-text replacement cannot prove a legacy active-channel requester",
    };
    const foundEarlier = page.messages.some(({ id }) => id === earlier.id);
    check(
      names[legacyCase],
      legacyCase === "local"
        ? foundEarlier &&
            payload(part, messagePart).text === earlier.message.text &&
            payload(savedFile, attachmentFile).name === file.name
        : !foundEarlier && !part.success && !savedFile.success,
    );
  }
  await runCauseEffect(preference.set({ enabled: true }));

  const resumedHandoffChannel = await createChannel("Resume a handoff", "", [targetAgent.id, hiddenAgent.id]);
  const resumedHandoffVisible = await addMessage(resumedHandoffChannel, personAuthor, "Shared handoff history.");
  const resumedHandoffHidden = await addMessage(resumedHandoffChannel, hiddenAuthor, "Private handoff history.");
  const resumeStep = "member-resumed-handoff-history";
  await writePlan({ [resumeStep]: { ...readHistory(), hold: true } });
  await runCauseEffect(
    channels.handoff({
      channelId: resumedHandoffChannel.id,
      operationId: randomUUID(),
      senderAgentId: reader.id,
      requesterIds: [PERSON.id],
      recipientAgentIds: [targetAgent.id],
      sourcePaths: [],
      text: stepText(resumeStep),
    }),
  );
  const pausedHandoff = await waitFor("the original handoff to start", () =>
    channels.store.tasks(resumedHandoffChannel.id).find(({ state }) => state === "running"),
  );
  await channelTaskAction(resumedHandoffChannel.id, pausedHandoff.id, "stop", PERSON);
  await writePlan({
    [resumeStep]: { ...readHistory(), nextStep: "member-resumed-handoff-hidden" },
    "member-resumed-handoff-hidden": {
      ...readHistory({ channelId: hidden.id }),
      nextStep: "member-resumed-handoff-result",
    },
    "member-resumed-handoff-result": {
      tool: "channel_result",
      args: { text: stepText("member-resumed-handoff-return") },
    },
    "member-resumed-handoff-return": readHistory({ channelId: hidden.id }),
  });
  await channelTaskAction(resumedHandoffChannel.id, pausedHandoff.id, "resume", MEMBER);
  const resumedHandoffHistory = await resultForStep(resumeStep);
  const resumedHandoffCross = await resultForStep("member-resumed-handoff-hidden");
  assert.ok((await resultForStep("member-resumed-handoff-result")).success);
  const resumedHandoffReturn = await resultForStep("member-resumed-handoff-return");
  await idleChannel(resumedHandoffChannel.id);
  await idle(reader.id);
  check(
    "Resuming an owner's handoff applies the member's limits to same-channel reads, cross-channel reads, and the return",
    resumedHandoffHistory.success &&
      resumedHandoffHistory.text.includes(resumedHandoffVisible.id) &&
      !resumedHandoffHistory.text.includes(resumedHandoffHidden.id) &&
      !resumedHandoffCross.success &&
      resumedHandoffCross.text === missingChannel.text &&
      !resumedHandoffReturn.success &&
      resumedHandoffReturn.text === missingChannel.text,
  );

  const reassignedChannel = await createChannel("Reassign a subtask", "", [
    reader.id,
    targetAgent.id,
    otherHiddenAgent.id,
  ]);
  const reassignedSource = await addMessage(reassignedChannel, personAuthor, "Subtask source.");
  const reassignStep = "member-reassigned-subtask";
  await writePlan({
    "assign-subtask-to-restart": {
      tool: "channel_assign",
      args: {
        recipientAgentId: targetAgent.id,
        task: stepText(reassignStep),
        expectedResult: "A result for the reassigned task.",
        sourceMessageIds: [reassignedSource.id],
      },
    },
    [reassignStep]: { ...readHistory({ channelId: sharedTarget.id }), hold: true },
  });
  await sendChannel(reassignedChannel.id, reader.id, stepText("assign-subtask-to-restart"), OTHER_MEMBER);
  const reassigned = payload(
    await resultForStep("assign-subtask-to-restart"),
    z.object({ accepted: z.literal(true), taskId: z.string() }),
  );
  await waitFor("the subtask to start and its parent to wait", () => {
    const task = channels.store.task(reassignedChannel.id, reassigned.taskId);
    return task?.state === "running" && channels.store.task(reassignedChannel.id, task.rootTaskId)?.state === "waiting";
  });
  await channelTaskAction(reassignedChannel.id, reassigned.taskId, "stop", PERSON);
  await writePlan({
    [reassignStep]: {
      ...readHistory({ channelId: sharedTarget.id }),
      nextStep: "member-reassigned-subtask-result",
    },
    "member-reassigned-subtask-result": {
      tool: "channel_result",
      args: { text: stepText("member-reassigned-parent") },
    },
    "member-reassigned-parent": readHistory({ channelId: sharedTarget.id }),
  });
  await channelTaskAction(reassignedChannel.id, reassigned.taskId, "reassign", MEMBER, otherHiddenAgent.id);
  const reassignedChildRead = await resultForStep(reassignStep);
  assert.ok((await resultForStep("member-reassigned-subtask-result")).success);
  const reassignedParentRead = await resultForStep("member-reassigned-parent");
  await idleChannel(reassignedChannel.id);
  check(
    "A reassigned subtask and its continued parent both apply the original member's and the reassigning member's limits",
    [reassignedChildRead, reassignedParentRead].every(
      (read) =>
        read.success &&
        read.text.includes(visibleToBoth.id) &&
        !read.text.includes(hiddenFromFirst.id) &&
        !read.text.includes(hiddenFromSecond.id),
    ),
  );

  const routingRestartChannel = await createChannel("Route a restarted request", "", [targetAgent.id, reader.id]);
  const routingExistingStep = "restart-routing-existing-task";
  await writePlan({ [routingExistingStep]: { ...readHistory(), hold: true } });
  await sendChannel(routingRestartChannel.id, targetAgent.id, stepText(routingExistingStep), OTHER_MEMBER);
  const existingRoutingTask = await waitFor("the task to route into to start", () =>
    channels.store.tasks(routingRestartChannel.id).find(({ state }) => state === "running"),
  );
  await channelTaskAction(routingRestartChannel.id, existingRoutingTask.id, "stop", PERSON);
  const routedRestartStep = "merge-restarted-task";
  let retryRouting = false;
  const generate = channels.hooks.generate;
  try {
    channels.hooks.generate = (lead, prompt, fallbacks, background) => {
      if (!prompt.includes(stepText(routedRestartStep))) return generate(lead, prompt, fallbacks, background);
      return retryRouting
        ? Effect.succeed(JSON.stringify({ taskId: existingRoutingTask.id }))
        : Effect.fail(channelFailure(new Error("The first routing attempt stopped.")));
    };
    await sendChannel(routingRestartChannel.id, null, stepText(routedRestartStep), PERSON);
    const routingTask = await waitFor("the unrouted task to stop", () =>
      channels.store
        .tasks(routingRestartChannel.id)
        .find(({ state, ownerAgentId }) => state === "paused" && !ownerAgentId),
    );
    await writePlan({ [routedRestartStep]: readHistory({ channelId: sharedTarget.id }) });
    retryRouting = true;
    await channelTaskAction(routingRestartChannel.id, routingTask.id, "resume", MEMBER);
    const routedRestartRead = await resultForStep(routedRestartStep);
    await idleChannel(routingRestartChannel.id);
    check(
      "Routing a restarted task into existing work retains both members' limits",
      channels.store.task(routingRestartChannel.id, routingTask.id)?.state === "cancelled" &&
        routedRestartRead.success &&
        routedRestartRead.text.includes(visibleToBoth.id) &&
        !routedRestartRead.text.includes(hiddenFromFirst.id) &&
        !routedRestartRead.text.includes(hiddenFromSecond.id),
    );
  } finally {
    channels.hooks.generate = generate;
  }

  const unverifiedRestartChannel = await createChannel("Unverified restart", "", [targetAgent.id]);
  const unverifiedRestartStep = "unverified-restarted-task";
  await writePlan({ [unverifiedRestartStep]: { ...readHistory({ channelId: target.id }), hold: true } });
  await sendChannel(unverifiedRestartChannel.id, targetAgent.id, stepText(unverifiedRestartStep), PERSON);
  const runningUnverified = await waitFor("the task with legacy history to start", () =>
    channels.store.tasks(unverifiedRestartChannel.id).find(({ state }) => state === "running"),
  );
  await channelTaskAction(unverifiedRestartChannel.id, runningUnverified.id, "stop", PERSON);
  const stoppedUnverified = channels.store.task(unverifiedRestartChannel.id, runningUnverified.id);
  assert.ok(stoppedUnverified);
  const { requestHistoryIds: _history, ...unverifiedTask } = stoppedUnverified;
  channels.store.update(channels.store.get(unverifiedRestartChannel.id), { tasks: [unverifiedTask] });
  await writePlan({ [unverifiedRestartStep]: readHistory({ channelId: target.id }) });
  await channelTaskAction(unverifiedRestartChannel.id, unverifiedTask.id, "resume", MEMBER);
  const unverifiedRestart = await resultForStep(unverifiedRestartStep);
  await idleChannel(unverifiedRestartChannel.id);
  check(
    "An authenticated restart does not verify missing original request history",
    !unverifiedRestart.success && unverifiedRestart.text.includes("no verified requester"),
  );

  const continuedReturnChannel = await createChannel("Continued handoff return", "", [targetAgent.id]);
  const initialHandoff = await invoke(
    "local-return-handoff",
    reader.id,
    {
      tool: "send_to_channel",
      args: {
        channelId: continuedReturnChannel.id,
        recipientAgentIds: [targetAgent.id],
        text: stepText("local-return-answer"),
      },
    },
    { kind: "direct" },
    { "local-return-answer": { tool: "channel_result", args: { text: "Initial handoff result." } } },
  );
  assert.ok(initialHandoff.success);
  assert.ok((await resultForStep("local-return-answer")).success);
  await idleChannel(continuedReturnChannel.id);
  const initialAnswer = channels.store
    .messages(continuedReturnChannel.id)
    .find(({ message }) => message.text === "Initial handoff result.");
  assert.ok(initialAnswer);
  const continuedReturn = await invoke(
    "continued-handoff-channel-answer",
    targetAgent.id,
    { tool: "channel_result", args: { text: stepText("continued-handoff-return-read") } },
    { kind: "channel", channelId: continuedReturnChannel.id, sender: MEMBER, replyToMessageId: initialAnswer.id },
    { "continued-handoff-return-read": readHistory({ channelId: hidden.id }) },
  );
  assert.ok(continuedReturn.success, continuedReturn.text);
  const continuedReturnRead = await resultForStep("continued-handoff-return-read");
  check(
    "A channel return keeps the restrictions of the member who continued the original handoff",
    !continuedReturnRead.success && continuedReturnRead.text === missingChannel.text,
  );
  await idle(reader.id);

  const continuedTask = initialAnswer.taskId
    ? channels.store.task(continuedReturnChannel.id, initialAnswer.taskId)
    : null;
  assert.ok(continuedTask);
  channels.store.update(channels.store.get(continuedReturnChannel.id), {
    tasks: [
      {
        ...continuedTask,
        requestHistoryIds: [...(continuedTask.requestHistoryIds ?? [continuedTask.requestMessageId]), randomUUID()],
      },
    ],
  });
  const continuedAnswer = channels.store
    .messages(continuedReturnChannel.id)
    .find(({ message }) => message.text === stepText("continued-handoff-return-read"));
  assert.ok(continuedAnswer);
  const incompleteReturn = await invoke(
    "incomplete-handoff-channel-answer",
    targetAgent.id,
    { tool: "channel_result", args: { text: stepText("incomplete-handoff-return-read") } },
    { kind: "channel", channelId: continuedReturnChannel.id, replyToMessageId: continuedAnswer.id },
    { "incomplete-handoff-return-read": readHistory({ channelId: target.id }) },
  );
  assert.ok(incompleteReturn.success, incompleteReturn.text);
  const incompleteReturnRead = await resultForStep("incomplete-handoff-return-read");
  check(
    "A return with missing request history arrives without permission to read another channel",
    !incompleteReturnRead.success && incompleteReturnRead.text.includes("no verified requester"),
  );
  await idle(reader.id);

  const beforeLegacyResume = channels.store.task(continuedReturnChannel.id, continuedTask.id);
  assert.ok(beforeLegacyResume);
  const { requestHistoryIds: _removedHistory, ...legacyTask } = beforeLegacyResume;
  const legacyAnswer = channels.store
    .messages(continuedReturnChannel.id)
    .find(({ message }) => message.text === stepText("incomplete-handoff-return-read"));
  assert.ok(legacyAnswer);
  const originalHandoffMessage = channels.store
    .messages(continuedReturnChannel.id)
    .find(({ author }) => author.kind === "member" && author.id === `agent:${reader.id}`);
  assert.ok(originalHandoffMessage);
  channels.store.update(channels.store.get(continuedReturnChannel.id), {
    tasks: [{ ...legacyTask, sourceMessageIds: [originalHandoffMessage.id, legacyTask.requestMessageId] }],
  });
  assert.equal(channels.store.task(continuedReturnChannel.id, legacyTask.id)?.requestHistoryIds, undefined);
  const legacyReadResult = await invoke(
    "legacy-channel-task-read",
    targetAgent.id,
    { ...readHistory({ channelId: target.id }), nextStep: "legacy-channel-task-result" },
    { kind: "channel", channelId: continuedReturnChannel.id, replyToMessageId: legacyAnswer.id },
    {
      "legacy-channel-task-result": { tool: "channel_result", args: { text: stepText("legacy-channel-return-read") } },
      "legacy-channel-return-read": readHistory({ channelId: target.id }),
    },
  );
  assert.ok((await resultForStep("legacy-channel-task-result")).success);
  const legacyReturnRead = await resultForStep("legacy-channel-return-read");
  check(
    "Continuing a legacy task with incomplete history cannot verify the task or its return",
    !legacyReadResult.success &&
      legacyReadResult.text.includes("no verified requester") &&
      !legacyReturnRead.success &&
      legacyReturnRead.text.includes("no verified requester"),
  );
  await idle(reader.id);

  const routineChannel = await createChannel("Scheduled work", "", [reader.id]);
  const routineSource = { kind: "channel" as const, channelId: routineChannel.id };
  const remoteRoutineSource = { ...routineSource, sender: MEMBER };
  const schedule = { kind: "daily" as const, time: "09:00" };
  const testRoutineRead = async (
    routineId: string,
    step: string,
    requesterId: string,
    channelId = hidden.id,
    followUp?: { step: string; channelId: string },
  ) => {
    const call = readHistory({ channelId });
    await writePlan(
      followUp
        ? {
            [step]: { ...call, nextStep: followUp.step },
            [followUp.step]: readHistory({ channelId: followUp.channelId }),
          }
        : { [step]: call },
    );
    const run = await runCauseEffect(
      agents.testChannelRoutine({ channelId: routineChannel.id, routineId }, requesterId),
    );
    assert.ok(run.requestMessageId);
    const result = await resultForStep(step);
    await idleChannel(routineChannel.id);
    return result;
  };
  const createRoutine = (name: string, step: string, requesterId?: string) =>
    agents.createChannelRoutine(
      { channelId: routineChannel.id, name, instruction: stepText(step), schedule, timezone: "UTC", active: false },
      requesterId,
    );

  const remoteRoutine = payload(
    await invoke(
      "routine-create-by-member",
      reader.id,
      {
        tool: "channel_create_routine",
        args: {
          name: "Created by a member",
          instruction: stepText("routine-member-created-read"),
          schedule,
          active: false,
        },
      },
      remoteRoutineSource,
    ),
    z.object({ id: z.string() }),
  );
  const remoteRoutineRead = await testRoutineRead(remoteRoutine.id, "routine-member-created-read", PERSON.id);
  check("A routine created for a member keeps the member's read limit in an owner test", !remoteRoutineRead.success);

  const editedRoutine = createRoutine("Edited by a member", "routine-initial-owner-read", PERSON.id);
  const routineEdit = await invoke(
    "routine-edit-by-member",
    reader.id,
    {
      tool: "channel_update_routine",
      args: { routineId: editedRoutine.id, instruction: stepText("routine-member-edited-read") },
    },
    remoteRoutineSource,
  );
  assert.ok(routineEdit.success, routineEdit.text);
  const editedRoutineRead = await testRoutineRead(
    editedRoutine.id,
    "routine-member-edited-read",
    PERSON.id,
    target.id,
    {
      step: "routine-member-edited-hidden",
      channelId: hidden.id,
    },
  );
  const editedRoutineHidden = await resultForStep("routine-member-edited-hidden");
  check(
    "An owner test of a member-edited routine filters hidden authors and refuses hidden channels",
    editedRoutineRead.success &&
      editedRoutineRead.text.includes(visible.id) &&
      !editedRoutineRead.text.includes(hiddenInTarget.id) &&
      !editedRoutineHidden.success &&
      editedRoutineHidden.text === missingChannel.text,
  );

  const testedRoutine = createRoutine("Tested by a member", "routine-member-tested-read", PERSON.id);
  const memberTestRead = await testRoutineRead(testedRoutine.id, "routine-member-tested-read", MEMBER.id);
  check("A member's test of an owner routine cannot read a hidden channel", !memberTestRead.success);

  const adminRoutine = createRoutine("Owner and admin", "routine-admin-tested-read", PERSON.id);
  const adminTestRead = await testRoutineRead(adminRoutine.id, "routine-admin-tested-read", ADMIN.id);
  check("A routine created by the owner and tested by an admin can read the channel", adminTestRead.success);

  const legacyRoutine = createRoutine("Unknown creator", "routine-legacy-read");
  await writePlan({
    "routine-legacy-read": { ...readHistory({ channelId: target.id }), nextStep: "routine-legacy-create-agent" },
    "routine-legacy-create-agent": createAgentForStep("Routine delegate", "routine-legacy-created-agent-read"),
    "routine-legacy-created-agent-read": readHistory({ channelId: target.id }),
  });
  const legacyRun = await runCauseEffect(
    agents.testChannelRoutine({ channelId: routineChannel.id, routineId: legacyRoutine.id }, PERSON.id),
  );
  assert.ok(legacyRun.requestMessageId);
  const legacyRead = await resultForStep("routine-legacy-read");
  check("A routine with no saved requester cannot read another channel in an owner test", !legacyRead.success);
  const legacyCreatedAgent = await resultForStep("routine-legacy-create-agent");
  assert.ok(legacyCreatedAgent.success, legacyCreatedAgent.text);
  const legacyCreatedRead = await resultForStep("routine-legacy-created-agent-read");
  check(
    "An agent created from a channel task with no verified requester cannot read channel history",
    !legacyCreatedRead.success && legacyCreatedRead.text.includes("has no verified requester"),
  );
  await idleChannel(routineChannel.id);

  await runCauseEffect(channels.clearContext(target.id, PERSON, { busy: () => false, end: () => Effect.void }));
  const afterReset = await addMessage(target, personAuthor, "History after the reset.");
  const pageAfterReset = payload(
    await invoke("reset-page", reader.id, readHistory({ channelId: target.id })),
    historyPage,
  );
  const oldMessage = await invoke(
    "reset-message",
    reader.id,
    readHistory({ channelId: target.id, messageId: long.id }),
  );
  const oldFile = await invoke(
    "reset-attachment",
    reader.id,
    readHistory({ channelId: target.id, attachmentId: visibleAttachmentId }),
  );
  check(
    "A context reset hides earlier messages and attachments from all read modes",
    pageAfterReset.messages.length === 1 &&
      pageAfterReset.messages[0]?.id === afterReset.id &&
      pageAfterReset.olderCursor === null &&
      !oldMessage.success &&
      !oldFile.success,
  );
  await runCauseEffect(preference.set({ enabled: false }));
  const reversed = await invoke("off-again", reader.id, readHistory({ channelId: target.id }));
  check("Turning the setting off removes access from an existing chat", !reversed.success);
  await reloadPreference(false);
  check("The disabled setting survives reload", !preference.get().enabled);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  const reportPath = join(OUT, "report.json");
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${reportPath}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
