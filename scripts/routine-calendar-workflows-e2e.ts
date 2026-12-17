import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type {
  AgentAccessChange,
  RoutineCalendarWorkflow,
  RoutineSchedule,
  WorkflowGraph,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol";
import { AGENT_ACCESS_CODECS, AGENT_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/agent-access-v1";
import { teamCapabilitiesForProtocol, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import {
  decodeRoutineCalendarResponse,
  ROUTINE_CALENDAR_CODECS,
  ROUTINE_CALENDAR_ROUTES,
} from "@openbot/contracts/team-protocol/routine-calendar-v1";
import {
  decodeRoutineCalendarWorkflowsResponse,
  ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY,
  ROUTINE_CALENDAR_WORKFLOWS_CODECS,
  ROUTINE_CALENDAR_WORKFLOWS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-calendar-workflows-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { sourceText } from "@openbot/i18n/source";
import { buildRoutineCalendar } from "@openbot/team-client/routine-calendar";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/routine-calendar-workflows-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;

plugin({
  name: "routine-calendar-workflows-electron-boundary",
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
const { localRoutineCalendarSource, localWorkflowCalendar } = await import("../src/main/local-routine-calendar");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "WebRTC: the client uses HTTP, not a WebRTC data channel.",
    "The Schedule screens of the desktop and the web client: this check drives the data paths only.",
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

const root = await mkdtemp(join(tmpdir(), "openbot-routine-calendar-workflows-"));
const userData = join(root, "user-data");
const home = join(root, "home");

interface Host {
  database: OpenBotDatabase;
  agents: AgentService;
  workflows: WorkflowsHandle;
  server: InstanceType<typeof TeamApiServer>;
  team: InstanceType<typeof TeamStore>;
  port: number;
}

let host: Host | null = null;
let failWorkflowRead = false;

async function startHost(): Promise<Host> {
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
    workflows: {
      ...workflows,
      scheduledTriggers: () =>
        failWorkflowRead
          ? Effect.die(new Error("The workflow read fails in this check."))
          : workflows.scheduledTriggers(),
      rotateWorkflowSecret: () => Effect.die(new Error("No webhook secret rotates in this check.")),
    },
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

const NEW_CLIENT_CAPABILITIES = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10);
const OLD_CLIENT_CAPABILITIES = NEW_CLIENT_CAPABILITIES.filter(
  (capability) => capability !== ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY,
);

async function call(
  path: string,
  input: { token?: string; body?: unknown; capabilities?: readonly string[] } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, input.capabilities ?? NEW_CLIENT_CAPABILITIES),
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

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call(TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  assert.ok(isDynamicRecord(response.body) && typeof response.body.sessionToken === "string", "No session token.");
  return response.body.sessionToken;
}

async function setLevels(ownerToken: string, everyone: AgentAccessChange["everyone"]) {
  const codec = AGENT_ACCESS_CODECS.get(AGENT_ACCESS_ROUTES.set);
  assert.ok(codec);
  const body: AgentAccessChange = { revision: 0, everyone, roles: [] };
  codec.request(body);
  const response = await call(AGENT_ACCESS_ROUTES.set, { token: ownerToken, body });
  assert.equal(response.status, 200, `Saving the roles returned ${response.status}.`);
}

async function remoteWorkflows(token: string, range: { from: string; to: string }) {
  const codec = ROUTINE_CALENDAR_WORKFLOWS_CODECS.get(ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows);
  assert.ok(codec, "No routine-calendar-workflows-v1 codec.");
  codec.request(range);
  const response = await call(ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows, { token, body: range });
  assert.equal(response.status, 200, `The workflow calendar returned ${response.status}.`);
  const workflows = decodeRoutineCalendarWorkflowsResponse(codec.response(response.status, response.body));
  assert.ok(workflows, "The host said that the workflow calendar is too large.");
  return workflows;
}

const scheduledGraph = (agentId: string | null): WorkflowGraph => ({
  nodes: [
    {
      id: "start",
      kind: "trigger",
      at: { x: 0, y: 0 },
      fields: { trigger: "schedule", timezone: "UTC" },
      schedule: { kind: "daily", time: "09:00" },
    },
    agentId
      ? { id: "agent", kind: "agent", at: { x: 300, y: 0 }, fields: { agentId, text: "Write the report." } }
      : { id: "notify", kind: "output", at: { x: 300, y: 0 }, fields: { target: "notify" } },
  ],
  edges: [{ id: "edge", from: "start", to: agentId ? "agent" : "notify", type: "text" }],
  strokes: [],
});

const triggerGraph = (
  triggers: { id: string; fields: WorkflowGraph["nodes"][number]["fields"]; schedule?: RoutineSchedule }[],
): WorkflowGraph => ({
  nodes: triggers.flatMap((trigger, index) => [
    {
      id: trigger.id,
      kind: "trigger" as const,
      at: { x: 0, y: index * 200 },
      fields: trigger.fields,
      ...(trigger.schedule ? { schedule: trigger.schedule } : {}),
    },
    {
      id: `${trigger.id}-notify`,
      kind: "output" as const,
      at: { x: 300, y: index * 200 },
      fields: { target: "notify" },
    },
  ]),
  edges: triggers.map((trigger) => ({
    id: `${trigger.id}-edge`,
    from: trigger.id,
    to: `${trigger.id}-notify`,
    type: "text" as const,
  })),
  strokes: [],
});

async function saveWorkflow(title: string, graph: WorkflowGraph): Promise<string> {
  const { workflows } = current();
  const created = await runCauseEffect(workflows.create({ title }));
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId: created.summary.id, baseRevision: created.revision, graph }),
  );
  assert.ok(saved.ok, `Saving ${title} conflicted.`);
  return created.summary.id;
}

function hostWorkflow(title: string, agentId: string | null): Promise<string> {
  return saveWorkflow(title, scheduledGraph(agentId));
}

function assertDailyAtNine(entry: RoutineCalendarWorkflow, range: { from: string; to: string }) {
  assert.ok(entry.runs.length >= 7, `Only ${entry.runs.length} runs in 8 days.`);
  const from = Date.parse(range.from);
  const to = Date.parse(range.to);
  for (const [index, run] of entry.runs.entries()) {
    const at = Date.parse(run);
    assert.ok(at >= from && at < to, `${run} is outside the range.`);
    assert.equal(new Date(at).toISOString().slice(11, 16), "09:00", `${run} is not at 09:00 UTC.`);
    if (index > 0) assert.equal(at - Date.parse(entry.runs[index - 1] ?? ""), DAY_MS);
  }
  assert.equal(entry.timezone, "UTC");
  assert.deepEqual(entry.schedule, { kind: "daily", time: "09:00" });
  assert.equal(entry.nodeId, "start");
}

try {
  host = await startHost();
  const ownerToken = await login(OWNER);
  const now = Date.now();
  const range = { from: new Date(now).toISOString(), to: new Date(now + 8 * DAY_MS).toISOString() };

  const ids = await step(
    "setup: a scheduled workflow, a paused one, and one of an agent that a member cannot see",
    async () => {
      const { agents, team, workflows } = current();
      const closed = (
        await runCauseEffect(
          agents.createAgentProfile({ name: "Closed", description: "Closed", avatarSeed: "closed", avatarHue: null }),
        )
      ).id;
      const invite = await runCauseEffect(team.createInvite("member"));
      const joined = await call(TEAM_API_ROUTES.join.server, { body: { inviteToken: invite.token, ...MEMBER } });
      assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
      await setLevels(ownerToken, { [closed]: "none" });
      const morning = await hostWorkflow("Morning report", null);
      const paused = await hostWorkflow("Paused report", null);
      await runCauseEffect(workflows.setPaused({ workflowId: paused, paused: true }));
      const hidden = await hostWorkflow("Closed report", closed);
      return { morning, paused, hidden };
    },
  );

  const local = await step(
    "local: the calendar of this computer has the next runs of the enabled workflows",
    async () => {
      const { workflows } = current();
      const entries = await runCauseEffect(localWorkflowCalendar(workflows, range));
      assert.deepEqual(
        entries.map((entry) => entry.name),
        ["Closed report", "Morning report"],
      );
      const morning = entries.find((entry) => entry.workflowId === ids.morning);
      assert.ok(morning, "The Morning report workflow is not in the calendar.");
      assertDailyAtNine(morning, range);
      assert.ok(!entries.some((entry) => entry.workflowId === ids.paused), "A paused workflow is in the calendar.");
      return entries;
    },
    (entries) => entries.map((entry) => ({ name: entry.name, next: entry.runs[0], runs: entry.runs.length })),
  );

  await step(
    "Team API: the owner gets the same workflow runs as the local calendar",
    async () => {
      const remote = await remoteWorkflows(ownerToken, range);
      assert.deepEqual(remote, local);
      return remote;
    },
    (entries) => entries.map((entry) => ({ name: entry.name, next: entry.runs[0], runs: entry.runs.length })),
  );

  await step("Team API: a member does not get a workflow of an agent that it cannot see", async () => {
    const remote = await remoteWorkflows(await login(MEMBER), range);
    assert.deepEqual(
      remote.map((entry) => entry.workflowId),
      [ids.morning],
    );
    return remote.map((entry) => entry.name);
  });

  await step("released route: the routine calendar response has no workflows", async () => {
    const codec = ROUTINE_CALENDAR_CODECS.get(ROUTINE_CALENDAR_ROUTES.calendar);
    assert.ok(codec, "No routine-calendar-v1 codec.");
    const response = await call(ROUTINE_CALENDAR_ROUTES.calendar, { token: ownerToken, body: range });
    assert.equal(response.status, 200, `The routine calendar returned ${response.status}.`);
    const body = codec.response(response.status, response.body);
    assert.ok(isDynamicRecord(body) && !("workflows" in body), JSON.stringify(body));
    return Object.keys(body);
  });

  await step("failed workflow read: the routines still load, on this computer and through the Team API", async () => {
    const { agents } = current();
    const owner = (
      await runCauseEffect(
        agents.createAgentProfile({
          name: "Routines",
          description: "Routines",
          avatarSeed: "routines",
          avatarHue: null,
        }),
      )
    ).id;
    const routine = agents.createRoutine({
      agentId: owner,
      name: "Daily check",
      instruction: "Check the queue.",
      active: true,
      timezone: "UTC",
      schedule: { kind: "daily", time: "08:00" },
    });
    failWorkflowRead = true;
    try {
      const failing = {
        scheduledTriggers: () => Effect.die(new Error("The workflow read fails in this check.")),
      };
      await assert.rejects(runCauseEffect(localWorkflowCalendar(failing, range)));
      const local = await runCauseEffect(
        buildRoutineCalendar(
          { from: new Date(range.from), to: new Date(range.to) },
          new Date(),
          localRoutineCalendarSource(agents),
        ),
      );
      assert.ok(
        local.routines.some((entry) => entry.id === routine.id),
        "The local routine calendar lost the routine.",
      );
      const workflowsResponse = await call(ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows, {
        token: ownerToken,
        body: range,
      });
      assert.ok(workflowsResponse.status >= 500, `The failed workflow read returned ${workflowsResponse.status}.`);
      const codec = ROUTINE_CALENDAR_CODECS.get(ROUTINE_CALENDAR_ROUTES.calendar);
      assert.ok(codec, "No routine-calendar-v1 codec.");
      const routinesResponse = await call(ROUTINE_CALENDAR_ROUTES.calendar, { token: ownerToken, body: range });
      assert.equal(routinesResponse.status, 200, `The routine calendar returned ${routinesResponse.status}.`);
      const remote = decodeRoutineCalendarResponse(codec.response(routinesResponse.status, routinesResponse.body));
      assert.ok(remote, "The host said that the routine calendar is too large.");
      assert.ok(
        remote.routines.some((entry) => entry.id === routine.id),
        "The Team API routine calendar lost the routine.",
      );
      return {
        workflowStatus: workflowsResponse.status,
        localRoutines: local.routines.length,
        remoteRoutines: remote.routines.length,
        remoteRuns: remote.runs.filter((run) => run.routineId === routine.id).length,
      };
    } finally {
      failWorkflowRead = false;
    }
  });

  await step("old client: a client without the capability gets a refusal", async () => {
    const response = await call(ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows, {
      token: ownerToken,
      body: range,
      capabilities: OLD_CLIENT_CAPABILITIES,
    });
    assert.equal(response.status, 400);
    assert.ok(JSON.stringify(response.body).includes(sourceText("error.team.routineCalendarUnsupported")));
    return response.status;
  });

  await step("bad range: the host refuses a range that is not a date", async () => {
    const response = await call(ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows, {
      token: ownerToken,
      body: { from: "yesterday", to: range.to },
    });
    assert.equal(response.status, 400);
    return response.status;
  });

  await step(
    "edge cases: each schedule trigger of a workflow, in its time zone; no past one-shot and no manual-only workflow",
    async () => {
      const several = await saveWorkflow(
        "Several schedules",
        triggerGraph([
          { id: "utc", fields: { trigger: "schedule", timezone: "UTC" }, schedule: { kind: "daily", time: "09:00" } },
          {
            id: "tokyo",
            fields: { trigger: "schedule", timezone: "Asia/Tokyo" },
            schedule: { kind: "daily", time: "09:00" },
          },
          {
            id: "past",
            fields: { trigger: "schedule", timezone: "UTC" },
            schedule: { kind: "once", date: "2026-01-01", time: "09:00" },
          },
        ]),
      );
      const manual = await saveWorkflow("Manual only", triggerGraph([{ id: "start", fields: { trigger: "manual" } }]));
      const { workflows } = current();
      const local = await runCauseEffect(localWorkflowCalendar(workflows, range));
      const remote = await remoteWorkflows(ownerToken, range);
      assert.deepEqual(remote, local);
      assert.ok(!local.some((entry) => entry.workflowId === manual), "A manual-only workflow is in the calendar.");
      const entries = local.filter((entry) => entry.workflowId === several);
      assert.deepEqual(
        entries.map((entry) => [entry.nodeId, entry.timezone]),
        [
          ["tokyo", "Asia/Tokyo"],
          ["utc", "UTC"],
        ],
      );
      const tokyo = entries[0];
      assert.ok(tokyo && tokyo.runs.length >= 7, "The Tokyo trigger has too few runs.");
      for (const run of tokyo.runs) assert.equal(run.slice(11, 16), "00:00", `${run} is not 09:00 in Tokyo.`);
      return entries.map((entry) => ({ node: entry.nodeId, timezone: entry.timezone, next: entry.runs[0] }));
    },
  );

  await step(
    "past range: each scheduled workflow stays listed with no runs, so the calendar does not show its empty state",
    async () => {
      const past = { from: new Date(now - 8 * DAY_MS).toISOString(), to: new Date(now - DAY_MS).toISOString() };
      const { workflows } = current();
      const local = await runCauseEffect(localWorkflowCalendar(workflows, past));
      assert.deepEqual(await remoteWorkflows(ownerToken, past), local);
      const morning = local.find((entry) => entry.workflowId === ids.morning);
      assert.ok(morning, "The Morning report workflow is not listed for a past range.");
      assert.ok(
        local.every((entry) => entry.runs.length === 0),
        "A past range has workflow runs.",
      );
      assert.ok(!local.some((entry) => entry.workflowId === ids.paused), "A paused workflow is listed.");
      return local.map((entry) => ({ name: entry.name, runs: entry.runs.length }));
    },
  );

  report.passed = true;
} catch (error) {
  process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
} finally {
  await stopHost();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"}: ${join(OUT, "report.json")}\n`);
}
