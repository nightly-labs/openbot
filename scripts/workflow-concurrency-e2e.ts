import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentAccessChange, WorkflowGraph, WorkflowNode } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol";
import { AGENT_ACCESS_CODECS, AGENT_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/agent-access-v1";
import { teamCapabilitiesForProtocol, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import {
  WORKFLOWS_CONCURRENCY_CAPABILITY,
  WORKFLOWS_CONCURRENCY_CODECS,
  WORKFLOWS_CONCURRENCY_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-concurrency-v1";
import { WORKFLOWS_PAUSE_CODECS, WORKFLOWS_PAUSE_ROUTES } from "@openbot/contracts/team-protocol/workflows-pause-v1";
import { WORKFLOWS_CODECS, WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";
import { sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-concurrency-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const PROTOCOL = TEAM_PROTOCOL_V10;

plugin({
  name: "workflow-concurrency-electron-boundary",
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
const { AGENT_ACCESS_FILE, AgentAccessStore } = await import("../src/main/agent-access-store");
const { TeamStore } = await import("../src/main/team-store");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "GitHub deliveries that wait beside the trigger queue: the GitHub App is outside this check.",
    "A real agent turn: the agent step answers through a stand-in.",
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

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, label: string): JsonObject {
  assert.ok(isRecord(value), `${label} is not an object.`);
  return value;
}

function list(value: unknown, label: string): unknown[] {
  assert.ok(Array.isArray(value), `${label} is not a list.`);
  return value;
}

function text(value: unknown, label: string): string {
  assert.equal(typeof value, "string", `${label} is not text.`);
  return String(value);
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

const root = await mkdtemp(join(tmpdir(), "openbot-workflow-concurrency-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
writeFileSync(
  fakeCodex,
  `#!/usr/bin/env node
if (process.argv.includes("--version")) { process.stdout.write("codex-cli 99.0.0\\n"); process.exit(0); }
process.stdin.on("end", () => process.exit(0));
setInterval(() => {}, 1000);
`,
  { mode: 0o755 },
);
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.CODEX_HOME = join(home, ".codex");

interface Host {
  database: OpenBotDatabase;
  agents: AgentService;
  workflows: WorkflowsHandle;
  server: InstanceType<typeof TeamApiServer>;
  team: InstanceType<typeof TeamStore>;
  port: number;
}

let host: Host | null = null;

async function startHost(): Promise<Host> {
  mkdirSync(userData, { recursive: true });
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  const access = new AgentAccessStore(join(userData, AGENT_ACCESS_FILE));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  assert.equal(await runCauseEffect(access.load()), true, "The roles file did not load.");
  if (!team.getIdentity()) await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  const workflows = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: (deliveryId) => ({ status: "completed", turnId: `turn-${deliveryId}`, error: null }),
      turnAnswer: () => "Done.",
      sendHandoff: ({ idempotencyKey }) => Effect.succeed(`delivery-${idempotencyKey}`),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.fail({ message: "No model step runs in this check." }),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.succeed({ posted: true as const }),
      changed: (workflowId) => agents.notifyWorkflowsChanged(workflowId),
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    hiddenAgents: agents,
    agentAccess: access,
    workflows: { ...workflows, rotateWorkflowSecret: unused },
  });
  const port = await Effect.runPromise(server.start());
  return { database, agents, workflows, server, team, port };
}

async function stopHost(): Promise<void> {
  if (!host) return;
  const stopping = host;
  host = null;
  await Effect.runPromise(stopping.server.stop()).catch(() => undefined);
  await Effect.runPromise(stopping.workflows.close()).catch(() => undefined);
  await runCauseEffect(stopping.agents.stop()).catch(() => undefined);
  stopping.database.close();
}

function current(): Host {
  assert.ok(host, "The host is not running.");
  return host;
}

async function call(
  path: string,
  input: { token?: string; body?: unknown; capabilities?: readonly string[] } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(PROTOCOL),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(PROTOCOL, input.capabilities ?? teamCapabilitiesForProtocol(PROTOCOL)),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${current().port}${path}`, {
    method: "POST",
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

const CODECS = new Map([...WORKFLOWS_CODECS, ...WORKFLOWS_CONCURRENCY_CODECS, ...WORKFLOWS_PAUSE_CODECS]);

async function wire(path: string, token: string, body: unknown): Promise<{ status: number; body: unknown }> {
  const codec = CODECS.get(path);
  assert.ok(codec, `No codec for ${path}.`);
  codec.request(body);
  const response = await call(path, { token, body });
  return { status: response.status, body: codec.response(response.status, response.body) };
}

async function ok(path: string, token: string, body: unknown): Promise<JsonObject> {
  const response = await wire(path, token, body);
  assert.equal(response.status, 200, `${path} returned ${response.status}: ${JSON.stringify(response.body)}`);
  return record(response.body, path);
}

type RefusalKey =
  | "error.workflow.missing"
  | "error.workflow.queuedMissing"
  | "error.team.agentViewOnly"
  | "error.team.agentManageDenied";

async function refused(path: string, token: string, body: unknown, status: number, key: RefusalKey) {
  const response = await wire(path, token, body);
  assert.equal(response.status, status, `${path} returned ${response.status}: ${JSON.stringify(response.body)}`);
  assert.ok(JSON.stringify(response.body).includes(sourceText(key)), JSON.stringify(response.body));
  return response.status;
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call(TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  return text(record(response.body, "login").sessionToken, "session token");
}

async function setLevels(ownerToken: string, everyone: AgentAccessChange["everyone"]) {
  const codec = AGENT_ACCESS_CODECS.get(AGENT_ACCESS_ROUTES.set);
  assert.ok(codec);
  const body: AgentAccessChange = { revision: 0, everyone, roles: [] };
  codec.request(body);
  const response = await call(AGENT_ACCESS_ROUTES.set, { token: ownerToken, body });
  assert.equal(response.status, 200, `Saving the roles returned ${response.status}.`);
}

const node = (id: string, kind: WorkflowNode["kind"], fields: WorkflowNode["fields"], x: number): WorkflowNode => ({
  id,
  kind,
  at: { x, y: 0 },
  fields,
});

const approvalGraph = (agentId?: string): WorkflowGraph => ({
  nodes: [
    node("trigger", "trigger", { trigger: "webhook" }, 0),
    node("approve", "approval", { question: "Approve order?" }, 300),
    ...(agentId ? [node("agent", "agent", { agentId, text: "Ship it." }, 600)] : []),
  ],
  edges: [
    { id: "e1", from: "trigger", to: "approve", type: "text" },
    ...(agentId ? [{ id: "e2", from: "approve", to: "agent", type: "text" as const }] : []),
  ],
  strokes: [],
});

async function workflow(title: string, graph: WorkflowGraph): Promise<string> {
  return (await runCauseEffect(current().workflows.create({ title, graph }))).summary.id;
}

async function deliver(workflowId: string, deliveryId: string, subject: string) {
  const now = new Date().toISOString();
  return runCauseEffect(
    current().workflows.receiveWebhook({
      workflowId,
      nodeId: "trigger",
      event: { deliveryId, eventType: subject, data: { subject }, occurredAt: now, receivedAt: now },
    }),
  );
}

interface RunsView {
  open: string[];
  items: string[];
  queued: string[];
  queuedTotal: number | undefined;
  approvalStep: string | undefined;
}

async function runsView(token: string, workflowId: string): Promise<RunsView> {
  const page = await ok(WORKFLOWS_ROUTES.runs, token, { workflowId, limit: 50 });
  const runs = list(page.runs, "runs").map((entry) => record(entry, "run detail"));
  const openRuns = runs.filter((entry) => record(entry.run, "run").endedAt === null);
  const approvalStep = openRuns
    .flatMap((entry) => list(entry.steps, "steps").map((candidate) => record(candidate, "step")))
    .find((candidate) => candidate.status === "approval");
  return {
    open: openRuns.map((entry) => String(record(entry.run, "run").item ?? "")),
    items: runs.map((entry) => String(record(entry.run, "run").item ?? "")),
    queued:
      page.queued === undefined ? [] : list(page.queued, "queued").map((entry) => String(record(entry, "q").item)),
    queuedTotal: typeof page.queuedTotal === "number" ? page.queuedTotal : undefined,
    approvalStep: approvalStep ? String(approvalStep.id) : undefined,
  };
}

async function approveOldest(token: string, workflowId: string): Promise<void> {
  const page = await ok(WORKFLOWS_ROUTES.runs, token, { workflowId, limit: 50 });
  const oldest = list(page.runs, "runs")
    .map((entry) => record(entry, "run detail"))
    .filter((entry) => record(entry.run, "run").endedAt === null)
    .at(-1);
  assert.ok(oldest, "No open run to approve.");
  const stepId = list(oldest.steps, "steps")
    .map((candidate) => record(candidate, "step"))
    .find((candidate) => candidate.status === "approval")?.id;
  assert.ok(typeof stepId === "string", "The oldest open run does not wait on an approval.");
  await ok(WORKFLOWS_ROUTES.decide, token, { stepId, approved: true });
}

try {
  host = await startHost();
  const owner = await login(OWNER);

  const setup = await step("setup: an owner, a member, and agents with the levels view, chat and none", async () => {
    const { agents, team } = current();
    const create = async (name: string) =>
      (
        await runCauseEffect(
          agents.createAgentProfile({ name, description: name, avatarSeed: name.toLowerCase(), avatarHue: null }),
        )
      ).id;
    const viewer = await create("Viewer");
    const chatter = await create("Chatter");
    const closed = await create("Closed");
    const invite = await runCauseEffect(team.createInvite("member"));
    const joined = await call(TEAM_API_ROUTES.join.server, { body: { inviteToken: invite.token, ...MEMBER } });
    assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
    const member = await login(MEMBER);
    await setLevels(owner, { [viewer]: "view", [chatter]: "chat", [closed]: "none" });
    return { viewer, chatter, closed, member };
  });
  const { member } = setup;

  await step("compatibility: the host advertises workflows-concurrency-v1", async () => {
    const response = await fetch(`http://127.0.0.1:${current().port}${TEAM_API_ROUTES.compatibility}`, {
      headers: {
        [TEAM_PROTOCOL_VERSION_HEADER]: String(PROTOCOL),
        [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
        ...teamCapabilityHeaders(PROTOCOL, teamCapabilitiesForProtocol(PROTOCOL)),
      },
    });
    const capabilities = list(record(await response.json(), "compatibility").capabilities, "capabilities");
    assert.ok(capabilities.includes(WORKFLOWS_CONCURRENCY_CAPABILITY), JSON.stringify(capabilities));
    return { capability: WORKFLOWS_CONCURRENCY_CAPABILITY };
  });

  await step("old client: a client without workflows-concurrency-v1 is told the server is too old", async () => {
    const workflowId = await workflow("Old client", approvalGraph());
    const response = await call(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, {
      token: owner,
      body: { workflowId, mode: "queue" },
      capabilities: teamCapabilitiesForProtocol(PROTOCOL).filter(
        (capability) => capability !== WORKFLOWS_CONCURRENCY_CAPABILITY,
      ),
    });
    assert.equal(response.status, 400, JSON.stringify(response.body));
    assert.ok(JSON.stringify(response.body).includes(sourceText("error.workflow.serverTooOld")));
    const summary = (await runCauseEffect(current().workflows.get(workflowId))).summary;
    assert.equal(summary.concurrency, undefined, "An old client changed the concurrency.");
    return { status: response.status };
  });

  await step("skip: a second event while a run is open is skipped, and nothing is queued", async () => {
    const workflowId = await workflow("Skip", approvalGraph());
    assert.equal((await deliver(workflowId, "s1", "Order #1")).kind, "started");
    assert.deepEqual(await deliver(workflowId, "s2", "Order #2"), { kind: "ignored", reason: "busy" });
    const view = await runsView(owner, workflowId);
    assert.deepEqual(view.open, ["Order #1"]);
    assert.equal(view.queuedTotal, undefined);
    return view;
  });

  await step(
    "queue: events wait in order, a redelivery is not queued twice, and each run end starts the next",
    async () => {
      const workflowId = await workflow("Queue", approvalGraph());
      const summary = await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "queue" });
      assert.deepEqual(summary.concurrency, { mode: "queue" });
      assert.equal((await deliver(workflowId, "q1", "Order #1")).kind, "started");
      assert.deepEqual(await deliver(workflowId, "q2", "Order #2"), { kind: "queued" });
      assert.deepEqual(await deliver(workflowId, "q3", "Order #3"), { kind: "queued" });
      assert.deepEqual(await deliver(workflowId, "q2", "Order #2"), { kind: "duplicate" });
      const before = await runsView(owner, workflowId);
      assert.deepEqual(before.open, ["Order #1"]);
      assert.deepEqual(before.queued, ["Order #2", "Order #3"]);
      assert.equal(before.queuedTotal, 2);
      await approveOldest(owner, workflowId);
      const middle = await runsView(owner, workflowId);
      assert.deepEqual(middle.open, ["Order #2"]);
      assert.deepEqual(middle.queued, ["Order #3"]);
      await approveOldest(owner, workflowId);
      const after = await runsView(owner, workflowId);
      assert.deepEqual(after.open, ["Order #3"]);
      assert.equal(after.queuedTotal, undefined);
      assert.deepEqual(after.items, ["Order #3", "Order #2", "Order #1"]);
      return { before, middle, after };
    },
  );

  await step("paused: a run end does not start a queued event, and resume starts it", async () => {
    const workflowId = await workflow("Paused", approvalGraph());
    await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "queue" });
    await deliver(workflowId, "p1", "Order #1");
    await deliver(workflowId, "p2", "Order #2");
    await ok(WORKFLOWS_PAUSE_ROUTES.pause, owner, { workflowId, paused: true });
    await approveOldest(owner, workflowId);
    const paused = await runsView(owner, workflowId);
    assert.deepEqual(paused.open, []);
    assert.deepEqual(paused.queued, ["Order #2"]);
    await ok(WORKFLOWS_PAUSE_ROUTES.pause, owner, { workflowId, paused: false });
    const resumed = await runsView(owner, workflowId);
    assert.deepEqual(resumed.open, ["Order #2"]);
    assert.equal(resumed.queuedTotal, undefined);
    return { paused, resumed };
  });

  await step(
    "parallel: runs start up to the limit, Run now passes the limit, a higher limit drains, and Stop all ends all",
    async () => {
      const workflowId = await workflow("Parallel", approvalGraph());
      const summary = await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, {
        workflowId,
        mode: "parallel",
        limit: 2,
      });
      assert.deepEqual(summary.concurrency, { mode: "parallel", limit: 2 });
      const kinds = [];
      for (const index of [10, 11, 12, 13])
        kinds.push((await deliver(workflowId, `x${index}`, `Order #${index}`)).kind);
      assert.deepEqual(kinds, ["started", "started", "queued", "queued"]);
      const queue = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, owner, { workflowId, limit: 10 });
      const last = record(list(queue.items, "items")[1], "queued");
      const forced = await ok(WORKFLOWS_CONCURRENCY_ROUTES.runQueued, owner, { workflowId, queueId: last.id });
      assert.equal(record(forced.run, "run").item, "Order #13");
      await refused(
        WORKFLOWS_CONCURRENCY_ROUTES.runQueued,
        owner,
        { workflowId, queueId: last.id },
        404,
        "error.workflow.queuedMissing",
      );
      const forcedView = await runsView(owner, workflowId);
      assert.equal(forcedView.open.length, 3);
      assert.deepEqual(forcedView.queued, ["Order #12"]);
      await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "parallel", limit: 5 });
      const raised = await runsView(owner, workflowId);
      assert.equal(raised.open.length, 4);
      assert.equal(raised.queuedTotal, undefined);
      await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "parallel", limit: 2 });
      assert.deepEqual(await deliver(workflowId, "x14", "Order #14"), { kind: "queued" });
      const lowered = await runsView(owner, workflowId);
      assert.equal(lowered.open.length, 4, "A lower limit stopped runs that were open.");
      const stopped = await ok(WORKFLOWS_CONCURRENCY_ROUTES.stopAllRuns, owner, { workflowId });
      assert.equal(stopped.stopped, 4);
      const afterStop = await runCauseEffect(current().workflows.runs({ workflowId, limit: 50 }));
      const stillOpen = afterStop.runs.filter((entry) => entry.run.endedAt === null).map((entry) => entry.run.item);
      assert.deepEqual(stillOpen, ["Order #14"], "Stop all must leave only the next queued event running.");
      return { forced: forcedView.open, raised: raised.open.length, stopped: stopped.stopped, stillOpen };
    },
  );

  await step("queue page: 125 events page, search, remove one and clear the rest", async () => {
    const workflowId = await workflow("Bulk", approvalGraph());
    await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "queue" });
    await deliver(workflowId, "bulk-0", "Order #0");
    for (let index = 1; index <= 125; index += 1) await deliver(workflowId, `bulk-${index}`, `Order #${index}`);
    const first = await runsView(owner, workflowId);
    assert.equal(first.queued.length, 25);
    assert.equal(first.queuedTotal, 125);
    const page = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, owner, { workflowId, limit: 20, offset: 110 });
    assert.equal(page.total, 125);
    assert.deepEqual(
      list(page.items, "items").map((entry) => record(entry, "q").item),
      Array.from({ length: 15 }, (_, index) => `Order #${index + 111}`),
    );
    const searched = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, owner, { workflowId, limit: 20, query: "#120" });
    assert.equal(searched.total, 1);
    const match = record(list(searched.items, "items")[0], "q");
    const wildcard = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, owner, { workflowId, limit: 20, query: "%" });
    assert.equal(wildcard.total, 0, "A % in the search matched every event.");
    const removed = await ok(WORKFLOWS_CONCURRENCY_ROUTES.removeQueued, owner, { workflowId, queueId: match.id });
    assert.equal(removed.removed, true);
    const again = await ok(WORKFLOWS_CONCURRENCY_ROUTES.removeQueued, owner, { workflowId, queueId: match.id });
    assert.equal(again.removed, false);
    const cleared = await ok(WORKFLOWS_CONCURRENCY_ROUTES.clearQueue, owner, { workflowId });
    assert.equal(cleared.cleared, 124);
    const empty = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, owner, { workflowId, limit: 20 });
    assert.deepEqual(empty, { items: [], total: 0 });
    return { total: first.queuedTotal, cleared: cleared.cleared };
  });

  await step("delete: deleting a workflow deletes its queued events", async () => {
    const workflowId = await workflow("Deleted", approvalGraph());
    await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "queue" });
    await deliver(workflowId, "d1", "Order #1");
    await deliver(workflowId, "d2", "Order #2");
    await ok(WORKFLOWS_ROUTES.delete, owner, { workflowId });
    const left = current()
      .database.connection.prepare("SELECT COUNT(*) AS total FROM workflow_trigger_queue WHERE workflow_id = ?")
      .get(workflowId);
    assert.equal(record(left, "count").total, 0);
    return { left: record(left, "count").total };
  });

  await step(
    "access: view reads the queue only, chat runs and clears it, manage is needed to change the mode, Stop all skips runs of other agents, none sees nothing",
    async () => {
      const viewWorkflow = await workflow("Viewer", approvalGraph(setup.viewer));
      const chatWorkflow = await workflow("Chatter", approvalGraph(setup.chatter));
      const closedWorkflow = await workflow("Closed", approvalGraph(setup.closed));
      for (const workflowId of [viewWorkflow, chatWorkflow, closedWorkflow]) {
        await runCauseEffect(current().workflows.setConcurrency({ workflowId, mode: "queue" }));
        await deliver(workflowId, `${workflowId}-1`, "Order #1");
        await deliver(workflowId, `${workflowId}-2`, "Order #2");
      }
      const viewQueue = await ok(WORKFLOWS_CONCURRENCY_ROUTES.queue, member, { workflowId: viewWorkflow, limit: 10 });
      assert.equal(viewQueue.total, 1);
      const viewId = record(list(viewQueue.items, "items")[0], "q").id;
      const viewRefusals = [
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency,
          member,
          { workflowId: viewWorkflow, mode: "parallel", limit: 3 },
          403,
          "error.team.agentManageDenied",
        ),
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.runQueued,
          member,
          { workflowId: viewWorkflow, queueId: viewId },
          403,
          "error.team.agentViewOnly",
        ),
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.clearQueue,
          member,
          { workflowId: viewWorkflow },
          403,
          "error.team.agentViewOnly",
        ),
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.stopAllRuns,
          member,
          { workflowId: viewWorkflow },
          403,
          "error.team.agentViewOnly",
        ),
      ];
      assert.equal((await runCauseEffect(current().workflows.queue({ workflowId: viewWorkflow, limit: 10 }))).total, 1);
      await refused(
        WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency,
        member,
        { workflowId: chatWorkflow, mode: "skip" },
        403,
        "error.team.agentManageDenied",
      );
      const cleared = await ok(WORKFLOWS_CONCURRENCY_ROUTES.clearQueue, member, { workflowId: chatWorkflow });
      assert.equal(cleared.cleared, 1);
      const stopped = await ok(WORKFLOWS_CONCURRENCY_ROUTES.stopAllRuns, member, { workflowId: chatWorkflow });
      assert.equal(stopped.stopped, 1);
      const mixed = await runCauseEffect(
        current().workflows.create({ title: "Mixed", graph: approvalGraph(setup.closed) }),
      );
      const mixedWorkflow = mixed.summary.id;
      await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, {
        workflowId: mixedWorkflow,
        mode: "parallel",
        limit: 3,
      });
      await deliver(mixedWorkflow, "mixed-1", "Order #1");
      await runCauseEffect(
        current().workflows.saveGraph({
          workflowId: mixedWorkflow,
          baseRevision: mixed.revision,
          graph: approvalGraph(setup.chatter),
        }),
      );
      await deliver(mixedWorkflow, "mixed-2", "Order #2");
      const mixedStopped = await ok(WORKFLOWS_CONCURRENCY_ROUTES.stopAllRuns, member, { workflowId: mixedWorkflow });
      assert.equal(mixedStopped.stopped, 1, "Stop all stopped a run of an agent that the member cannot use.");
      assert.deepEqual((await runsView(owner, mixedWorkflow)).open, ["Order #1"]);
      const closedRefusals = [
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.queue,
          member,
          { workflowId: closedWorkflow, limit: 10 },
          404,
          "error.workflow.missing",
        ),
        await refused(
          WORKFLOWS_CONCURRENCY_ROUTES.clearQueue,
          member,
          { workflowId: closedWorkflow },
          404,
          "error.workflow.missing",
        ),
      ];
      assert.equal(
        (await runCauseEffect(current().workflows.queue({ workflowId: closedWorkflow, limit: 10 }))).total,
        1,
      );
      return {
        viewRefusals,
        chat: { cleared: cleared.cleared, stopped: stopped.stopped },
        mixed: { stopped: mixedStopped.stopped },
        closedRefusals,
      };
    },
  );

  await step("restart: the queue and the mode stay after a host restart, and the next run end drains", async () => {
    const workflowId = await workflow("Restart", approvalGraph());
    await ok(WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency, owner, { workflowId, mode: "queue" });
    await deliver(workflowId, "r1", "Order #1");
    await deliver(workflowId, "r2", "Order #2");
    await stopHost();
    host = await startHost();
    const token = await login(OWNER);
    const summary = (await runCauseEffect(current().workflows.get(workflowId))).summary;
    assert.deepEqual(summary.concurrency, { mode: "queue" });
    const kept = await runsView(token, workflowId);
    assert.deepEqual(kept.queued, ["Order #2"]);
    await approveOldest(token, workflowId);
    const drained = await runsView(token, workflowId);
    assert.deepEqual(drained.open, ["Order #2"]);
    return { kept: kept.queued, drained: drained.open };
  });

  report.passed = true;
} finally {
  await stopHost();
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASSED" : "FAILED"}: ${join(OUT, "report.json")}\n`);
}
process.exit(report.passed ? 0 : 1);
