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
    z.object({ id: z.string(), author: z.object({ id: z.string() }), message: z.object({ text: z.string() }) }),
  ),
  memories: z.array(z.object({ id: z.string(), text: z.string() })),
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
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  crossChannelReadEnabled: () => preference.get().enabled,
  channelRemotePerson: (personId) => [MEMBER.id, OTHER_MEMBER.id, ADMIN.id].includes(personId),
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
      createdAt: new Date().toISOString(),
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
        attachmentDraftIds: [],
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

async function resultForStep(step: string) {
  const entry = await waitFor(`the ${step} tool result`, () => toolLogs().find((item) => item.step === step));
  assert.ok(entry.result, `The ${step} tool call failed before it reached its handler.`);
  const result = {
    success: entry.result.success,
    text: entry.result.contentItems.map((item) => item.text).join("\n"),
  };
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
  const result = await resultForStep(step);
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
  const messageVisible = channelMessageVisibility(knownAgents, deniedAgents, "member");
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
  const publicHandoff = await postBrief("send-visible-handoff", [targetAgent.id], visibleBrief);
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
  const readLegacyTasks = (hidden: ReadonlySet<string>) =>
    channelReadPage(channels, legacyChannel.id, undefined, {
      capabilities: new Set([CHANNEL_TASK_WAITS_CAPABILITY]),
      hiddenAgentIds: hidden,
      channelHiddenAgentIds: hidden,
      messageVisible: channelMessageVisibility(knownAgents, hidden, "member"),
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
      messageVisible: channelMessageVisibility(knownAgents, hidden, role),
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

  for (const { sender, late, retried } of [
    { sender: PERSON, late: false },
    { sender: MEMBER, late: false },
    { sender: null, late: false },
    { sender: PERSON, late: true },
    { sender: PERSON, late: true, retried: true },
  ]) {
    const turnId = randomUUID();
    const step = `legacy-teammate-${late ? "late-owner" : (sender?.id ?? "unlinked")}${retried ? "-retried" : ""}`;
    const lateDelivery = late ? await queueUserDelivery(reader.id, PERSON) : null;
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
        const delivery = await waitFor("the requeued owner message to finish", () => {
          const retried = mailbox.getDelivery(lateDelivery)?.delivery;
          return retried?.status === "completed" ? retried : null;
        });
        assert.notEqual(delivery.turnId, turnId);
        assert.equal(mailbox.steeredIntoOtherWork(delivery.id), false);
        assert.equal(Object.hasOwn(delivery, "retryProvenance"), false);
      }
    }
    await writePlan({ [step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(agents.sendMessage({ agentId: targetAgent.id, text: "Process the queued message." }, PERSON));
    const result = await resultForStep(step);
    await idle(targetAgent.id);
    check(
      late
        ? `A later steered owner message cannot verify an earlier request${retried ? " after retry" : ""}`
        : sender
          ? `A legacy teammate request keeps the ${sender.name} turn's access`
          : "An unlinked legacy request cannot read history",
      sender === PERSON && !late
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

  for (const externalOrigin of [false, true]) {
    const step = externalOrigin ? "resumed-external-request" : "resumed-member-request";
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
    await runCauseEffect(
      mailbox.requeueRefused(resumed, { turnId: priorTurn, previousTurnIds: [priorTurn], workSteps: stepText(step) }),
    );
    await writePlan({ [step]: readHistory({ channelId: hidden.id }) });
    await runCauseEffect(agents.sendMessage({ agentId: reader.id, text: "Continue the remaining work." }, PERSON));
    const result = await resultForStep(step);
    await idle(reader.id);
    check(
      externalOrigin
        ? "A resumed turn keeps the external origin of a completed request"
        : "A resumed turn keeps the visibility of a completed member request",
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
