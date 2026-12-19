import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import {
  AGENT_PROVIDERS,
  type AgentTask,
  isAgentTask,
  WORKFLOW_BUILDER_AGENT_ID,
  type WorkflowGraph,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { AGENT_TASKS_CAPABILITY, AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { teamCapabilitiesForProtocol, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import { decodeProviderUseResponse, PROVIDER_USE_ROUTES } from "@openbot/contracts/team-protocol/provider-use-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import {
  WORKFLOW_BUILDER_CAPABILITY,
  WORKFLOW_BUILDER_CODECS,
  WORKFLOW_BUILDER_ROUTES,
} from "@openbot/contracts/team-protocol/workflow-builder-v1";
import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { WorkflowsHandle } from "../src/backend/workflows/workflows";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-builder-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const MODEL = "gpt-6-luna";

const root = await mkdtemp(join(tmpdir(), "openbot-builder-e2e-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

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
    case "model/list": return write({ id: message.id, result: { data: [{ model: ${JSON.stringify(MODEL)}, displayName: "GPT-6 Luna" }] } });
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
      const text = (params.input || []).map((item) => item.text || item.path || "").join("\\n");
      appendFileSync(LOG, JSON.stringify({ threadId: params.threadId, model: params.model ?? null, text }) + "\\n");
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

plugin({
  name: "workflow-builder-electron-boundary",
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

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");
const { WorkflowGitHubStore } = await import("../src/backend/workflows/workflow-github-store");
const { WorkflowRunStore } = await import("../src/backend/workflows/workflow-run-store");
const { WorkflowStore } = await import("../src/backend/workflows/workflow-store");
const { workflowScheduleDueAt } = await import("../src/backend/workflows/workflow-triggers");
const { createWorkflows } = await import("../src/backend/workflows/workflows");
const { TeamApiServer } = await import("../src/main/team-api-server");
const { AGENT_ACCESS_FILE, AgentAccessStore } = await import("../src/main/agent-access-store");
const { TeamStore } = await import("../src/main/team-store");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[]; error?: string } = {
  passed: false,
  unverified: [
    "WebRTC: the clients use HTTP and the event socket, not a WebRTC data channel.",
    "The desktop, web and mobile screens: this check drives the host routes only.",
    "A real model provider: a fake Codex app server answers the turns.",
  ],
  steps: [],
};

async function step<T>(
  name: string,
  run: () => Promise<T>,
  summarize: (value: T) => unknown = (value) => value,
): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: summarize(value) });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false): Promise<T> {
  const deadline = Date.now() + STEP_DEADLINE_MS;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface TurnLog {
  threadId: string;
  model: string | null;
  text: string;
}

function turnLogs(): TurnLog[] {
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

const unused = () => Effect.die(new Error("Not used by this check."));
const notUsed = (): never => {
  throw new Error("Not used by this check.");
};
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

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
const access = new AgentAccessStore(join(userData, AGENT_ACCESS_FILE));
let workflows: WorkflowsHandle | null = null;
const agents = new AgentService({
  store: agentStore,
  mailbox,
  browser: agentBrowser,
  sidebarLayout: sidebar,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  workflowTools: () => {
    assert.ok(workflows, "The workflow service is not ready.");
    return workflows;
  },
});
let server: InstanceType<typeof TeamApiServer> | null = null;
let port = 0;
const sockets: WebSocket[] = [];

function headers(token: string | undefined, capabilities: readonly string[]): Record<string, string> {
  return {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, capabilities),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const CURRENT = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10);

async function call(
  method: "GET" | "POST",
  path: string,
  input: { token?: string; body?: unknown; capabilities?: readonly string[] } = {},
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      ...headers(input.token, input.capabilities ?? CURRENT),
      ...(input.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function builder(path: string, token: string, body: unknown): Promise<{ status: number; body: unknown }> {
  const codec = WORKFLOW_BUILDER_CODECS.get(path);
  assert.ok(codec, `No workflow-builder-v1 codec for ${path}.`);
  codec.request(body);
  const response = await call("POST", path, { token, body });
  if (response.status !== 200) return response;
  return { status: response.status, body: codec.response(response.status, response.body) };
}

function ok(response: { status: number; body: unknown }, label: string): DynamicRecord {
  assert.equal(response.status, 200, `${label} returned ${response.status}: ${JSON.stringify(response.body)}`);
  assert.ok(isDynamicRecord(response.body), `${label} returned no object.`);
  return response.body;
}

function sessionTask(session: DynamicRecord): AgentTask | null {
  if (session.task === null) return null;
  assert.ok(isAgentTask(session.task), `The session task is not an agent task: ${JSON.stringify(session.task)}`);
  return session.task;
}

function asTask(body: unknown): AgentTask {
  assert.ok(isAgentTask(body), `The response is not an agent task: ${JSON.stringify(body)}`);
  return body;
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  assert.ok(isDynamicRecord(response.body) && typeof response.body.sessionToken === "string", "No session token.");
  return response.body.sessionToken;
}

interface EventSocket {
  events: DynamicRecord[];
  next(type: string, match?: (event: DynamicRecord) => boolean): Promise<DynamicRecord>;
}

async function openEvents(token: string): Promise<EventSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  sockets.push(socket);
  const events: DynamicRecord[] = [];
  const waiting = new Set<(event: DynamicRecord) => void>();
  socket.addEventListener("message", (message) => {
    const value = JSON.parse(String(message.data));
    if (!isDynamicRecord(value) || typeof value.type !== "string") return;
    events.push(value);
    for (const listener of waiting) listener(value);
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
  });
  const next = (type: string, match: (event: DynamicRecord) => boolean = () => true) =>
    new Promise<DynamicRecord>((resolveEvent) => {
      const listener = (event: DynamicRecord) => {
        if (event.type !== type || !match(event)) return;
        waiting.delete(listener);
        resolveEvent(event);
      };
      waiting.add(listener);
    });
  const snapshot = next("runtime-snapshot");
  socket.send(
    JSON.stringify({
      type: "agent-event-scope",
      includeConversations: false,
      capabilities: ["agent-runtime-snapshots", AGENT_TASKS_CAPABILITY, WORKFLOWS_CAPABILITY],
    }),
  );
  await snapshot;
  return { events, next };
}

const graph: WorkflowGraph = {
  nodes: [{ id: "step-a", kind: "prompt", at: { x: 0, y: 0 }, fields: { text: "Start." } }],
  edges: [],
  strokes: [],
};

async function hostWorkflow(title: string): Promise<string> {
  assert.ok(workflows);
  const created = await runCauseEffect(workflows.create({ title }));
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId: created.summary.id, baseRevision: created.revision, graph }),
  );
  assert.ok(saved.ok, `Saving ${title} conflicted.`);
  return created.summary.id;
}

function mentionsBuilder(event: DynamicRecord): boolean {
  return JSON.stringify(event).includes(JSON.stringify(WORKFLOW_BUILDER_AGENT_ID));
}

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  assert.equal(await runCauseEffect(access.load()), true, "The roles file did not load.");
  await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  workflows = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => null,
      turnAnswer: () => null,
      sendHandoff: () => Effect.fail({ cause: new Error("No agent step runs in this check.") }),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.fail({ message: "No model step runs in this check." }),
      generateMedia: () => Effect.fail({ message: "No media step runs in this check." }),
      filePath: () => Effect.succeed(null),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.die(new Error("No post runs in this check.")),
      changed: (workflowId, agentId) => agents.notifyWorkflowsChanged(workflowId, agentId),
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  const handle = workflows;
  server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    hiddenAgents: agents,
    agentAccess: access,
    agentTasks: agents,
    workflowBuilder: agents,
    admin: {
      providers: {
        service: {
          startProviderCodeLogin: unused,
          submitProviderCodeLogin: notUsed,
          cancelProviderCodeLogin: unused,
          changeProviderCredential: unused,
          clearProviderCredential: unused,
          signInCodexWithApiKey: unused,
          getStatus: () => agents.getStatus(),
          setProviderOn: (provider, on) => agents.setProviderOn(provider, on),
        },
        credentials: { status: () => "missing", set: () => Effect.void, clear: unused },
        runtimes: {
          getStatus: notUsed,
          download: unused,
          cancel: unused,
          checkForUpdates: unused,
          startKeyProviderCli: () => Effect.succeed(false),
        },
        customProviders: { list: notUsed, save: unused, peerUpdate: unused, peerHarnessUpdate: unused, remove: unused },
        pasteSignIn: false,
      },
    },
    workflows: {
      ...handle,
      rotateWorkflowSecret: () => Effect.die(new Error("No webhook secret rotates in this check.")),
    },
  });
  port = await Effect.runPromise(server.start());
  const ownerToken = await login(OWNER);

  const ids = await step("setup: an owner, a member, one agent and two workflows", async () => {
    const invite = await runCauseEffect(team.createInvite("member"));
    const joined = await call("POST", TEAM_API_ROUTES.join.server, {
      body: { inviteToken: invite.token, ...MEMBER },
    });
    assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
    const helper = await runCauseEffect(
      agents.createAgentProfile({ name: "Helper", description: "Helper", avatarSeed: "helper", avatarHue: null }),
    );
    return { helper: helper.id, leads: await hostWorkflow("Lead form"), invoices: await hostWorkflow("Invoices") };
  });
  const memberToken = await login(MEMBER);
  const ownerEvents = await openEvents(ownerToken);
  const memberEvents = await openEvents(memberToken);

  await step("capability: a client without workflow-builder-v1 gets the update message", async () => {
    const response = await call("POST", WORKFLOW_BUILDER_ROUTES.open, {
      token: ownerToken,
      body: { workflowId: ids.leads },
      capabilities: CURRENT.filter((capability) => capability !== WORKFLOW_BUILDER_CAPABILITY),
    });
    assert.equal(response.status, 400);
    assert.ok(JSON.stringify(response.body).includes(sourceText("error.workflow.serverTooOld")));
    return response;
  });

  await step("access: a member gets 403 on open, send and runtime", async () => {
    const bodies = {
      [WORKFLOW_BUILDER_ROUTES.open]: { workflowId: ids.leads },
      [WORKFLOW_BUILDER_ROUTES.send]: { workflowId: ids.leads, text: "Add a step." },
      [WORKFLOW_BUILDER_ROUTES.runtime]: {
        workflowId: ids.leads,
        provider: "codex",
        model: MODEL,
        reasoningEffort: "low",
      },
    };
    const statuses: Record<string, number> = {};
    for (const [path, body] of Object.entries(bodies)) {
      const response = await call("POST", path, { token: memberToken, body });
      assert.equal(response.status, 403, `${path} returned ${response.status}.`);
      assert.ok(JSON.stringify(response.body).includes(sourceText("error.team.adminRequired")));
      statuses[path] = response.status;
    }
    return statuses;
  });

  const opened = await step("open: the owner opens the builder; it has no thread yet", async () => {
    const session = ok(await builder(WORKFLOW_BUILDER_ROUTES.open, ownerToken, { workflowId: ids.leads }), "Open");
    assert.equal(session.agentId, WORKFLOW_BUILDER_AGENT_ID);
    assert.equal(sessionTask(session), null);
    assert.ok(agents.listAgents().some((agent) => agent.id === WORKFLOW_BUILDER_AGENT_ID));
    return session;
  });

  await step("hidden: the agent list of the owner and the member has no builder", async () => {
    const owner = await call("GET", TEAM_API_ROUTES.agents.all, { token: ownerToken });
    const member = await call("GET", TEAM_API_ROUTES.agents.all, { token: memberToken });
    assert.equal(owner.status, 200);
    assert.equal(member.status, 200);
    const idsOf = (body: unknown) =>
      Array.isArray(body) ? body.flatMap((agent) => (isDynamicRecord(agent) ? [agent.id] : [])) : [];
    assert.ok(idsOf(owner.body).includes(ids.helper), JSON.stringify(idsOf(owner.body)));
    assert.ok(!idsOf(owner.body).includes(WORKFLOW_BUILDER_AGENT_ID));
    assert.ok(!idsOf(member.body).includes(WORKFLOW_BUILDER_AGENT_ID));
    return { owner: idsOf(owner.body), member: idsOf(member.body) };
  });

  await step("runtime: the owner sets the provider, the model and the reasoning effort", async () => {
    const session = ok(
      await builder(WORKFLOW_BUILDER_ROUTES.runtime, ownerToken, {
        workflowId: ids.leads,
        provider: "codex",
        model: MODEL,
        reasoningEffort: "low",
      }),
      "Runtime",
    );
    assert.equal(session.provider, "codex");
    assert.equal(session.model, MODEL);
    assert.equal(session.reasoningEffort, "low");
    return { before: opened, after: session };
  });

  const first = await step(
    "send: the first message makes one thread for the workflow and the turn gets the workflow context",
    async () => {
      const event = ownerEvents.next("agent-tasks-changed", mentionsBuilder);
      const task = asTask(
        ok(
          await builder(WORKFLOW_BUILDER_ROUTES.send, ownerToken, {
            workflowId: ids.leads,
            text: "Add an email step.",
            stepIds: ["step-a"],
            clientMessageId: "builder-message-1",
          }),
          "Send",
        ),
      );
      assert.equal(task.agentId, WORKFLOW_BUILDER_AGENT_ID);
      const turn = await waitFor("the builder turn", () =>
        turnLogs().find((log) => log.text.includes(`<workflow id="${ids.leads}" steps="step-a" />`)),
      );
      assert.ok(turn.text.includes("Add an email step."), turn.text);
      await event;
      return { taskId: task.id, title: task.title, turn };
    },
  );

  await step("send: a second message uses the same thread; open returns it", async () => {
    const task = asTask(
      ok(
        await builder(WORKFLOW_BUILDER_ROUTES.send, ownerToken, { workflowId: ids.leads, text: "Rename it." }),
        "Send",
      ),
    );
    assert.equal(task.id, first.taskId);
    const session = ok(await builder(WORKFLOW_BUILDER_ROUTES.open, ownerToken, { workflowId: ids.leads }), "Open");
    assert.equal(sessionTask(session)?.id, first.taskId);
    await waitFor("the second builder turn", () => turnLogs().find((log) => log.text.includes("Rename it.")));
    return { taskId: task.id };
  });

  await step("send: another workflow gets its own thread", async () => {
    const task = asTask(
      ok(
        await builder(WORKFLOW_BUILDER_ROUTES.send, ownerToken, { workflowId: ids.invoices, text: "Add a total." }),
        "Send",
      ),
    );
    assert.notEqual(task.id, first.taskId);
    return { taskId: task.id };
  });

  await step("send: a file draft goes with the message, as a message with files does", async () => {
    const upload = await fetch(
      `http://127.0.0.1:${port}${TEAM_API_ROUTES.attachments}?name=brief.txt&mime=text%2Fplain`,
      {
        method: "POST",
        headers: { ...headers(ownerToken, CURRENT), "Content-Type": "application/octet-stream" },
        body: "Lead form brief",
      },
    );
    assert.equal(upload.status, 201, `The upload returned ${upload.status}.`);
    const draft = await upload.json();
    assert.ok(isDynamicRecord(draft) && typeof draft.id === "string", "The upload returned no draft id.");
    const task = asTask(
      ok(
        await builder(WORKFLOW_BUILDER_ROUTES.send, ownerToken, {
          workflowId: ids.leads,
          text: "Use this brief.",
          attachmentDraftIds: [draft.id],
        }),
        "Send",
      ),
    );
    assert.equal(task.id, first.taskId);
    const conversation = await waitFor("the message with the file", () => {
      const text = JSON.stringify(agents.readTask(WORKFLOW_BUILDER_AGENT_ID, first.taskId));
      return text.includes("Use this brief.") && text.includes("brief.txt") ? text.length : null;
    });
    return { draftId: draft.id, conversationBytes: conversation };
  });

  await step("send: a workflow that does not exist gets 404", async () => {
    const response = await call("POST", WORKFLOW_BUILDER_ROUTES.send, {
      token: ownerToken,
      body: { workflowId: "workflow-missing", text: "Hello." },
    });
    assert.equal(response.status, 404, JSON.stringify(response.body));
    assert.ok(JSON.stringify(response.body).includes(sourceText("error.workflow.missing")));
    return response;
  });

  await step("tasks: the owner reads the builder threads; the member gets 404", async () => {
    const owner = await call("POST", AGENT_TASKS_ROUTES.list, {
      token: ownerToken,
      body: { agentId: WORKFLOW_BUILDER_AGENT_ID },
    });
    assert.equal(owner.status, 200, JSON.stringify(owner.body));
    assert.ok(JSON.stringify(owner.body).includes(first.taskId));
    const member = await call("POST", AGENT_TASKS_ROUTES.list, {
      token: memberToken,
      body: { agentId: WORKFLOW_BUILDER_AGENT_ID },
    });
    assert.equal(member.status, 404, JSON.stringify(member.body));
    return { owner: owner.status, member: member.status };
  });

  await step("events: the member socket gets no builder event", async () => {
    assert.ok(workflows);
    const marker = memberEvents.next("workflows-changed");
    await runCauseEffect(workflows.rename({ workflowId: ids.invoices, title: "Invoices 2" }));
    await marker;
    const leaked = memberEvents.events.filter(mentionsBuilder).map((event) => event.type);
    assert.deepEqual(leaked, [], JSON.stringify(memberEvents.events.filter(mentionsBuilder)).slice(0, 3000));
    const ownerTypes = [...new Set(ownerEvents.events.filter(mentionsBuilder).map((event) => event.type))];
    assert.ok(ownerTypes.includes("agent-tasks-changed"), JSON.stringify(ownerTypes));
    return { owner: ownerTypes, member: leaked };
  });

  await step("events: a builder save names the builder to the owner and no agent to the member", async () => {
    assert.ok(workflows);
    const detail = await runCauseEffect(workflows.get(ids.invoices));
    const forInvoices = (event: DynamicRecord) => event.workflowId === ids.invoices;
    const ownerEvent = ownerEvents.next("workflows-changed", forInvoices);
    const memberEvent = memberEvents.next("workflows-changed", forInvoices);
    const edited: WorkflowGraph = {
      ...detail.graph,
      nodes: detail.graph.nodes.map((node) => ({ ...node, fields: { ...node.fields, text: "Builder edit." } })),
    };
    const saved = await runCauseEffect(
      workflows.saveGraph(
        { workflowId: ids.invoices, baseRevision: detail.revision, graph: edited },
        WORKFLOW_BUILDER_AGENT_ID,
      ),
    );
    assert.ok(saved.ok, "The builder save conflicted.");
    const [owner, member] = await Promise.all([ownerEvent, memberEvent]);
    assert.equal(owner.agentId, WORKFLOW_BUILDER_AGENT_ID, JSON.stringify(owner));
    assert.equal(member.agentId, undefined, JSON.stringify(member));
    assert.ok(!mentionsBuilder(member), JSON.stringify(member));
    return { owner: owner.agentId, member: member.agentId ?? null };
  });

  await step("peers: other agents and the agent limit do not count the builder", async () => {
    const shown = server?.hiddenAgentIds(TEAM_PROTOCOL_V10, new Set(CURRENT), "member-user") ?? new Set();
    const count = agentStore.agentCount();
    assert.equal(count, 1, `The agent count is ${count}.`);
    return { memberHidden: [...shown], agentCount: count };
  });

  await step("provider off: a listed agent on ChatGPT blocks the turn-off; the hidden builder does not", async () => {
    const setCodex = async (on: boolean) => {
      const response = await call("POST", PROVIDER_USE_ROUTES.set, {
        token: ownerToken,
        body: { provider: "codex", on },
      });
      assert.equal(response.status, 200, JSON.stringify(response.body));
      return response;
    };
    await waitFor("no running builder turn", () => agents.getRuntimeSnapshot().activeTurns.length === 0);
    const blocked = await call("POST", PROVIDER_USE_ROUTES.set, {
      token: ownerToken,
      body: { provider: "codex", on: false },
    });
    assert.equal(blocked.status, 409, JSON.stringify(blocked.body));
    assert.ok(
      JSON.stringify(blocked.body).includes(
        sourceText("error.provider.inUse", { provider: agentProviderName("codex") }),
      ),
      JSON.stringify(blocked.body),
    );
    await runCauseEffect(agents.deleteAgent(ids.helper));
    const off = await setCodex(false);
    assert.ok(decodeProviderUseResponse(off.body).includes("codex"), JSON.stringify(off.body));
    const session = ok(await builder(WORKFLOW_BUILDER_ROUTES.open, ownerToken, { workflowId: ids.leads }), "Open");
    assert.equal(session.provider, "codex", "No provider can run, so the builder keeps its stored model.");
    assert.equal(sessionTask(session)?.id, first.taskId);
    const on = await setCodex(true);
    assert.ok(!decodeProviderUseResponse(on.body).includes("codex"), JSON.stringify(on.body));
    return { blocked: blocked.status, off: off.status, builderProvider: session.provider, on: on.status };
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  for (const socket of sockets.splice(0)) socket.close();
  if (server) await Effect.runPromise(server.stop()).catch(() => undefined);
  if (workflows) await Effect.runPromise(workflows.close()).catch(() => undefined);
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
