import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { teamCapabilitiesForProtocol } from "@openbot/contracts/team-protocol/current";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { isFixedSourceText, sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import type { TeamApiServer as TeamApiServerType } from "../src/main/team-api-server";

const OUT = resolve(import.meta.dirname, "../.openbot-build/team-api-provider-refusal-e2e");
const CHILD_FLAG = "OPENBOT_PROVIDER_REFUSAL_E2E_CHILD";
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const STEP_DEADLINE_MS = 90_000;

if (!process.env[CHILD_FLAG]) {
  const root = await mkdtemp(join(tmpdir(), "openbot-provider-refusal-"));
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(process.env))
    if (value !== undefined && !/^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/u.test(name)) env[name] = value;
  const code = await new Promise<number>((resolveExit) => {
    const child = spawn(process.execPath, [import.meta.filename], {
      stdio: "inherit",
      env: {
        ...env,
        [CHILD_FLAG]: root,
        HOME: join(root, "home"),
        XDG_CONFIG_HOME: join(root, "home", ".config"),
        CLAUDE_CONFIG_DIR: join(root, "home", ".claude"),
        CODEX_HOME: join(root, "missing-codex-home"),
      },
    });
    child.on("exit", (exitCode) => resolveExit(exitCode ?? 1));
  });
  await rm(root, { recursive: true, force: true });
  process.exit(code);
}

plugin({
  name: "provider-refusal-electron-boundary",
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
    "WebRTC: the check uses the HTTP route; the WebRTC host peer forwards the same response.",
    "Client screens: the check reads the host answer, not how each client renders it.",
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

function errorText(body: unknown): string {
  assert.ok(typeof body === "object" && body !== null && "error" in body, "The answer has no error text.");
  return String(body.error);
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

const root = process.env[CHILD_FLAG] ?? "";
const userData = join(root, "user-data");
const home = join(root, "agents-home");

interface Host {
  database: OpenBotDatabase;
  agents: AgentService;
  server: TeamApiServerType;
  port: number;
}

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
  await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    hiddenAgents: agents,
    agentAccess: access,
  });
  const port = await Effect.runPromise(server.start());
  return { database, agents, server, port };
}

let host: Host | null = null;

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: unknown }> {
  assert.ok(host, "The host is not running.");
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V9),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    [TEAM_CAPABILITIES_HEADER]: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V9).join(","),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${host.port}${path}`, {
    method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

try {
  host = await startHost();
  const running = host;
  const login = await call("POST", TEAM_API_ROUTES.auth.login, { body: OWNER });
  assert.equal(login.status, 200, `Sign-in returned ${login.status}.`);
  assert.ok(typeof login.body === "object" && login.body !== null && "sessionToken" in login.body, "No session.");
  const token = String(login.body.sessionToken);
  const make = (name: string, provider: "codex" | "claude") =>
    runCauseEffect(
      running.agents.createAgentProfile({
        name,
        description: name,
        avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
        avatarHue: null,
        provider,
      }),
    );
  const send = (agentId: string) =>
    call("POST", TEAM_API_ROUTES.agent.messages(agentId), {
      token,
      body: { text: "Reply with the word ok.", clientMessageId: `e2e-${crypto.randomUUID()}` },
    });
  const sendLocally = (agentId: string) =>
    runCauseEffect(running.agents.sendMessage({ agentId, text: "Reply with the word ok." })).then(
      () => "accepted",
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    );

  await step("claude: a member sees the sign-in reason, not a server failure", async () => {
    const agent = await make("Claude agent", "claude");
    const answer = await send(agent.id);
    const expected = sourceText("error.provider.claudeSignIn");
    assert.equal(answer.status, 409, `The send returned ${answer.status}: ${JSON.stringify(answer.body)}.`);
    assert.equal(errorText(answer.body), expected);
    assert.equal(expected, "Connect Claude to continue.", "The English text changed.");
    assert.equal(await sendLocally(agent.id), expected, "The local send lost the reason.");
    return { status: answer.status, error: errorText(answer.body) };
  });

  await step("codex: provider output stays on the host, the member gets a safe reason", async () => {
    const agent = await make("ChatGPT agent", "codex");
    const answer = await send(agent.id);
    const shown = errorText(answer.body);
    const local = await sendLocally(agent.id);
    assert.equal(answer.status, 409, `The send returned ${answer.status}: ${JSON.stringify(answer.body)}.`);
    assert.ok(!shown.includes(root), `The answer has a host path: ${shown}`);
    assert.ok(
      isFixedSourceText(shown) || shown === sourceText("error.provider.cliNotReady", { provider: "ChatGPT" }),
      `The answer is not a known text: ${shown}`,
    );
    assert.notEqual(local, "accepted", "The local send was accepted.");
    return { status: answer.status, error: shown, localKeepsDetail: local !== shown };
  });

  report.passed = true;
} finally {
  if (host) {
    const stopping = host;
    host = null;
    await Effect.runPromise(stopping.server.stop()).catch(() => undefined);
    await runCauseEffect(stopping.agents.stop()).catch(() => undefined);
    stopping.database.close();
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${join(OUT, "report.json")}\n`);
  process.exit(report.passed ? 0 : 1);
}
