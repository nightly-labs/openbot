import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentAccessLevel } from "@openbot/contracts/ipc";
import { Deferred, Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { WorkflowsHandle } from "../src/backend/workflows/workflows";
import { startWorkflowGateTeamApi } from "./agent-workflow-gate-team-api-support";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-workflow-gate-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-workflow-gate-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { WorkflowGitHubStore } = await import("../src/backend/workflows/workflow-github-store");
const { WorkflowRunStore } = await import("../src/backend/workflows/workflow-run-store");
const { WorkflowStore } = await import("../src/backend/workflows/workflow-store");
const { workflowScheduleDueAt } = await import("../src/backend/workflows/workflow-triggers");
const { createWorkflows } = await import("../src/backend/workflows/workflows");
const { agentWebhookRoutineWriter, HostEventsService } = await import("../src/main/host-events-service");

const CALL_MARK = "WORKFLOW-CALL";
const PERSON = { id: "local", name: "Alex" };
const MEMBER = { id: "member-remote", name: "Sam" };
const REFUSAL = "Only a person's message";
let memberLevel: AgentAccessLevel = "chat";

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
const waiting = new Map();
const delegated = new Set();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const submit = (turn) => {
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
      arguments: { name: "openbot." + __tool, arguments: args },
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
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([A-Za-z0-9+/=]+)ARGS>>/g)] : [];
      const match = calls.at(-1);
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const program = JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
      if (program.__calls || program.__tool === "channel_assign" || program.__tool === "channel_reply") {
        const key = params.threadId + ":" + match[1];
        if (delegated.has(key)) return finish(params.threadId, turnId);
        delegated.add(key);
      }
      return submit({
        threadId: params.threadId,
        turnId,
        callTurnId: program.__turnId ?? turnId,
        calls: program.__calls ?? [program],
        label: program.__label,
        hold: program.__hold,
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
  return text
    .split("\n")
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
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let workflows: WorkflowsHandle | null = null;
let teamApi: Awaited<ReturnType<typeof startWorkflowGateTeamApi>> | undefined;
let stopBarrier: { entered: Deferred.Deferred<void>; release: Deferred.Deferred<void> } | undefined;
let startingWorkflow: Deferred.Deferred<string> | undefined;
let removingWorkflowId: string | undefined;
const isRemoteMember = (personId: string) => personId === MEMBER.id || personId === teamApi?.member.id;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  channelRemotePerson: isRemoteMember,
  channelPersonAgentLevel: (personId) => (isRemoteMember(personId) ? memberLevel : "manage"),
  personCanAdminister: (personId) => !isRemoteMember(personId),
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
    return {
      ...service,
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
const events = new HostEventsService({
  routines: agents.routineRecords,
  cipher: {
    encrypt: (value) => Buffer.from(value).reverse(),
    decrypt: (value) => Buffer.from(value).reverse().toString(),
  },
  relay: {
    connected: () => true,
    setEnabled: () => {},
    setAccountActive: () => {},
    refresh: () => {},
    ensureHost: () => Effect.void,
    registerRoute: (routeId) => Effect.succeed(`https://signal.example.test/v1/webhooks/${routeId}`),
    revokeRoute: () => Effect.void,
  },
  accountPrincipal: () => "workflow-gate-owner",
});

const approvals: { requestId: string | number; reason: string | null; turnId: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "approval") approvals.push(event.approval);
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
  __hold?: boolean;
  __turnId?: string;
}

const commandText = (command: ProviderToolCall | ProviderToolBatch) =>
  `${CALL_MARK} <<ARGS${Buffer.from(JSON.stringify(command)).toString("base64")}ARGS>>`;
const callText = (tool: string, args: WorkflowToolArgs) => commandText({ __tool: tool, ...args });

type ToolCall = readonly [tool: string, args: WorkflowToolArgs];

function batchText(label: string, calls: readonly ToolCall[], options: { hold?: boolean; turnId?: string } = {}) {
  return commandText({
    __label: label,
    __calls: calls.map(([tool, args]) => ({ __tool: tool, ...args })),
    __hold: options.hold,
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

async function callFromNewThread(name: string, agentId: string, tool: string, args: WorkflowToolArgs) {
  const before = toolLogs().length;
  await runCauseEffect(agents.startTask({ agentId, text: callText(tool, args) }, PERSON));
  const result = await logged(name, before);
  await threadsIdle(agentId);
  return result;
}

async function sendChannel(
  channelId: string,
  agentId: string,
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
      const response = await teamApi.send(session, input);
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
      stopDelivery: () => {
        const barrier = stopBarrier;
        return barrier
          ? Deferred.succeed(barrier.entered, undefined).pipe(Effect.andThen(Deferred.await(barrier.release)))
          : Effect.void;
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
  const heldReplyLabel = "Read in a reply before a follow-up";
  const beforeHeldReply = toolLogs().length;
  await sendChannel(
    channelId,
    agent.id,
    callText("channel_reply", {
      messageId: workerAnswer.id,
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

  const webhook = await callFromChannel(channelId, agent.id, "create_webhook_routine", {
    name: "Channel authorization webhook",
    instruction: "Report the event.",
  });
  assert.ok(webhook.success, webhook.text);
  const routineId = z.object({ routineId: z.string() }).parse(JSON.parse(webhook.text)).routineId;
  const routineOwner = { kind: "agent", id: agent.id } as const;
  const routinesBefore = await runCauseEffect(events.listRoutines({ owner: routineOwner }));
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
    return { workflowId: detail.summary.id, runId: run.run.id, stepId: step.id };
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
        workflowRuns.step(target.stepId)?.status === (holder ? "running" : "stopped"),
      refused.text,
    );
  }

  for (const decision of ["decline", "accept"] as const) {
    const before = approvals.length;
    const result = callFromChannel(channelId, agent.id, "delete_workflow", { workflowId: channelWorkflowId });
    const approval = await waitFor("the channel deletion approval", () => approvals[before]);
    assert.ok(approval.reason?.includes("Updated by the transferred agent"));
    for (const memberDecision of ["accept", "decline"] as const) {
      const rejected = await teamApi.answer(teamApi.member, approval.requestId, memberDecision);
      pass(
        `The Team API refuses the member's ${memberDecision} response`,
        rejected.status === 403 && rejected.text.includes("Only the server owner can approve this action"),
        rejected.text,
      );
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

  const deleteBefore = approvals.length;
  const memberDelete = callFromChat(
    "delete from a member who manages the agent",
    agent.id,
    "delete_workflow",
    { workflowId: memberFlowId },
    teamApi.member,
  );
  const memberApproval = await waitFor("the member's workflow deletion approval", () => approvals[deleteBefore]);
  const memberAnswer = await teamApi.answer(teamApi.member, memberApproval.requestId, "accept");
  pass(
    "A member with manage access can request deletion in chat, but only the owner can approve it",
    memberApproval.reason?.includes("Changed by a member") === true && memberAnswer.status === 403,
    memberAnswer.text,
  );
  memberLevel = "chat";
  const ownerAnswer = await teamApi.answer(teamApi.owner, memberApproval.requestId, "accept");
  assert.equal(ownerAnswer.status, 204, ownerAnswer.text);
  const revoked = await memberDelete;
  pass(
    "Owner approval still requires the member to manage the workflow agents",
    !revoked.success && revoked.text.includes("does not manage") && (await stored(memberFlowId)) !== null,
    revoked.text,
  );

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
