import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentAccessLevel, type AgentEvent } from "@openbot/contracts/ipc";
import { uiBlockAnswersFromResponse } from "@openbot/contracts/ui-blocks";
import { Deferred, Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { isRecord } from "../src/backend/protocol";
import type { WorkflowsHandle } from "../src/backend/workflows/workflows";
import type { VaultRecord } from "../src/main/vault-store";
import { startWorkflowGateTeamApi } from "./agent-workflow-gate-team-api-support";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-workflow-gate-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-workflow-gate-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const continuationFixture = join(root, "continuations.json");
const vaultFile = join(root, "vault.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { API_KEY_FIELD_ID, API_KEY_SCOPE_AGENT, API_KEY_SCOPE_FIELD_ID, apiKeyFormSpec, vaultRequestFormSpec } =
  await import("../src/backend/agent/prompts");
const { AgentApiKeys } = await import("../src/backend/agent-api-keys");
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { CodexAppServerClient } = await import("../src/backend/app-server-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { WorkflowGitHubStore } = await import("../src/backend/workflows/workflow-github-store");
const { WorkflowRunStore } = await import("../src/backend/workflows/workflow-run-store");
const { WorkflowStore } = await import("../src/backend/workflows/workflow-store");
const { workflowScheduleDueAt } = await import("../src/backend/workflows/workflow-triggers");
const { createWorkflows } = await import("../src/backend/workflows/workflows");
const { agentWebhookRoutineWriter, HostEventsService } = await import("../src/main/host-events-service");
const { VaultService } = await import("../src/main/vault-service");
const { VaultStore } = await import("../src/main/vault-store");
const { webhookDomainUrl } = await import("../src/main/webhook-domain");

const CALL_MARK = "WORKFLOW-CALL";
const PERSON = { id: "local", name: "Alex" };
const MEMBER = { id: "member-remote", name: "Sam" };
const REFUSAL = "Only a person's message";
let memberLevel: AgentAccessLevel = "chat";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, unwatchFile, watchFile } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const CONTINUATIONS = ${JSON.stringify(continuationFixture)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
const delegated = new Set();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId, text = "Done.") => {
  const item = { type: "agentMessage", id: "message-" + turnId, text, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const submit = (turn) => {
  if (turn.index === 1 && turn.retryAfterFile && !existsSync(turn.retryAfterFile)) {
    const retryWhenReady = () => {
      if (!existsSync(turn.retryAfterFile)) return;
      unwatchFile(turn.retryAfterFile, retryWhenReady);
      submit(turn);
    };
    watchFile(turn.retryAfterFile, { persistent: false, interval: 20 }, retryWhenReady);
    retryWhenReady();
    return;
  }
  const next = turn.calls[turn.index];
  if (!next) {
    if (!turn.hold) finish(turn.threadId, turn.turnId);
    return;
  }
  const { __tool, ...args } = next;
  const id = "tool-" + turn.turnId + "-" + turn.index;
  waiting.set(id, { ...turn, tool: __tool });
  write({
    id,
    method: "item/tool/call",
    params: {
      threadId: turn.threadId,
      turnId: turn.callTurnId,
      callId: "call-" + turn.turnId + "-" + turn.index,
      namespace: "openbot",
      tool: "tool_call",
      arguments: { name: (__tool === "request_vault_item" ? "openbot_browser." : "openbot.") + __tool, arguments: args },
      ...(turn.retryAfterFile ? { testAnswerBeforeMs: turn.index === 0 ? 50 : 30_000 } : {}),
    },
  });
};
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
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (text.includes("Select the channel members who respond.") && text.includes("Requester routing fixture")) {
        return finish(params.threadId, turnId, JSON.stringify({ agentIds: ["m1", "m2"] }));
      }
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([A-Za-z0-9+/=]+)ARGS>>/g)] : [];
      const match = calls.at(-1);
      const assignment = text.split("Current assignment:\\n")[1]?.split("\\nExpected result:")[0];
      const fixtureId = assignment?.match(/^WORKFLOW-FIXTURE ([a-z-]+)$/m)?.[1];
      const program = fixtureId
        ? JSON.parse(readFileSync(CONTINUATIONS, "utf8"))[fixtureId]
        : match && JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
      if (!program) return setTimeout(() => finish(params.threadId, turnId), 20);
      const resumed = Boolean(program.__onResume && text.includes("The sub-tasks that this assignment waited for have ended."));
      if (program.__startAfterFile && !existsSync(program.__startAfterFile)) return;
      if (program.__calls || program.__tool === "channel_assign" || program.__tool === "channel_reply") {
        const key = params.threadId + ":" + (fixtureId ?? match[1]) + ":" + resumed;
        if (delegated.has(key)) return finish(params.threadId, turnId);
        delegated.add(key);
      }
      return submit({
        threadId: params.threadId,
        turnId,
        callTurnId: program.__turnId ?? turnId,
        calls: resumed ? program.__onResume : program.__calls ?? [program],
        label: program.__label,
        hold: program.__hold,
        retryAfterFile: program.__retryAfterFile,
        index: 0,
      });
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
        log({ turnId: turn.callTurnId, tool: turn.tool, label: turn.label, result: message.result ?? null, error: message.error ?? null });
        submit({ ...turn, index: turn.index + 1 });
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface WorkflowToolArgs {
  workflowId?: string;
  limit?: number;
  title?: string;
  brief?: string;
  channelId?: string;
  recipientAgentIds?: string[];
  recipientAgentId?: string;
  task?: string;
  expectedResult?: string;
  sourceMessageIds?: string[];
  messageId?: string;
  text?: string;
  agentId?: string;
  routineId?: string;
  name?: string;
  instruction?: string;
  kind?: "login";
  website?: string;
  questions?: { id: string; question: string }[];
  ops?: (
    | { op: "add"; ref: string; kind: "trigger"; fields: { trigger: "manual" } }
    | { op: "add"; ref: string; kind: "agent"; fields: { agentId: string } }
    | { op: "update"; node: string; fields: { schedule: { kind: string } } }
  )[];
}

interface ToolLog {
  turnId: string;
  tool: string;
  label?: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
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
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; text: string }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
type Barrier = { entered: Deferred.Deferred<void>; release: Deferred.Deferred<void> };
let vaultWriteBarrier: (Barrier & { afterCommit: boolean }) | undefined;
let duringVaultEncryption: (() => void) | undefined;
let atVaultCommit: (() => void) | undefined;
class GatedVaultStore extends VaultStore {
  override update(change: (record: VaultRecord) => VaultRecord, beforeCommit?: () => void) {
    return Effect.suspend(() => {
      const update = super.update(
        change,
        beforeCommit &&
          (() => {
            beforeCommit();
            atVaultCommit?.();
          }),
      );
      const barrier = vaultWriteBarrier;
      if (!barrier) return update;
      const wait = Deferred.succeed(barrier.entered, undefined).pipe(Effect.andThen(Deferred.await(barrier.release)));
      return barrier.afterCommit ? update.pipe(Effect.tap(() => wait)) : wait.pipe(Effect.andThen(update));
    });
  }
}
const vaultStore = new GatedVaultStore(vaultFile, {
  encrypt: (value) => {
    duringVaultEncryption?.();
    return Buffer.from(value).reverse();
  },
  decrypt: (value) => Buffer.from(value).reverse().toString(),
});
const vault = new VaultService({ store: vaultStore, canPersist: () => true });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let workflows: WorkflowsHandle | null = null;
let teamApi: Awaited<ReturnType<typeof startWorkflowGateTeamApi>> | undefined;
let stopBarrier: Barrier | undefined;
let failingStop: { deliveryId: string; attempted: boolean } | undefined;
const stoppedDeliveries = new Set<string>();
let startingWorkflow: Deferred.Deferred<string> | undefined;
let editingWorkflow: { operation: "create" | "saveGraph" | "rename"; entered: Deferred.Deferred<void> } | undefined;
let removingWorkflowId: string | undefined;
const isRemoteMember = (personId: string) =>
  personId === MEMBER.id || personId === teamApi?.member.id || personId === teamApi?.admin.id;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  vaultItems: vault.items,
  agentApiKeys: new AgentApiKeys(join(root, "api-keys"), vault.items),
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  clientFactory: (_provider, cli) => {
    const client = new CodexAppServerClient(cli.executable);
    client.prependListener("request", (request) => {
      if (isRecord(request.params) && typeof request.params.testAnswerBeforeMs === "number")
        request.answerBeforeMs = request.params.testAnswerBeforeMs;
    });
    return client;
  },
  timezone: () => "UTC",
  channelRemotePerson: isRemoteMember,
  channelPersonAgentLevel: (personId) =>
    isRemoteMember(personId) && personId !== teamApi?.admin.id ? memberLevel : "manage",
  personCanAdminister: (personId) => !isRemoteMember(personId) || personId === teamApi?.admin.id,
  webhookRoutines: () => agentWebhookRoutineWriter(events),
  approvalAutomation: {
    autoApproves: () => true,
    set: () => Effect.succeed({ defaultAutoApprove: true, autoApproveOverrides: {} }),
  },
  workflowTools: () => {
    assert.ok(workflows, "The workflow service is not ready.");
    const service = workflows;
    const noteStart = (workflowId: string) =>
      startingWorkflow ? Deferred.succeed(startingWorkflow, workflowId) : Effect.void;
    const noteEdit = (operation: NonNullable<typeof editingWorkflow>["operation"]) =>
      editingWorkflow?.operation === operation ? Deferred.succeed(editingWorkflow.entered, undefined) : Effect.void;
    return {
      ...service,
      create: (input, agentId, canWrite) =>
        noteEdit("create").pipe(Effect.andThen(service.create(input, agentId, canWrite))),
      saveGraph: (input, agentId, canWrite) =>
        noteEdit("saveGraph").pipe(Effect.andThen(service.saveGraph(input, agentId, canWrite))),
      rename: (input, canWrite) => noteEdit("rename").pipe(Effect.andThen(service.rename(input, canWrite))),
      startRun: (input, runInput, canStart) =>
        noteStart(input.workflowId).pipe(Effect.andThen(service.startRun(input, runInput, canStart))),
      runStep: (input, canStart) => noteStart(input.workflowId).pipe(Effect.andThen(service.runStep(input, canStart))),
      remove: (workflowId, mayRemove) =>
        Effect.sync(() => {
          removingWorkflowId = workflowId;
        }).pipe(Effect.andThen(service.remove(workflowId, mayRemove))),
    };
  },
});
let webhookDomain: string | null = null;
const events = new HostEventsService({
  routines: agents.routineRecords,
  cipher: {
    encrypt: (value) => Buffer.from(value).reverse(),
    decrypt: (value) => Buffer.from(value).reverse().toString(),
  },
  relay: {
    connected: () => true,
    removed: () => false,
    connectAgain: () => Effect.void,
    setEnabled: () => {},
    setAccountActive: () => {},
    refresh: () => {},
    ensureHost: () => Effect.void,
    registerRoute: (routeId) =>
      Effect.succeed(
        webhookDomain ? webhookDomainUrl(webhookDomain, routeId) : `https://signal.example.test/v1/webhooks/${routeId}`,
      ),
    revokeRoute: () => Effect.void,
  },
  domain: {
    get: () => webhookDomain,
    save: (domain) =>
      Effect.sync(() => {
        webhookDomain = domain;
      }),
    check: () => Effect.void,
  },
  accountPrincipal: () => "workflow-gate-owner",
});

const approvals: { requestId: string | number; reason: string | null; turnId: string }[] = [];
const prompts: Extract<AgentEvent, { type: "prompt" }>[] = [];
agents.on("event", (event) => {
  if (event.type === "approval") approvals.push(event.approval);
  if (event.type === "prompt") prompts.push(event);
});

function idle(agentId: string) {
  return waitFor("the chat turn to end", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

async function logged(name: string, before: number, tool?: string, label?: string) {
  const entry = await waitFor(`${name} tool result`, () =>
    toolLogs()
      .slice(before)
      .find((entry) => (tool === undefined || entry.tool === tool) && (label === undefined || entry.label === label)),
  );
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error);
  report.calls.push({ name, turnId: entry.turnId, success: entry.result?.success === true, text });
  return { success: entry.result?.success === true, text, turnId: entry.turnId };
}

type ProviderToolCall = WorkflowToolArgs & { __tool: string };
interface ProviderToolBatch {
  __label: string;
  __calls: ProviderToolCall[];
  __onResume?: ProviderToolCall[];
  __hold?: boolean;
  __startAfterFile?: string;
  __retryAfterFile?: string;
  __turnId?: string;
}

const commandText = (command: ProviderToolCall | ProviderToolBatch) =>
  `${CALL_MARK} <<ARGS${Buffer.from(JSON.stringify(command)).toString("base64")}ARGS>>`;
const callText = (tool: string, args: WorkflowToolArgs) => commandText({ __tool: tool, ...args });

type ToolCall = readonly [tool: string, args: WorkflowToolArgs];

function batchText(
  label: string,
  calls: readonly ToolCall[],
  options: { hold?: boolean; startAfterFile?: string; retryAfterFile?: string; turnId?: string } = {},
) {
  return commandText({
    __label: label,
    __calls: calls.map(([tool, args]) => ({ __tool: tool, ...args })),
    __hold: options.hold,
    __startAfterFile: options.startAfterFile,
    __retryAfterFile: options.retryAfterFile,
    __turnId: options.turnId,
  });
}

async function callFromChat(
  name: string,
  agentId: string,
  tool: string,
  args: WorkflowToolArgs,
  sender: { id: string; name: string } = PERSON,
) {
  const before = toolLogs().length;
  await runCauseEffect(agents.sendMessage({ agentId, text: callText(tool, args) }, sender));
  const result = await logged(name, before, tool);
  await idle(agentId);
  return result;
}

async function deleteWithAnswer(name: string, agentId: string, workflowId: string, decision: "accept" | "decline") {
  const before = approvals.length;
  const result = callFromChat(name, agentId, "delete_workflow", { workflowId });
  const approval = await waitFor(`${name} approval`, () => approvals[before]);
  await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision }));
  return { ...(await result), reason: approval.reason };
}

async function callFromRoutine(name: string, agentId: string, tool: string, args: WorkflowToolArgs) {
  const before = toolLogs().length;
  const routine = agents.createRoutine({
    agentId,
    name,
    instruction: callText(tool, args),
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
  });
  await runCauseEffect(agents.testRoutine({ agentId, routineId: routine.id }));
  const result = await logged(name, before);
  await idle(agentId);
  return result;
}

function threadsIdle(agentId: string) {
  return waitFor("the side thread turns to end", () =>
    agents.listTasks(agentId).tasks.every((task) => task.state !== "running" && task.state !== "queued"),
  );
}

async function callFromNewThread(
  name: string,
  agentId: string,
  tool: string,
  args: WorkflowToolArgs,
  sender: { id: string; name: string } = PERSON,
) {
  const before = toolLogs().length;
  await runCauseEffect(agents.startTask({ agentId, text: callText(tool, args) }, sender));
  const result = await logged(name, before);
  await threadsIdle(agentId);
  return result;
}

async function sendChannel(
  channelId: string,
  agentId: string | null,
  text: string,
  sender = PERSON,
  replyToMessageId: string | null = null,
) {
  const input = {
    type: "send" as const,
    operationId: crypto.randomUUID(),
    channelId,
    text,
    recipientAgentId: agentId,
    replyToMessageId,
    attachmentDraftIds: [],
  };
  if (teamApi) {
    const session = [teamApi.owner, teamApi.member].find((account) => account.id === sender.id);
    if (session) {
      const response = await teamApi.command(session, input);
      assert.equal(response.status, 200, response.text);
      return;
    }
  }
  await runCauseEffect(agents.channels.command(input, sender));
}

function channelIdle(channelId: string) {
  return waitFor("the channel tasks to end", () =>
    agents.channels.store.tasks(channelId).every((task) => !["queued", "running", "waiting"].includes(task.state)),
  );
}

async function callFromChannel(
  channelId: string,
  agentId: string,
  tool: string,
  args: WorkflowToolArgs,
  sender = PERSON,
  replyToMessageId: string | null = null,
) {
  const before = toolLogs().length;
  await sendChannel(channelId, agentId, callText(tool, args), sender, replyToMessageId);
  const result = await logged(`${tool} from ${sender.name} in the channel`, before, tool);
  await channelIdle(channelId);
  return result;
}

async function checkRefusedBatch(label: string, before: number, calls: readonly ToolCall[], remote: boolean) {
  for (const [tool] of calls) {
    const result = await logged(`${label}: ${tool}`, before, tool, label);
    const refusal =
      tool.startsWith("list_") || tool.startsWith("read_")
        ? remote
          ? "A team member's message cannot read workflows"
          : "The channel assignment is no longer active"
        : REFUSAL;
    pass(`${label} cannot use ${tool}`, !result.success && result.text.includes(refusal), result.text);
  }
}

async function stored(workflowId: string) {
  assert.ok(workflows);
  const summary = (await Effect.runPromise(workflows.list())).find((item) => item.id === workflowId);
  if (!summary) return null;
  const detail = await Effect.runPromise(workflows.get(workflowId));
  return { title: summary.title, revision: detail.revision, nodes: detail.graph.nodes.length };
}

try {
  assert.equal(await runCauseEffect(vault.load()), "ready");
  await runCauseEffect(agents.initialize());
  const workflowRuns = new WorkflowRunStore({ database });
  workflows = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: workflowRuns,
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => ({ status: "running", turnId: null, error: null }),
      turnAnswer: () => null,
      sendHandoff: () => Effect.succeed(`delivery-${crypto.randomUUID()}`),
      stopDelivery: (_agentId, deliveryId, mayStop) => {
        const barrier = stopBarrier;
        const prepare = barrier
          ? Deferred.succeed(barrier.entered, undefined).pipe(Effect.andThen(Deferred.await(barrier.release)))
          : Effect.void;
        return prepare.pipe(
          Effect.andThen(mayStop ?? Effect.succeed(true)),
          Effect.flatMap((allowed) => {
            if (!allowed) return Effect.void;
            if (failingStop?.deliveryId === deliveryId) {
              failingStop.attempted = true;
              return Effect.fail({ cause: new Error("The test provider did not stop the workflow step.") });
            }
            stoppedDeliveries.add(deliveryId);
            return Effect.void;
          }),
        );
      },
      generateText: () => Effect.fail({ message: "No model step runs in this test." }),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.die(new Error("No output step runs in this test.")),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Builder",
      description: "Builder makes workflows.",
      avatarSeed: "builder",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(agent.id);

  const created = await callFromChat("create from the person", agent.id, "edit_workflow", {
    title: "Gate check",
    ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }],
  });
  const workflowId = created.success
    ? z.object({ workflowId: z.string() }).parse(JSON.parse(created.text)).workflowId
    : "";
  const before = await stored(workflowId);
  pass("A person's message can create a workflow", created.success && before?.nodes === 1, created.text);
  assert.ok(before);

  const badArgs = await callFromChat("edit with a field that is an object", agent.id, "edit_workflow", {
    workflowId,
    ops: [{ op: "update", node: "start", fields: { schedule: { kind: "daily" } } }],
  });
  pass(
    "Bad arguments give a tool failure that names the field",
    !badArgs.success &&
      badArgs.text.includes("ops.0.fields.schedule") &&
      JSON.stringify(await stored(workflowId)) === JSON.stringify(before),
    badArgs.text,
  );

  const read = await callFromRoutine("read from a routine run", agent.id, "read_workflow", { workflowId });
  pass("A routine run can read a workflow", read.success && read.text.includes("trigger"), read.text);
  const listed = await callFromRoutine("list from a routine run", agent.id, "list_workflows", {});
  pass("A routine run can list workflows", listed.success && listed.text.includes("Gate check"), listed.text);
  for (const [tool, args] of [
    ["edit_workflow", { workflowId, title: "Changed by a run" }],
    ["run_workflow", { workflowId }],
    ["delete_workflow", { workflowId }],
  ] as const) {
    const refused = await callFromRoutine(`${tool} from a routine run`, agent.id, tool, args);
    pass(`A routine run cannot use ${tool}`, !refused.success && refused.text.includes(REFUSAL), refused.text);
  }
  const runsAfterRoutine = await callFromChat("runs after the routine", agent.id, "read_workflow_runs", {
    workflowId,
  });
  pass(
    "The refused calls changed and ran nothing",
    JSON.stringify(await stored(workflowId)) === JSON.stringify(before) &&
      runsAfterRoutine.success &&
      z.object({ runs: z.array(z.unknown()) }).parse(JSON.parse(runsAfterRoutine.text)).runs.length === 0,
    runsAfterRoutine.text,
  );

  const memberFlow = await callFromChat("create a workflow with an agent step", agent.id, "edit_workflow", {
    title: "Member check",
    ops: [{ op: "add", ref: "step", kind: "agent", fields: { agentId: agent.id } }],
  });
  const memberFlowId = memberFlow.success
    ? z.object({ workflowId: z.string() }).parse(JSON.parse(memberFlow.text)).workflowId
    : "";
  const memberBefore = await stored(memberFlowId);
  assert.ok(memberBefore, memberFlow.text);

  const readFromMember = await callFromChat(
    "read from a team member",
    agent.id,
    "read_workflow",
    { workflowId: memberFlowId },
    MEMBER,
  );
  pass("A team member's message can read a workflow", readFromMember.success, readFromMember.text);
  const listFromMember = await callFromChat("list from a team member", agent.id, "list_workflows", {}, MEMBER);
  pass(
    "A team member's message can list workflows",
    listFromMember.success && listFromMember.text.includes("Member check"),
    listFromMember.text,
  );

  const chatOnlyEdit = await callFromChat(
    "edit from a member who only chats",
    agent.id,
    "edit_workflow",
    { workflowId: memberFlowId, title: "Changed by a member" },
    MEMBER,
  );
  pass(
    "A member who does not manage the step agent cannot change the workflow",
    !chatOnlyEdit.success &&
      chatOnlyEdit.text.includes("does not manage") &&
      JSON.stringify(await stored(memberFlowId)) === JSON.stringify(memberBefore),
    chatOnlyEdit.text,
  );

  memberLevel = "view";
  const viewOnlyRun = await callFromChat(
    "run from a member who only views",
    agent.id,
    "run_workflow",
    { workflowId: memberFlowId },
    MEMBER,
  );
  pass(
    "A member who cannot chat with the step agent cannot run the workflow",
    !viewOnlyRun.success && viewOnlyRun.text.includes("cannot run it"),
    viewOnlyRun.text,
  );

  memberLevel = "none";
  const noAccessList = await callFromChat("list from a member without access", agent.id, "list_workflows", {}, MEMBER);
  const noAccessRead = await callFromChat(
    "read from a member without access",
    agent.id,
    "read_workflow",
    { workflowId: memberFlowId },
    MEMBER,
  );
  pass(
    "A member without access to the step agent does not see the workflow",
    noAccessList.success &&
      !noAccessList.text.includes(memberFlowId) &&
      !noAccessRead.success &&
      noAccessRead.text.includes(`No workflow ${memberFlowId}`),
    `${noAccessList.text} ${noAccessRead.text}`,
  );

  memberLevel = "manage";
  const fromMember = await callFromChat(
    "edit from a member who manages the agent",
    agent.id,
    "edit_workflow",
    { workflowId: memberFlowId, title: "Changed by a member" },
    MEMBER,
  );
  pass(
    "A member who manages each step agent can change the workflow",
    fromMember.success && (await stored(memberFlowId))?.title === "Changed by a member",
    fromMember.text,
  );
  const createdByMember = await callFromChat(
    "create from a team member",
    agent.id,
    "edit_workflow",
    { title: "Made by a member", ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }] },
    MEMBER,
  );
  pass("A team member's message can create a workflow", createdByMember.success, createdByMember.text);

  const fromThread = await callFromNewThread("edit from the person's side thread", agent.id, "edit_workflow", {
    workflowId,
    title: "Gate check 2",
  });
  const renamed = await stored(workflowId);
  pass(
    "A person's message in a side thread they opened can use edit_workflow",
    fromThread.success && renamed?.title === "Gate check 2",
    fromThread.text,
  );
  assert.ok(renamed);

  const started = await callFromChat("start a thread as the agent", agent.id, "start_task", {
    title: "Agent thread",
    brief: "Say hello.",
  });
  await threadsIdle(agent.id);
  const agentThread = agents.listTasks(agent.id).tasks.find((task) => task.origin === "agent");
  assert.ok(started.success && agentThread, started.text);
  const beforeAgentThread = toolLogs().length;
  await runCauseEffect(
    agents.sendMessage(
      { agentId: agent.id, taskId: agentThread.id, text: callText("edit_workflow", { workflowId, title: "No" }) },
      PERSON,
    ),
  );
  const inAgentThread = await logged("edit in the agent's thread", beforeAgentThread);
  await threadsIdle(agent.id);
  pass(
    "A person's message in a thread that the agent started cannot use edit_workflow",
    !inAgentThread.success &&
      inAgentThread.text.includes(REFUSAL) &&
      JSON.stringify(await stored(workflowId)) === JSON.stringify(renamed),
    inAgentThread.text,
  );

  const run = await callFromChat("run from the person", agent.id, "run_workflow", { workflowId });
  pass("A person's message can run a workflow", run.success && run.text.includes("runId"), run.text);
  pass("No refused call showed an approval card", approvals.length === 0, JSON.stringify(approvals));
  const declined = await deleteWithAnswer("delete declined", agent.id, workflowId, "decline");
  pass(
    "A delete waits for the person's approval, also with Full access, and a decline keeps the workflow",
    declined.reason?.includes("Gate check 2") === true &&
      !declined.success &&
      declined.text.includes("declined") &&
      (await stored(workflowId)) !== null,
    `${declined.reason} ${declined.text}`,
  );
  const removed = await deleteWithAnswer("delete from the person", agent.id, workflowId, "accept");
  pass(
    "A person's message can delete a workflow after the approval",
    removed.success && (await stored(workflowId)) === null,
    removed.text,
  );

  const worker = await runCauseEffect(
    agents.createAgent({
      name: "Operator",
      description: "Operator runs workflows.",
      avatarSeed: "operator",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(worker.id);
  const channelId = crypto.randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: crypto.randomUUID(),
        channelId,
        draft: {
          name: "workflows",
          title: "",
          instructions: "",
          members: [{ agentId: agent.id }, { agentId: worker.id }],
          leadAgentId: agent.id,
        },
      },
      PERSON,
    ),
  );
  const channelCreated = await callFromChannel(channelId, agent.id, "edit_workflow", {
    title: "Channel workflow",
    ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }],
  });
  pass("The owner can create a workflow in a shared channel", channelCreated.success, channelCreated.text);
  const channelWorkflowId = z.object({ workflowId: z.string() }).parse(JSON.parse(channelCreated.text)).workflowId;
  const target = agents.channels.store.messages(channelId).find((message) => message.author.id === PERSON.id);
  assert.ok(target);
  const channelEdited = await callFromChannel(channelId, agent.id, "edit_workflow", {
    workflowId: channelWorkflowId,
    title: "Updated in channel",
  });
  pass(
    "The owner can edit a workflow in a shared channel",
    channelEdited.success && (await stored(channelWorkflowId))?.title === "Updated in channel",
    channelEdited.text,
  );
  const channelRun = await callFromChannel(channelId, agent.id, "run_workflow", { workflowId: channelWorkflowId });
  pass("The owner can run a workflow in a shared channel", channelRun.success && channelRun.text.includes("runId"));
  const completed = agents.channels.store
    .assignments(channelId)
    .find((assignment) => assignment.agentId === agent.id && assignment.state === "completed");
  assert.ok(completed?.turnId);
  const lateRequester = await Effect.runPromise(agents.channels.turnRequester(channelId, agent.id, completed.turnId));
  pass("A completed channel turn has no active requester", lateRequester.kind === "inactive");

  for (const [tool, args] of [
    ["edit_workflow", { workflowId: channelWorkflowId, title: "Updated by the assigned agent" }],
    ["run_workflow", { workflowId: channelWorkflowId }],
  ] as const) {
    const before = toolLogs().length;
    await sendChannel(
      channelId,
      agent.id,
      callText("channel_assign", {
        recipientAgentId: worker.id,
        task: callText(tool, args),
        expectedResult: "Report the workflow result.",
        sourceMessageIds: [target.id],
      }),
    );
    const assigned = await logged(`assign ${tool}`, before, "channel_assign");
    pass(
      "The lead assigns the owner's request",
      assigned.success && assigned.text.includes('"accepted":true'),
      assigned.text,
    );
    const result = await logged(`assigned ${tool}`, before, tool);
    await channelIdle(channelId);
    pass(`The assigned agent can use ${tool} for the owner`, result.success, result.text);
  }
  const beforeRefusals = await stored(channelWorkflowId);
  assert.equal(beforeRefusals?.title, "Updated by the assigned agent");
  const approvalCount = approvals.length;
  const readRuns = async () => {
    assert.ok(workflows);
    const result = await callFromChat("read channel workflow runs", agent.id, "read_workflow_runs", {
      workflowId: channelWorkflowId,
      limit: 5,
    });
    return z.object({ runs: z.array(z.object({ runId: z.string() })) }).parse(JSON.parse(result.text)).runs;
  };
  const runsBeforeRefusals = await readRuns();
  assert.equal(runsBeforeRefusals.length, 2);

  const workerAnswer = agents.channels.store
    .messages(channelId)
    .find((message) => message.author.id === worker.id && message.taskId !== null);
  assert.ok(workerAnswer);
  const remoteContinuation = await callFromChannel(
    channelId,
    worker.id,
    "edit_workflow",
    { workflowId: channelWorkflowId, title: "Remote continuation" },
    MEMBER,
    workerAnswer.id,
  );
  pass(
    "A remote member cannot edit through an owner's delegated task",
    !remoteContinuation.success && remoteContinuation.text.includes(REFUSAL),
    remoteContinuation.text,
  );

  for (const [tool, args] of [
    ["edit_workflow", { workflowId: channelWorkflowId, title: "Refused change" }],
    ["run_workflow", { workflowId: channelWorkflowId }],
    ["delete_workflow", { workflowId: channelWorkflowId }],
  ] as const) {
    const remote = await callFromChannel(channelId, agent.id, tool, args, MEMBER);
    pass(
      `A remote member in the channel cannot use ${tool}`,
      !remote.success && remote.text.includes(REFUSAL),
      remote.text,
    );

    const routine = agents.createChannelRoutine({
      channelId,
      name: `Try ${tool}`,
      instruction: `@${agent.name} ${callText(tool, args)}`,
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "09:00" },
    });
    const beforeRoutine = toolLogs().length;
    await runCauseEffect(agents.testChannelRoutine({ channelId, routineId: routine.id }));
    const routineResult = await logged(`channel routine ${tool}`, beforeRoutine, tool);
    await channelIdle(channelId);
    pass(
      `A channel routine cannot use ${tool}`,
      !routineResult.success && routineResult.text.includes(REFUSAL),
      routineResult.text,
    );

    const beforeHandoff = toolLogs().length;
    const handoff = await callFromChat(`handoff ${tool}`, agent.id, "send_to_channel", {
      channelId,
      recipientAgentIds: [worker.id],
      text: callText(tool, args),
    });
    assert.ok(handoff.success, handoff.text);
    const handedOff = await logged(`agent handoff ${tool}`, beforeHandoff, tool);
    await channelIdle(channelId);
    pass(`An agent handoff cannot use ${tool}`, !handedOff.success && handedOff.text.includes(REFUSAL), handedOff.text);

    if (tool === "delete_workflow") continue;
    const beforeReply = toolLogs().length;
    await sendChannel(
      channelId,
      agent.id,
      callText("channel_reply", { messageId: workerAnswer.id, text: callText(tool, args) }),
    );
    const reply = await logged(`reply with ${tool}`, beforeReply, "channel_reply");
    assert.ok(reply.success && reply.text.includes('"accepted":true'), reply.text);
    const replyResult = await logged(`reply turn ${tool}`, beforeReply, tool);
    await channelIdle(channelId);
    pass(
      `A channel reply turn cannot use ${tool}`,
      !replyResult.success && replyResult.text.includes(REFUSAL),
      replyResult.text,
    );
  }

  for (const [tool, args] of [
    ["list_workflows", {}],
    ["read_workflow", { workflowId: channelWorkflowId }],
    ["read_workflow_runs", { workflowId: channelWorkflowId }],
  ] as const) {
    const remote = await callFromChannel(channelId, agent.id, tool, args, MEMBER);
    pass(
      `A remote member in the channel cannot use ${tool}`,
      !remote.success && remote.text.includes("A team member's message cannot read workflows"),
      remote.text,
    );
  }
  const readArgs = { workflowId: channelWorkflowId };
  const localReplySeed = "Prepare a local result for the held reply.";
  await sendChannel(channelId, worker.id, localReplySeed);
  await channelIdle(channelId);
  const seedMessages = agents.channels.store.messages(channelId);
  const localRequest = seedMessages.find((message) => message.message.text === localReplySeed);
  assert.ok(localRequest?.taskId);
  const localReplySource = seedMessages.find(
    (message) => message.taskId === localRequest.taskId && message.author.id === worker.id,
  );
  assert.ok(localReplySource);
  const heldReplyLabel = "Read in a reply before a follow-up";
  const beforeHeldReply = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    callText("channel_reply", {
      messageId: localReplySource.id,
      text: `${batchText(heldReplyLabel, [["read_workflow", readArgs]], { hold: true })} ${"Wait for the follow-up. ".repeat(65)}`,
    }),
  );
  const heldReply = await logged("Start a reply under the owner's task", beforeHeldReply, "channel_reply");
  assert.ok(heldReply.success, heldReply.text);
  const heldReplyId = z.object({ messageId: z.string() }).parse(JSON.parse(heldReply.text)).messageId;
  const localReplyRead = await logged(heldReplyLabel, beforeHeldReply, "read_workflow", heldReplyLabel);
  pass("An agent reply under a local owner's task can read workflows", localReplyRead.success, localReplyRead.text);
  const channelStore = agents.channels.store;
  const heldReplyTask = await waitFor("a running reply with a waiting parent", () =>
    channelStore
      .tasks(channelId)
      .find(
        (task) =>
          task.requestMessageId === heldReplyId &&
          task.state === "running" &&
          task.parentTaskId !== null &&
          channelStore.task(channelId, task.parentTaskId)?.state === "waiting",
      ),
  );
  await runCauseEffect(
    agents.channels.command(
      {
        type: "stop",
        operationId: crypto.randomUUID(),
        channelId,
        taskId: heldReplyTask.id,
        recipientAgentId: null,
      },
      PERSON,
    ),
  );
  assert.equal(channelStore.task(channelId, heldReplyTask.id)?.state, "paused");
  assert.ok(heldReplyTask.parentTaskId);
  assert.equal(channelStore.task(channelId, heldReplyTask.parentTaskId)?.state, "waiting");
  const resumeLabel = "Read in a reply after a remote follow-up";
  const beforeResume = toolLogs().length;
  await sendChannel(channelId, worker.id, `Continue ${batchText(resumeLabel, [["read_workflow", readArgs]])}`, MEMBER);
  const resumedReplyRead = await logged(resumeLabel, beforeResume, "read_workflow", resumeLabel);
  await channelIdle(channelId);
  const resumedReply = channelStore.task(channelId, heldReplyTask.id);
  const followUpId = resumedReply?.sourceMessageIds.at(-1);
  const resumedAssignment = channelStore.assignments(channelId).find((item) => item.turnId === resumedReplyRead.turnId);
  pass(
    "The remote follow-up resumes the reply and keeps its original agent request",
    resumedReply?.requestMessageId === heldReplyId &&
      resumedReply.revision > heldReplyTask.revision &&
      resumedAssignment?.taskId === heldReplyTask.id &&
      followUpId !== undefined &&
      channelStore.message(channelId, followUpId)?.author.id === MEMBER.id,
  );
  pass(
    "A remote member cannot read workflows by resuming an agent reply",
    !resumedReplyRead.success && resumedReplyRead.text.includes("A team member's message cannot read workflows"),
    resumedReplyRead.text,
  );
  const beforeRemoteReply = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    callText("channel_reply", {
      messageId: workerAnswer.id,
      text: callText("read_workflow", { workflowId: channelWorkflowId }),
    }),
    MEMBER,
  );
  const remoteReply = await logged("reply to a remote member's request", beforeRemoteReply, "channel_reply");
  assert.ok(remoteReply.success && remoteReply.text.includes('"accepted":true'), remoteReply.text);
  const remoteReplyRead = await logged("read in the reply turn", beforeRemoteReply, "read_workflow");
  await channelIdle(channelId);
  pass(
    "A reply turn from a remote member's request cannot read workflows",
    !remoteReplyRead.success && remoteReplyRead.text.includes("A team member's message cannot read workflows"),
    remoteReplyRead.text,
  );
  pass(
    "Refused channel calls make no changes, runs or approvals",
    JSON.stringify(await stored(channelWorkflowId)) === JSON.stringify(beforeRefusals) &&
      JSON.stringify(await readRuns()) === JSON.stringify(runsBeforeRefusals) &&
      approvals.length === approvalCount,
  );

  const note = "Self-note with a remote source";
  const remoteSource = channelStore.messages(channelId).find((message) => message.author.id === MEMBER.id);
  assert.ok(remoteSource);
  const beforeNote = toolLogs().length;
  const assignedNote = await callFromChannel(channelId, agent.id, "channel_assign", {
    recipientAgentId: worker.id,
    task: callText("send_message", {
      recipientAgentIds: [worker.id],
      text: batchText(note, [["edit_workflow", { workflowId: channelWorkflowId, title: note }]]),
    }),
    expectedResult: "Report the note.",
    sourceMessageIds: [remoteSource.id],
  });
  assert.ok(assignedNote.success && assignedNote.text.includes('"accepted":true'), assignedNote.text);
  const noteCall = await logged(note, beforeNote, "send_message");
  const noteResult = await logged(note, beforeNote, "edit_workflow", note);
  assert.ok(noteCall.success, noteCall.text);
  const { messageId, deliveries } = z
    .object({ messageId: z.string(), deliveries: z.tuple([z.object({ id: z.string() })]) })
    .parse(JSON.parse(noteCall.text));
  const noteDelivery = mailbox.getDelivery(deliveries[0].id);
  pass(
    "A self-note preserves an explicitly cited remote requester and grants no workflow write",
    !noteResult.success &&
      noteDelivery?.senderChannelId === channelId &&
      mailbox.requesterIds(messageId).includes(MEMBER.id) &&
      (await stored(channelWorkflowId))?.title !== note,
  );
  await idle(worker.id);

  const noteTaskId = z.object({ taskId: z.string() }).parse(JSON.parse(assignedNote.text)).taskId;
  const noteTask = channelStore.task(channelId, noteTaskId);
  assert.ok(noteTask);
  assert.ok(noteTask.sourceMessageIds.includes(remoteSource.id));
  const revisedNoteTask = { ...noteTask, revision: noteTask.revision + 1, sourceMessageIds: [target.id] };
  channelStore.update(channelStore.get(channelId), { tasks: [revisedNoteTask] });
  pass(
    "A handoff keeps indexed remote provenance when its source list changes",
    channelStore
      .taskRequestMessages(channelId, [revisedNoteTask])
      .messages.some((item) => item?.id === remoteSource.id),
  );

  const remoteQuote = "Owner reply to a remote message with two recipients";
  const quoteText = "Quote this remote request.";
  await sendChannel(channelId, agent.id, quoteText, MEMBER);
  await channelIdle(channelId);
  const quote = channelStore.messages(channelId).find((message) => message.message.text === quoteText);
  assert.ok(quote);
  const beforeRemoteQuote = toolLogs().length;
  await sendChannel(
    channelId,
    null,
    `@Builder @Operator ${batchText(remoteQuote, [["list_workflows", {}]])}`,
    PERSON,
    quote.id,
  );
  const remoteQuoteResults = await waitFor(remoteQuote, () => {
    const matches = toolLogs()
      .slice(beforeRemoteQuote)
      .filter((item) => item.label === remoteQuote);
    return matches.length === 2 ? matches : null;
  });
  pass(
    "Owner replies with two recipients keep the quoted message's remote requester",
    remoteQuoteResults.every(
      (item) =>
        item.result?.success === false &&
        item.result.contentItems.some((entry) => entry.text.includes("A team member's message cannot read workflows")),
    ),
  );
  await channelIdle(channelId);

  await runCauseEffect(events.setWebhookDomain({ domain: "hooks.example.com" }));
  const webhook = await callFromChannel(channelId, agent.id, "create_webhook_routine", {
    name: "Channel authorization webhook",
    instruction: "Report the event.",
  });
  assert.ok(webhook.success, webhook.text);
  const { routineId, url } = z.object({ routineId: z.string(), url: z.string() }).parse(JSON.parse(webhook.text));
  const routineOwner = { kind: "agent", id: agent.id } as const;
  const routinesBefore = await runCauseEffect(events.listRoutines({ owner: routineOwner }));
  pass(
    "An owner-created webhook routine reports the configured domain",
    url.startsWith("https://hooks.example.com/v1/webhooks/") &&
      routinesBefore.some(
        (item) => item.id === routineId && item.trigger.kind === "webhook" && item.trigger.url === url,
      ),
  );
  const deniedCalls: readonly ToolCall[] = [
    ["list_workflows", {}],
    ["read_workflow", { workflowId: channelWorkflowId }],
    ["read_workflow_runs", { workflowId: channelWorkflowId }],
    ["edit_workflow", { workflowId: channelWorkflowId, title: "Refused change" }],
    ["run_workflow", { workflowId: channelWorkflowId }],
    ["delete_workflow", { workflowId: channelWorkflowId }],
    ["create_webhook_routine", { agentId: agent.id, name: "Refused webhook", instruction: "Report the event." }],
    ["update_webhook_routine", { agentId: agent.id, routineId, name: "Refused update" }],
    ["delete_routine", { agentId: agent.id, routineId }],
  ];

  const remoteOrigin = "A remote member started this request.";
  await sendChannel(channelId, agent.id, remoteOrigin, MEMBER);
  await channelIdle(channelId);
  const originalMessage = agents.channels.store
    .messages(channelId)
    .find((message) => message.message.text === remoteOrigin);
  assert.ok(originalMessage?.taskId);
  const beforeFollowUp = toolLogs().length;
  const followUp = "Owner follow-up to a remote request";
  await sendChannel(channelId, agent.id, batchText(followUp, deniedCalls), PERSON, originalMessage.id);
  await checkRefusedBatch(followUp, beforeFollowUp, deniedCalls, true);
  await channelIdle(channelId);
  const continued = agents.channels.store.task(channelId, originalMessage.taskId);
  pass(
    "The owner follow-up keeps the instruction from the remote request",
    continued?.instruction === remoteOrigin && continued.requestMessageId !== originalMessage.id,
  );

  const leadAnswer = agents.channels.store
    .messages(channelId)
    .find(
      (message) => message.author.id === agent.id && message.taskId !== null && message.message.status === "completed",
    );
  assert.ok(leadAnswer);
  const heldResult = "The assigned agent is ready for a follow-up.";
  const beforeHeld = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    callText("channel_assign", {
      recipientAgentId: worker.id,
      task: batchText("Held assignment", [["channel_result", { text: heldResult }]], { hold: true }),
      expectedResult: "Report the workflow result.",
      sourceMessageIds: [target.id],
    }),
  );
  const initialHold = await logged(
    "The assigned agent posts a result before it ends the turn",
    beforeHeld,
    "channel_result",
  );
  assert.ok(initialHold.success && initialHold.text.includes('"accepted":true'), initialHold.text);
  const heldMessage = await waitFor("the result message from the held assignment", () =>
    agents.channels.store.messages(channelId).find((message) => message.message.text === heldResult),
  );
  assert.ok(heldMessage.taskId);
  const parentTask = agents.channels.store.task(channelId, heldMessage.taskId);
  assert.ok(parentTask?.parentTaskId);
  const beforeAncestorReply = toolLogs().length;
  const ancestorReply = "Reply to a remote continuation of an owner's assignment";
  await sendChannel(
    channelId,
    worker.id,
    callText("channel_reply", { messageId: leadAnswer.id, text: batchText(ancestorReply, deniedCalls) }),
    MEMBER,
    heldMessage.id,
  );
  const replySent = await logged("The continued assignment sends a reply", beforeAncestorReply, "channel_reply");
  assert.ok(replySent.success && replySent.text.includes('"accepted":true'), replySent.text);
  await checkRefusedBatch(ancestorReply, beforeAncestorReply, deniedCalls, true);
  await channelIdle(channelId);
  const replyId = z.object({ messageId: z.string() }).parse(JSON.parse(replySent.text)).messageId;
  const replyTask = agents.channels.store.tasks(channelId).find((task) => task.requestMessageId === replyId);
  assert.equal(replyTask?.parentTaskId, parentTask.id);
  assert.equal(replyTask?.rootTaskId, parentTask.rootTaskId);
  const rootRequestId = agents.channels.store.task(channelId, parentTask.rootTaskId)?.requestMessageId;
  assert.ok(rootRequestId);
  pass(
    "The reply task has a remote parent request and a local root request",
    agents.channels.store.message(channelId, rootRequestId)?.author.id === PERSON.id &&
      agents.channels.store
        .messages(channelId)
        .some((message) => message.taskId === parentTask.id && message.author.id === MEMBER.id),
  );

  teamApi = await startWorkflowGateTeamApi({ root, agents, mailbox });
  const teamMemberRequest = "Team API member message";
  const beforeTeamMember = toolLogs().length;
  await sendChannel(channelId, agent.id, batchText(teamMemberRequest, deniedCalls), teamApi.member);
  await checkRefusedBatch(teamMemberRequest, beforeTeamMember, deniedCalls, true);
  await channelIdle(channelId);

  for (const remote of [false, true]) {
    const label = remote ? "Remote request routed after owner follow-up" : "Owner request routed after owner follow-up";
    const routedChannelId = crypto.randomUUID();
    await runCauseEffect(
      agents.channels.command(
        {
          type: "save",
          operationId: crypto.randomUUID(),
          channelId: routedChannelId,
          draft: {
            name: "routing",
            title: "Requester routing fixture",
            instructions: "",
            members: [{ agentId: agent.id }, { agentId: worker.id }],
            leadAgentId: agent.id,
          },
        },
        PERSON,
      ),
    );
    const pausedTaskId = crypto.randomUUID();
    const originalRequestId = crypto.randomUUID();
    const calls: readonly ToolCall[] = remote
      ? deniedCalls.filter(
          ([tool]) => tool === "read_workflow" || tool === "edit_workflow" || tool === "create_webhook_routine",
        )
      : [["read_workflow", { workflowId: channelWorkflowId }]];
    const instruction = batchText(label, calls);
    const sender = remote ? teamApi.member : PERSON;
    channelStore.update(channelStore.get(routedChannelId), {
      tasks: [
        {
          id: pausedTaskId,
          channelId: routedChannelId,
          parentTaskId: null,
          rootTaskId: pausedTaskId,
          ownerAgentId: null,
          requestMessageId: originalRequestId,
          instruction,
          attachmentDraftIds: [],
          expectedResult: "Report the result.",
          sourceMessageIds: [originalRequestId],
          dependencies: [],
          resources: [],
          state: "paused",
          revision: 0,
          assignmentCount: 0,
          error: null,
        },
      ],
      messages: [
        {
          id: originalRequestId,
          channelId: routedChannelId,
          sequence: 0,
          author: { kind: "member", id: sender.id, name: sender.name },
          taskId: pausedTaskId,
          superseded: false,
          message: {
            id: originalRequestId,
            text: instruction,
            author: "user",
            createdAt: new Date().toISOString(),
            status: "completed",
          },
        },
      ],
    });
    const before = toolLogs().length;
    await sendChannel(routedChannelId, null, "Continue the original request.", PERSON, originalRequestId);
    await channelIdle(routedChannelId);
    const routedTasks = channelStore.tasks(routedChannelId);
    const sibling = routedTasks.find((task) => task.id !== pausedTaskId && task.revision === 0);
    const assignments = channelStore.assignments(routedChannelId);
    pass(
      `${label} produces two agent tasks with the retained instruction`,
      routedTasks.length === 2 &&
        sibling?.instruction === instruction &&
        sibling.requestMessageId !== originalRequestId &&
        channelStore
          .taskRequestMessages(routedChannelId, [sibling])
          .messages.some((message) => message?.id === originalRequestId) &&
        new Set(assignments.map((assignment) => assignment.agentId)).size === 2,
    );
    for (const [tool] of calls) {
      const results = toolLogs()
        .slice(before)
        .filter((entry) => entry.label === label && entry.tool === tool);
      pass(
        `Both agents ${remote ? "are refused" : "can use"} ${tool} after ${label}`,
        results.length === 2 &&
          new Set(results.map((result) => assignments.find((item) => item.turnId === result.turnId)?.taskId)).size ===
            2 &&
          results.every((result) =>
            remote
              ? result.result?.success === false &&
                result.result.contentItems.some((item) =>
                  item.text.includes(
                    tool === "read_workflow" ? "A team member's message cannot read workflows" : REFUSAL,
                  ),
                )
              : result.result?.success === true,
          ),
        JSON.stringify(results),
      );
    }
  }

  for (const responder of ["Owner", "Remote member", "Local script"] as const) {
    const label = `${responder} answers the owner's prompt`;
    const answer = `Use the input from ${responder}.`;
    const nonOwner = responder !== "Owner";
    const questionId = "workflow-input";
    const calls: readonly ToolCall[] = nonOwner
      ? deniedCalls.filter(
          ([tool]) =>
            tool === "read_workflow" ||
            tool === "run_workflow" ||
            tool === "edit_workflow" ||
            tool === "update_webhook_routine",
        )
      : [["read_workflow", { workflowId: channelWorkflowId }]];
    const before = toolLogs().length;
    const beforePrompt = prompts.length;
    await sendChannel(
      channelId,
      agent.id,
      batchText(label, [
        ["ask_user", { questions: [{ id: questionId, question: "Which input should I use?" }] }],
        ...calls,
      ]),
    );
    const prompt = await waitFor(label, () => prompts.slice(beforePrompt).find((item) => item.agentId === agent.id));
    const requester = await runCauseEffect(agents.channels.turnRequester(channelId, agent.id, prompt.turnId));
    assert.equal(requester.kind, "local");
    const answers = { [questionId]: [answer] };
    if (responder === "Local script") {
      await runCauseEffect(store.updateAgent({ agentId: agent.id, allowAutomation: true }));
      const localPrompt = agents
        .getLocalAttention(agent.id)
        .prompts.find((item) => item.questions.some((question) => question.id === questionId));
      assert.ok(localPrompt && !localPrompt.requiresOpenBot);
      await runCauseEffect(
        agents.respondToLocalAttention(agent.id, { kind: "prompt", requestId: localPrompt.requestId, answers }),
      );
    } else {
      const response = await teamApi.answerPrompt(responder === "Owner" ? teamApi.owner : teamApi.member, {
        requestId: prompt.requestId,
        answers,
      });
      assert.equal(response.status, 204, response.text);
    }
    const answered = await logged(label, before, "ask_user", label);
    pass(
      `${label} and the agent receives the answer`,
      answered.success && answered.text.includes(answer),
      answered.text,
    );
    if (nonOwner) await checkRefusedBatch(label, before, calls, true);
    else {
      const read = await logged(label, before, "read_workflow", label);
      pass("The owner retains workflow access after answering", read.success, read.text);
    }
    await channelIdle(channelId);
    const assignment = channelStore.assignments(channelId).find((item) => item.turnId === prompt.turnId);
    assert.ok(assignment);
    const task = channelStore.task(channelId, assignment.taskId);
    assert.ok(task);
    pass(
      `${label} with the correct persisted provenance`,
      channelStore.taskRequestMessages(channelId, [task]).hasRemoteControl === nonOwner,
    );
  }

  for (const type of ["resume", "reassign"] as const) {
    const label = `Team API task ${type}`;
    const ready = join(root, `task-${type}-ready`);
    const calls = deniedCalls.filter(
      ([tool]) => tool === "read_workflow" || tool === "edit_workflow" || tool === "create_webhook_routine",
    );
    const text = batchText(label, calls, { startAfterFile: ready });
    const before = toolLogs().length;
    await sendChannel(channelId, agent.id, text);
    const running = await waitFor(`owner task is running before ${type}`, () =>
      channelStore.tasks(channelId).find((task) => task.instruction === text && task.state === "running"),
    );
    await runCauseEffect(
      agents.channels.command(
        {
          type: "stop",
          operationId: crypto.randomUUID(),
          channelId,
          taskId: running.id,
          recipientAgentId: null,
        },
        PERSON,
      ),
    );
    assert.equal(channelStore.task(channelId, running.id)?.state, "paused");
    await writeFile(ready, "");
    const response = await teamApi.command(teamApi.member, {
      type,
      operationId: crypto.randomUUID(),
      channelId,
      taskId: running.id,
      recipientAgentId: type === "reassign" ? worker.id : null,
    });
    assert.equal(response.status, 200, response.text);
    await checkRefusedBatch(label, before, calls, true);
    await channelIdle(channelId);
    const toolTurn = toolLogs()
      .slice(before)
      .find((entry) => entry.label === label)?.turnId;
    const restarted = channelStore.assignments(channelId).find((assignment) => assignment.turnId === toolTurn);
    pass(
      `The Team API can ${type} the task without owner authority`,
      restarted?.taskId === running.id &&
        restarted.taskRevision > running.revision &&
        restarted.agentId === (type === "reassign" ? worker.id : agent.id),
    );
  }

  const continuationLabel = "Owner parent after the remote grandchild result";
  const continuationCalls = deniedCalls.filter(
    ([tool]) => tool === "read_workflow" || tool === "edit_workflow" || tool === "create_webhook_routine",
  );
  const childLabel = "Child returns the remote grandchild result";
  const leafLabel = "Remote grandchild returns a result";
  const leafReady = join(root, "grandchild-ready");
  const continuationPrograms: Record<string, ProviderToolBatch> = {
    parent: {
      __label: continuationLabel,
      __calls: [
        {
          __tool: "channel_assign",
          recipientAgentId: worker.id,
          task: "WORKFLOW-FIXTURE child",
          expectedResult: "Report the dependency's result.",
          sourceMessageIds: [target.id],
        },
      ],
      __onResume: continuationCalls.map(([tool, args]) => ({ __tool: tool, ...args })),
    },
    child: {
      __label: childLabel,
      __calls: [
        {
          __tool: "channel_assign",
          recipientAgentId: agent.id,
          task: "WORKFLOW-FIXTURE grandchild",
          expectedResult: "Return the finding.",
          sourceMessageIds: [target.id],
        },
      ],
      __onResume: [{ __tool: "channel_result", text: "The dependent work is complete." }],
    },
    grandchild: {
      __label: leafLabel,
      __calls: [{ __tool: "channel_result", text: "The remote member resumed this finding." }],
      __startAfterFile: leafReady,
    },
  };
  await writeFile(continuationFixture, JSON.stringify(continuationPrograms));
  const beforeContinuation = toolLogs().length;
  await sendChannel(channelId, agent.id, "WORKFLOW-FIXTURE parent");
  const fixtureTasks = () =>
    channelStore.tasks(channelId).filter((task) => task.instruction.startsWith("WORKFLOW-FIXTURE"));
  const [parentBefore, childBefore, leafBefore] = await waitFor(
    "two blocked ancestors and a running grandchild",
    () => {
      const tasks = fixtureTasks();
      const parent = tasks.find(
        (task) =>
          task.instruction === "WORKFLOW-FIXTURE parent" && (task.state === "waiting" || task.state === "queued"),
      );
      const child = tasks.find((task) => task.parentTaskId === parent?.id && task.state === "waiting");
      const leaf = tasks.find((task) => task.parentTaskId === child?.id && task.state === "running");
      return parent && child && leaf && parent.dependencies.includes(child.id) && child.dependencies.includes(leaf.id)
        ? ([parent, child, leaf] as const)
        : null;
    },
  ).catch((error) => {
    throw new Error(`The continuation did not hold: ${JSON.stringify(fixtureTasks())}`, { cause: error });
  });
  await runCauseEffect(
    agents.channels.command(
      {
        type: "stop",
        operationId: crypto.randomUUID(),
        channelId,
        taskId: leafBefore.id,
        recipientAgentId: null,
      },
      PERSON,
    ),
  );
  assert.equal(channelStore.task(channelId, leafBefore.id)?.state, "paused");
  await writeFile(leafReady, "");
  const resumeWithRemoteMember = await teamApi.command(teamApi.member, {
    type: "resume",
    operationId: crypto.randomUUID(),
    channelId,
    taskId: leafBefore.id,
    recipientAgentId: null,
  });
  assert.equal(resumeWithRemoteMember.status, 200, resumeWithRemoteMember.text);
  for (const [label, taskId] of [
    [leafLabel, leafBefore.id],
    [childLabel, childBefore.id],
  ] as const) {
    const result = await logged(label, beforeContinuation, "channel_result", label);
    const assignment = channelStore.assignments(channelId).find((item) => item.turnId === result.turnId);
    pass(
      `${label} in the expected task`,
      result.success && result.text.includes('"accepted":true') && assignment?.taskId === taskId,
      result.text,
    );
  }
  await checkRefusedBatch(continuationLabel, beforeContinuation, continuationCalls, true);
  await channelIdle(channelId);
  const parentCalls = toolLogs()
    .slice(beforeContinuation)
    .filter((entry) => entry.label === continuationLabel);
  const parentAssignments = channelStore.assignments(channelId);
  const initialParentAssignment = parentAssignments.find((item) => item.turnId === parentCalls[0]?.turnId);
  const resumedParentAssignment = parentAssignments.find((item) => item.turnId === parentCalls.at(-1)?.turnId);
  const continuedParent = channelStore.task(channelId, parentBefore.id);
  const continuedChild = channelStore.task(channelId, childBefore.id);
  const continuedLeaf = channelStore.task(channelId, leafBefore.id);
  pass(
    "The original owner task continued after both descendant results and kept their remote provenance",
    continuedParent?.state === "completed" &&
      continuedParent.requestMessageId === parentBefore.requestMessageId &&
      initialParentAssignment?.taskId === parentBefore.id &&
      resumedParentAssignment?.taskId === parentBefore.id &&
      resumedParentAssignment.taskRevision > initialParentAssignment.taskRevision &&
      resumedParentAssignment.awaitedTaskIds.includes(childBefore.id) &&
      continuedChild?.state === "completed" &&
      continuedLeaf?.state === "completed" &&
      channelStore.taskRequestMessages(channelId, [continuedParent]).hasRemoteControl,
  );

  const lateCalls = deniedCalls.filter(
    ([tool]) => tool === "edit_workflow" || tool === "run_workflow" || tool === "create_webhook_routine",
  );
  const lateLabel = "Old provider turn";
  const beforeLate = toolLogs().length;
  await sendChannel(channelId, agent.id, batchText(lateLabel, lateCalls, { turnId: completed.turnId }));
  await checkRefusedBatch(lateLabel, beforeLate, lateCalls, false);
  await channelIdle(channelId);
  const lateResult = toolLogs()
    .slice(beforeLate)
    .find((entry) => entry.label === lateLabel);
  assert.ok(lateResult);
  pass(
    "The provider used a completed channel turn ID",
    agents.channels.store
      .assignments(channelId)
      .some((assignment) => assignment.turnId === lateResult.turnId && assignment.state === "completed"),
  );
  pass(
    "Refused follow-ups, replies, Team API messages and late calls leave stored workflows and routines intact",
    JSON.stringify(await stored(channelWorkflowId)) === JSON.stringify(beforeRefusals) &&
      JSON.stringify(await readRuns()) === JSON.stringify(runsBeforeRefusals) &&
      JSON.stringify(await runCauseEffect(events.listRoutines({ owner: routineOwner }))) ===
        JSON.stringify(routinesBefore) &&
      approvals.length === approvalCount,
  );

  const transferredCalls: readonly ToolCall[] = [
    ["edit_workflow", { workflowId: channelWorkflowId, title: "Updated by the transferred agent" }],
    ["run_workflow", { workflowId: channelWorkflowId }],
    ["create_webhook_routine", { name: "Transferred webhook", instruction: "Report the event." }],
    ["update_webhook_routine", { agentId: agent.id, routineId, name: "Updated by the transferred agent" }],
  ];
  const transfer = "Transfer an owner request";
  const transferred = "New assignee";
  const beforeTransfer = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    batchText(transfer, [
      [
        "channel_transfer",
        {
          recipientAgentId: worker.id,
          task: batchText(transferred, transferredCalls),
          expectedResult: "Report the workflow and routine changes.",
          sourceMessageIds: [target.id],
        },
      ],
    ]),
  );
  const transferResult = await logged(transfer, beforeTransfer, "channel_transfer", transfer);
  assert.ok(transferResult.success && transferResult.text.includes('"accepted":true'), transferResult.text);
  for (const [tool] of transferredCalls) {
    const result = await logged(transferred, beforeTransfer, tool, transferred);
    pass(`The new assignee can use ${tool}`, result.success, result.text);
  }
  await channelIdle(channelId);
  const oldAssignee = "Old assignee after transfer";
  const beforeOldAssignee = toolLogs().length;
  await sendChannel(channelId, agent.id, batchText(oldAssignee, lateCalls, { turnId: transferResult.turnId }));
  await checkRefusedBatch(oldAssignee, beforeOldAssignee, lateCalls, false);
  await channelIdle(channelId);
  pass(
    "The transferred agent's changes reached workflow and routine storage",
    (await stored(channelWorkflowId))?.title === "Updated by the transferred agent" &&
      (await runCauseEffect(events.listRoutines({ owner: routineOwner }))).some(
        (routine) => routine.id === routineId && routine.name === "Updated by the transferred agent",
      ) &&
      (await runCauseEffect(events.listRoutines({ owner: { kind: "agent", id: worker.id } }))).some(
        (routine) => routine.name === "Transferred webhook",
      ),
  );

  const createAgentWorkflow = (title: string) => {
    assert.ok(workflows);
    return runCauseEffect(
      workflows.create({
        title,
        graph: {
          nodes: [{ id: "agent", kind: "agent", at: { x: 0, y: 0 }, fields: { agentId: agent.id, task: "Wait." } }],
          edges: [],
          strokes: [],
        },
      }),
    );
  };

  const createRunningWorkflow = async (title: string) => {
    assert.ok(workflows);
    const detail = await createAgentWorkflow(title);
    const run = await runCauseEffect(
      workflows.startRun({ workflowId: detail.summary.id, requestId: crypto.randomUUID() }),
    );
    const step = await waitFor("the running workflow step has a delivery", () =>
      workflowRuns.steps(run.run.id).find((step) => step.status === "running" && step.deliveryId !== null),
    );
    return { workflowId: detail.summary.id, runId: run.run.id, stepId: step.id, deliveryId: step.deliveryId };
  };

  const reviseRunningAssignment = (turnId?: string) => {
    const channelStore = agents.channels.store;
    const assignment = channelStore
      .assignments(channelId)
      .find(
        (item) =>
          item.agentId === agent.id && item.state === "running" && (turnId === undefined || item.turnId === turnId),
      );
    assert.ok(assignment);
    const task = channelStore.task(channelId, assignment.taskId);
    assert.ok(task);
    channelStore.update(channelStore.get(channelId), {
      tasks: [{ ...task, revision: task.revision + 1 }],
      assignments: [{ ...assignment, taskRevision: task.revision + 1 }],
    });
  };

  for (const form of ["shared key", "agent key", "login"] as const) {
    const modes = [
      "current",
      "stale at submission",
      "stale before storage",
      "stale during storage",
      "revoked session before storage",
      "changes after final check",
      "stale before delivery",
    ] as const;
    for (const mode of modes) {
      if (
        (mode === "stale before delivery" ||
          mode === "stale during storage" ||
          mode === "changes after final check" ||
          mode === "revoked session before storage") &&
        form !== "shared key"
      )
        continue;
      const label = `Admin answers a ${form} form, ${mode}`;
      const secret = `e2e-credential-${crypto.randomUUID()}`;
      const name = form === "shared key" ? "WORKFLOW_SHARED_KEY" : "WORKFLOW_AGENT_KEY";
      const website = "workflow-gate.example.test";
      const login = { kind: "login", title: label, website } as const;
      const key = { title: label, name };
      const spec = form === "login" ? vaultRequestFormSpec(login) : apiKeyFormSpec({ ...key, vault: true });
      assert.ok(spec && typeof spec !== "string" && spec.type === "form");
      const values: Record<string, string> =
        form === "login" ? { website, username: "fixture", password: secret } : { [API_KEY_FIELD_ID]: secret };
      if (form !== "login") {
        const scope = spec.fields?.find((field) => field.id === API_KEY_SCOPE_FIELD_ID)?.value;
        assert.ok(typeof scope === "string");
        values[API_KEY_SCOPE_FIELD_ID] = form === "agent key" ? API_KEY_SCOPE_AGENT : scope;
      }
      const answers = uiBlockAnswersFromResponse(spec, { actionId: "submit", values });
      const tool = form === "login" ? "request_vault_item" : "request_api_key";
      const before = toolLogs().length;
      const beforePrompt = prompts.length;
      await sendChannel(channelId, agent.id, batchText(label, [[tool, form === "login" ? login : key]]));
      const prompt = await waitFor(label, () => prompts.slice(beforePrompt).find((item) => item.agentId === agent.id));
      if (mode === "current") {
        const response = await teamApi.answerPrompt(teamApi.admin, { requestId: prompt.requestId, answers });
        assert.equal(response.status, 204);
        const delivered = await waitFor(label, () =>
          toolLogs()
            .slice(before)
            .find((item) => item.label === label && item.tool === tool),
        );
        const record = vaultStore.read();
        const saved =
          form === "login"
            ? record.logins.some((item) => item.password === secret)
            : record.apiKeys.some(
                (item) =>
                  item.name === name &&
                  item.key === secret &&
                  (form === "agent key" ? item.agents?.includes(agent.id) : item.agents === undefined),
              );
        pass(
          `An admin can answer a ${form} form for the current assignment`,
          saved &&
            delivered.result?.success === true &&
            delivered.result.contentItems.some((item) => item.text.includes('"status":"saved"')) &&
            delivered.result.contentItems.every((item) => !item.text.includes(secret)),
        );
        await channelIdle(channelId);
        continue;
      }

      const savedBefore = readFileSync(vaultFile);
      const recordBefore = JSON.stringify(vaultStore.read());
      if (mode === "stale at submission") reviseRunningAssignment(prompt.turnId);
      const afterCommit = mode === "stale before delivery";
      const barrier = { entered: Deferred.makeUnsafe<void>(), release: Deferred.makeUnsafe<void>(), afterCommit };
      let revisedDuringEncryption = false;
      let committedBeforeRevision = false;
      if (mode === "stale during storage") {
        duringVaultEncryption = () => {
          reviseRunningAssignment(prompt.turnId);
          revisedDuringEncryption = true;
        };
      } else if (mode === "changes after final check") {
        duringVaultEncryption = () => {
          atVaultCommit = () => {
            assert.ok(readFileSync(vaultFile).equals(savedBefore));
            queueMicrotask(() => {
              committedBeforeRevision = !readFileSync(vaultFile).equals(savedBefore);
              reviseRunningAssignment(prompt.turnId);
            });
          };
        };
      } else vaultWriteBarrier = barrier;
      const revokedSession = mode === "revoked session before storage";
      const submitting: Promise<{ status: number; text: string }> = teamApi.answerPrompt(
        revokedSession ? teamApi.revocableAdmin : teamApi.admin,
        {
          requestId: prompt.requestId,
          answers,
        },
      );
      try {
        const first = await Promise.race([
          Effect.runPromise(Deferred.await(barrier.entered).pipe(Effect.timeout("20 seconds"))).then(() => "store"),
          submitting.then(() => "response"),
        ]);
        assert.equal(
          first,
          mode === "stale before storage" || revokedSession || afterCommit ? "store" : "response",
          label,
        );
        if (revokedSession) await teamApi.revokeAdminSession();
        else if (first === "store") reviseRunningAssignment(prompt.turnId);
        if (mode === "stale during storage") assert.ok(revisedDuringEncryption);
      } finally {
        vaultWriteBarrier = undefined;
        duringVaultEncryption = undefined;
        atVaultCommit = undefined;
        await runCauseEffect(Deferred.succeed(barrier.release, undefined));
        await runCauseEffect(Deferred.succeed(barrier.entered, undefined));
      }
      const response = await submitting;
      if (mode === "changes after final check") {
        pass(
          "The Vault swap finishes before a queued assignment change can run",
          committedBeforeRevision &&
            response.status === 409 &&
            vaultStore.read().apiKeys.some((item) => item.name === name && item.key === secret),
          `HTTP ${response.status}`,
        );
      } else if (afterCommit) {
        pass(
          "The Team API refuses delivery after the assignment changes even if the key was saved while active",
          response.status === 409 &&
            vaultStore.read().apiKeys.some((item) => item.name === name && item.key === secret),
          `HTTP ${response.status}`,
        );
      } else {
        pass(
          revokedSession
            ? "A revoked Team API session cannot save a queued credential and leaves the Vault unchanged"
            : `The Team API refuses a ${form} answer when the assignment is ${mode} and leaves the Vault unchanged`,
          response.status === 409 &&
            JSON.stringify(vaultStore.read()) === recordBefore &&
            readFileSync(vaultFile).equals(savedBefore),
          `HTTP ${response.status}`,
        );
      }
      const assignment = channelStore.assignments(channelId).find((item) => item.turnId === prompt.turnId);
      assert.ok(assignment);
      await runCauseEffect(
        agents.channels.command(
          {
            type: "stop",
            operationId: crypto.randomUUID(),
            channelId,
            taskId: assignment.taskId,
            recipientAgentId: null,
          },
          PERSON,
        ),
      );
      await channelIdle(channelId);
      pass(
        `The agent gets no saved ${form} result when the assignment is ${mode}`,
        !toolLogs()
          .slice(before)
          .some(
            (item) =>
              item.label === label &&
              item.result?.contentItems.some(
                (entry) => entry.text.includes('"status":"saved"') || entry.text.includes(secret),
              ),
          ),
      );
    }
  }

  for (const mode of ["full run", "single step"] as const) {
    const target = await createAgentWorkflow(`Start a ${mode}`);
    const holder = await createRunningWorkflow(`Hold the workflow lock for a ${mode}`);
    const barrier = { entered: Deferred.makeUnsafe<void>(), release: Deferred.makeUnsafe<void>() };
    stopBarrier = barrier;
    const stopping = runCauseEffect(workflows.stopRun(holder.runId));
    await Effect.runPromise(Deferred.await(barrier.entered).pipe(Effect.timeout("20 seconds")));
    const starting = Deferred.makeUnsafe<string>();
    startingWorkflow = starting;
    const pendingRun = callFromChannel(channelId, agent.id, "run_workflow", {
      workflowId: target.summary.id,
      ...(mode === "single step" ? { only: true, fromNodeId: "agent" } : {}),
    });
    assert.equal(
      await Effect.runPromise(Deferred.await(starting).pipe(Effect.timeout("20 seconds"))),
      target.summary.id,
    );
    reviseRunningAssignment();
    await runCauseEffect(Deferred.succeed(barrier.release, undefined));
    await stopping;
    const refused = await pendingRun;
    startingWorkflow = undefined;
    stopBarrier = undefined;
    const page = await runCauseEffect(workflows.runs({ workflowId: target.summary.id, limit: 1 }));
    pass(
      `A revised assignment cannot start a ${mode} after waiting for the workflow lock`,
      !refused.success &&
        refused.text.includes("channel assignment") &&
        page.runs.length === 0 &&
        page.soloSteps.length === 0,
      refused.text,
    );
  }

  for (const operation of ["create", "saveGraph", "rename"] as const) {
    const title = `Refused edit with ${operation}`;
    const target = await createAgentWorkflow(`Edit target for ${operation}`);
    const holder = await createRunningWorkflow(`Hold the workflow lock for ${operation}`);
    const before = await stored(target.summary.id);
    const barrier = { entered: Deferred.makeUnsafe<void>(), release: Deferred.makeUnsafe<void>() };
    stopBarrier = barrier;
    const stopping = runCauseEffect(workflows.stopRun(holder.runId));
    await Effect.runPromise(Deferred.await(barrier.entered).pipe(Effect.timeout("20 seconds")));
    const entered = Deferred.makeUnsafe<void>();
    editingWorkflow = { operation, entered };
    const args: WorkflowToolArgs =
      operation === "create"
        ? { title }
        : operation === "saveGraph"
          ? {
              workflowId: target.summary.id,
              title,
              ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }],
            }
          : { workflowId: target.summary.id, title };
    const pending = callFromChannel(channelId, agent.id, "edit_workflow", args);
    await Effect.runPromise(Deferred.await(entered).pipe(Effect.timeout("20 seconds")));
    reviseRunningAssignment();
    await Effect.runPromise(Deferred.succeed(barrier.release, undefined));
    await stopping;
    const refused = await pending;
    editingWorkflow = undefined;
    stopBarrier = undefined;
    pass(
      `A revised assignment cannot ${operation} after waiting for the workflow lock`,
      !refused.success &&
        refused.text.includes("channel assignment") &&
        JSON.stringify(await stored(target.summary.id)) === JSON.stringify(before) &&
        !(await runCauseEffect(workflows.list())).some((workflow) => workflow.title === title),
      refused.text,
    );
  }

  const editTarget = await createAgentWorkflow("Title before the combined edit");
  const editId = editTarget.summary.id;
  const editBefore = await runCauseEffect(workflows.get(editId));
  const versionsBefore = await runCauseEffect(workflows.versions(editId));
  const combinedEdit: WorkflowToolArgs = {
    workflowId: editId,
    title: "Combined workflow edit",
    ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }],
  };
  database.connection.exec(`CREATE TEMP TRIGGER reject_workflow_title BEFORE UPDATE OF title ON workflows
    WHEN NEW.title = 'Combined workflow edit'
    BEGIN SELECT RAISE(ABORT, 'The test database refused the title write.'); END`);
  try {
    const failedEdit = await callFromChannel(channelId, agent.id, "edit_workflow", combinedEdit);
    pass(
      "A failed title write rolls back the channel workflow graph, revision and version",
      !failedEdit.success &&
        JSON.stringify(await runCauseEffect(workflows.get(editId))) === JSON.stringify(editBefore) &&
        JSON.stringify(await runCauseEffect(workflows.versions(editId))) === JSON.stringify(versionsBefore),
      failedEdit.text,
    );
  } finally {
    database.connection.exec("DROP TRIGGER reject_workflow_title");
  }
  const retriedEdit = await callFromChannel(channelId, agent.id, "edit_workflow", combinedEdit);
  const edited = await runCauseEffect(workflows.get(editId));
  pass(
    "A successful channel workflow edit saves the title and graph together",
    retriedEdit.success &&
      edited.summary.title === combinedEdit.title &&
      edited.revision === editBefore.revision + 1 &&
      edited.graph.nodes.some((node) => node.kind === "trigger" && node.fields.trigger === "manual"),
    retriedEdit.text,
  );

  for (const wait of ["open step", "workflow lock"] as const) {
    const target = await createRunningWorkflow(`Delete waits for ${wait}`);
    const holder = wait === "workflow lock" ? await createRunningWorkflow("Hold the workflow lock") : null;
    const barrier = { entered: Deferred.makeUnsafe<void>(), release: Deferred.makeUnsafe<void>() };
    stopBarrier = barrier;
    const stopping = holder ? runCauseEffect(workflows.stopRun(holder.runId)) : null;
    if (stopping) await Effect.runPromise(Deferred.await(barrier.entered).pipe(Effect.timeout("20 seconds")));
    const beforeApproval = approvals.length;
    const pendingDelete = callFromChannel(channelId, agent.id, "delete_workflow", { workflowId: target.workflowId });
    const approval = await waitFor(
      "the deletion approval before changing the assignment",
      () => approvals[beforeApproval],
    );
    await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision: "accept" }));
    await waitFor("the approved deletion reaches the workflow service", () => removingWorkflowId === target.workflowId);
    if (!stopping) await Effect.runPromise(Deferred.await(barrier.entered).pipe(Effect.timeout("20 seconds")));
    reviseRunningAssignment(approval.turnId);
    await runCauseEffect(Deferred.succeed(barrier.release, undefined));
    await stopping;
    const refused = await pendingDelete;
    stopBarrier = undefined;
    pass(
      `A revised assignment cannot delete a workflow after waiting for ${wait}`,
      !refused.success &&
        refused.text.includes("channel assignment") &&
        (await stored(target.workflowId)) !== null &&
        workflowRuns.step(target.stepId)?.status === "running" &&
        target.deliveryId !== null &&
        !stoppedDeliveries.has(target.deliveryId),
      refused.text,
    );
  }

  const deleteTarget = await createRunningWorkflow("Keep a workflow when its step does not stop");
  assert.ok(deleteTarget.deliveryId);
  const interruptFailure = { deliveryId: deleteTarget.deliveryId, attempted: false };
  const approveChannelDelete = async () => {
    const before = approvals.length;
    const pending = callFromChannel(channelId, agent.id, "delete_workflow", { workflowId: deleteTarget.workflowId });
    const approval = await waitFor("the deletion approval for the running workflow", () => approvals[before]);
    await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision: "accept" }));
    return pending;
  };
  failingStop = interruptFailure;
  try {
    const failedDelete = await approveChannelDelete();
    pass(
      "A failed step interruption keeps the channel workflow, run and active step",
      !failedDelete.success &&
        interruptFailure.attempted &&
        (await stored(deleteTarget.workflowId)) !== null &&
        workflowRuns.run(deleteTarget.runId)?.status === "running" &&
        workflowRuns.step(deleteTarget.stepId)?.status === "running" &&
        !stoppedDeliveries.has(interruptFailure.deliveryId),
      failedDelete.text,
    );
  } finally {
    failingStop = undefined;
  }
  const retriedDelete = await approveChannelDelete();
  pass(
    "A retry deletes the channel workflow only after its active step stops",
    retriedDelete.success &&
      stoppedDeliveries.has(interruptFailure.deliveryId) &&
      (await stored(deleteTarget.workflowId)) === null &&
      workflowRuns.run(deleteTarget.runId) === null &&
      workflowRuns.step(deleteTarget.stepId) === null,
    retriedDelete.text,
  );

  for (const mode of ["unchanged", "revised after approval", "revised with the card open"] as const) {
    const title = `Deletion after the provider deadline, ${mode}`;
    const target = await createAgentWorkflow(title);
    const retryAfterFile = join(root, `retry-deletion-${target.summary.id}`);
    const deleteCall = ["delete_workflow", { workflowId: target.summary.id }] as const;
    const beforeApproval = approvals.length;
    const beforeCall = toolLogs().length;
    await sendChannel(channelId, agent.id, batchText(title, [deleteCall, deleteCall], { retryAfterFile }));
    const waiting = await logged(title, beforeCall, "delete_workflow", title);
    const approval = approvals[beforeApproval];
    assert.ok(approval);
    pass(
      `The provider deadline leaves the deletion approval open, ${mode}`,
      waiting.success &&
        waiting.text.includes('"status":"waiting"') &&
        !!agents.pendingApproval(approval.requestId) &&
        (await stored(target.summary.id)) !== null,
      waiting.text,
    );
    if (mode !== "revised with the card open") {
      const response = await teamApi.answer(teamApi.owner, approval.requestId, "accept");
      assert.equal(response.status, 204, response.text);
    }
    if (mode !== "unchanged") reviseRunningAssignment(approval.turnId);
    const beforeRetry = toolLogs().length;
    await writeFile(retryAfterFile, "");
    const result = await logged(`${title}, retry`, beforeRetry, "delete_workflow", title);
    await channelIdle(channelId);
    pass(
      `A retried deletion can use the held approval only for the original assignment, ${mode}`,
      result.success === (mode === "unchanged") &&
        ((await stored(target.summary.id)) === null) === (mode === "unchanged") &&
        !agents.pendingApproval(approval.requestId) &&
        approvals.length === beforeApproval + 1,
      result.text,
    );
  }

  for (const decision of ["decline", "accept"] as const) {
    const before = approvals.length;
    const result = callFromChannel(channelId, agent.id, "delete_workflow", { workflowId: channelWorkflowId });
    const approval = await waitFor("the channel deletion approval", () => approvals[before]);
    assert.ok(approval.reason?.includes("Updated by the transferred agent"));
    for (const role of ["member", "admin"] as const) {
      for (const response of ["accept", "decline"] as const) {
        const rejected = await teamApi.answer(teamApi[role], approval.requestId, response);
        pass(
          `The Team API refuses the ${role}'s ${response} response in a channel`,
          rejected.status === 403 && rejected.text.includes("Only the server owner can approve this action"),
          rejected.text,
        );
      }
    }
    pass("The workflow remains after refused member responses", (await stored(channelWorkflowId)) !== null);
    const accepted = await teamApi.answer(teamApi.owner, approval.requestId, decision);
    assert.equal(accepted.status, 204, accepted.text);
    const deleted = await result;
    pass(
      `The owner's ${decision} response controls channel workflow deletion`,
      decision === "accept"
        ? deleted.success && (await stored(channelWorkflowId)) === null
        : !deleted.success && deleted.text.includes("declined") && (await stored(channelWorkflowId)) !== null,
      deleted.text,
    );
  }

  for (const role of ["member", "admin"] as const) {
    for (const [place, call] of [
      ["direct chat", callFromChat],
      ["user-opened thread", callFromNewThread],
    ] as const) {
      const title = `Deletion by ${role} in ${place}`;
      const target = await createAgentWorkflow(title);
      const before = approvals.length;
      const pending = call(title, agent.id, "delete_workflow", { workflowId: target.summary.id }, teamApi[role]);
      const approval = await waitFor(title, () => approvals[before]);
      assert.ok(approval.reason?.includes(title));
      assert.ok(await stored(target.summary.id));
      const response = await teamApi.answer(teamApi[role], approval.requestId, "accept");
      assert.equal(response.status, 204, response.text);
      const deleted = await pending;
      pass(title, deleted.success && (await stored(target.summary.id)) === null, deleted.text);
    }
  }

  const deleteBefore = approvals.length;
  const memberDelete = callFromChat(
    "delete from a member who manages the agent",
    agent.id,
    "delete_workflow",
    { workflowId: memberFlowId },
    teamApi.member,
  );
  const memberApproval = await waitFor("the member's workflow deletion approval", () => approvals[deleteBefore]);
  assert.ok(memberApproval.reason?.includes("Changed by a member"));
  memberLevel = "chat";
  const ownerAnswer = await teamApi.answer(teamApi.owner, memberApproval.requestId, "accept");
  assert.equal(ownerAnswer.status, 204, ownerAnswer.text);
  const revoked = await memberDelete;
  pass(
    "Owner approval still requires the member to manage the workflow agents",
    !revoked.success && revoked.text.includes("does not manage") && (await stored(memberFlowId)) !== null,
    revoked.text,
  );

  const deletingLabel = "Channel deletion while its worker is active";
  const allowWrite = join(root, "deleting-channel-write");
  const beforeDeleting = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    batchText(
      deletingLabel,
      [
        ["list_workflows", {}],
        [
          "edit_workflow",
          { title: deletingLabel, ops: [{ op: "add", ref: "start", kind: "trigger", fields: { trigger: "manual" } }] },
        ],
        ["create_webhook_routine", { name: deletingLabel, instruction: "Report the event." }],
      ],
      { retryAfterFile: allowWrite, hold: true },
    ),
  );
  const readBeforeDeletion = await logged(deletingLabel, beforeDeleting, "list_workflows", deletingLabel);
  assert.ok(readBeforeDeletion.success);
  const { turnId } = readBeforeDeletion;
  assert.equal((await runCauseEffect(agents.channels.turnRequester(channelId, agent.id, turnId))).kind, "local");
  const interruptBarrier = { entered: Deferred.makeUnsafe<void>(), release: Deferred.makeUnsafe<void>() };
  const { hooks } = agents.channels;
  const interrupt = hooks.interrupt;
  hooks.interrupt = (agentId, activeTurnId, threadId) =>
    activeTurnId === turnId
      ? Deferred.succeed(interruptBarrier.entered, undefined).pipe(
          Effect.andThen(Deferred.await(interruptBarrier.release)),
          Effect.andThen(interrupt(agentId, activeTurnId, threadId)),
        )
      : interrupt(agentId, activeTurnId, threadId);
  const deleting = runCauseEffect(agents.channels.deleteChannel(channelId));
  try {
    await Effect.runPromise(Deferred.await(interruptBarrier.entered).pipe(Effect.timeout("20 seconds")));
    assert.ok(channelStore.exists(channelId));
    assert.ok(channelStore.assignments(channelId).some((item) => item.turnId === turnId && item.state === "running"));
    const channelThread = channelStore.context(channelId, agent.id).threadId;
    pass(
      "A deleting channel immediately refuses owner and credential authorization before interruption",
      (await runCauseEffect(agents.channels.turnRequester(channelId, agent.id, turnId))).kind === "inactive" &&
        agents.channels.promptAnswerGuard(agent.id, channelThread, turnId, "credential") === null,
    );
    await writeFile(allowWrite, "");
    const edit = await logged(deletingLabel, beforeDeleting, "edit_workflow", deletingLabel);
    const webhook = await logged(deletingLabel, beforeDeleting, "create_webhook_routine", deletingLabel);
    pass(
      "A deleting channel does not create workflows or webhook routines while interruption is blocked",
      !edit.success &&
        !webhook.success &&
        !(await runCauseEffect(workflows.list())).some((item) => item.title === deletingLabel) &&
        !(await runCauseEffect(events.listRoutines({ owner: routineOwner }))).some(
          (item) => item.name === deletingLabel,
        ),
    );
  } finally {
    hooks.interrupt = interrupt;
    await runCauseEffect(Deferred.succeed(interruptBarrier.release, undefined));
    await deleting;
  }
  pass("Channel deletion completes after interruption", !channelStore.exists(channelId));

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  if (stopBarrier) await runCauseEffect(Deferred.succeed(stopBarrier.release, undefined));
  if (teamApi) await teamApi.stop();
  if (workflows) await Effect.runPromise(workflows.close()).catch(() => {});
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
