import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { CHAT_COLORS_CAPABILITY } from "@openbot/contracts/team-protocol/chat-colors-v1";
import {
  decodeTeamProtocolSupportExpanded,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { LIBRARY_FOLDERS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/library-folders-events-v1";
import { MCP_SERVERS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-servers-events-v1";
import { MCP_ROUTES } from "@openbot/contracts/team-protocol/mcp-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/mcp-servers-events-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const STEP_DEADLINE_MS = 60_000;
const WAIT_DEADLINE_MS = 10_000;
const CHANGED = "mcp-servers-changed";

plugin({
  name: "mcp-servers-events-electron-boundary",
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
    "The agent tool itself. This check calls AgentService.setMcpServerEnabled on the host, which goes to the same McpGateway.setEnabled as openbot.set_mcp_server_enabled (src/backend/agent/mcp-tools.ts), but no agent turn runs.",
    "The WebRTC transports. They forward the same optional event as the WebSocket that this check drives.",
    "The Marketplace refresh in the desktop renderer and the web client. This check stops at the event and the list that the client reads after it.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: value });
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

const root = await mkdtemp(join(tmpdir(), "openbot-mcp-servers-events-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
await runCauseEffect(sidebar.initialize());
await runCauseEffect(agentStore.initialize());
await runCauseEffect(mailbox.initialize());
await runCauseEffect(team.initialize());
await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
const server = new TeamApiServer({
  store: team,
  agents,
  mailbox,
  browser: teamBrowser,
  sidebarLayout: sidebar,
  appVersion: HOST_VERSION,
  mcpServers: agents,
});
const port = await Effect.runPromise(server.start());
const CURRENT = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10);

async function call(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  token?: string,
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, CURRENT),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers,
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

function sessionToken(reply: { status: number; body: unknown }, label: string): string {
  assert.ok(reply.status === 200 || reply.status === 201, `${label} returned ${reply.status}.`);
  assert.ok(isDynamicRecord(reply.body) && typeof reply.body.sessionToken === "string", `${label} has no session.`);
  return reply.body.sessionToken;
}

interface EventClient {
  label: string;
  socket: WebSocket;
  counts: Record<string, number>;
  waitFor(ready: () => boolean, label: string): Promise<void>;
}

async function openEvents(label: string, token: string, capabilities: string[]): Promise<EventClient> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  const counts: Record<string, number> = {};
  const waiters = new Set<() => void>();
  socket.addEventListener("message", (message) => {
    const value = JSON.parse(String(message.data));
    if (isDynamicRecord(value) && typeof value.type === "string") counts[value.type] = (counts[value.type] ?? 0) + 1;
    for (const wake of waiters) wake();
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error(`${label}: the event socket did not open.`)), {
      once: true,
    });
  });
  const client: EventClient = {
    label,
    socket,
    counts,
    waitFor: (ready, what) =>
      new Promise((resolveReady, reject) => {
        if (ready()) return resolveReady();
        const wake = () => {
          if (!ready()) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveReady();
        };
        const timer = setTimeout(() => {
          waiters.delete(wake);
          reject(new Error(`${label}: ${what}: no result within ${WAIT_DEADLINE_MS} ms.`));
        }, WAIT_DEADLINE_MS);
        waiters.add(wake);
      }),
  };
  socket.send(
    JSON.stringify({
      type: "agent-event-scope",
      includeConversations: false,
      capabilities: [CHAT_COLORS_CAPABILITY, LIBRARY_FOLDERS_EVENTS_CAPABILITY, ...capabilities],
    }),
  );
  await client.waitFor(() => (counts["chat-colors-changed"] ?? 0) > 0, "the scope reply");
  return client;
}

const changes = (client: EventClient) => client.counts[CHANGED] ?? 0;

async function settle(clients: readonly EventClient[]): Promise<void> {
  const before = clients.map((client) => client.counts["library-folders-changed"] ?? 0);
  agents.notifyLibraryFoldersChanged();
  await Promise.all(
    clients.map((client, index) =>
      client.waitFor(() => (client.counts["library-folders-changed"] ?? 0) > (before[index] ?? 0), "the marker event"),
    ),
  );
}

interface ListedServer {
  id: string;
  name: string;
  enabled: boolean;
}

function decodeServers(value: unknown): ListedServer[] {
  assert.ok(Array.isArray(value), "The MCP list is not a list.");
  return value.map((entry) => {
    assert.ok(
      isDynamicRecord(entry) &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        typeof entry.enabled === "boolean",
      "An MCP list row has no id, name or enabled value.",
    );
    return { id: entry.id, name: entry.name, enabled: entry.enabled };
  });
}

let clients: EventClient[] = [];

try {
  const token = sessionToken(await call("POST", TEAM_API_ROUTES.auth.login, OWNER), "Owner sign-in");
  const current = await openEvents("current", token, [MCP_SERVERS_EVENTS_CAPABILITY]);
  const older = await openEvents("older", token, []);
  clients = [current, older];

  const listed = async () => {
    const reply = await call("GET", MCP_ROUTES.list, undefined, token);
    assert.equal(reply.status, 200, `The MCP list returned ${reply.status}.`);
    return decodeServers(reply.body);
  };

  async function changeSends(name: string, change: () => Promise<void>, check: (rows: ListedServer[]) => void) {
    return step(name, async () => {
      const before = changes(current);
      await change();
      await current.waitFor(() => changes(current) > before, "the mcp-servers-changed event");
      await settle(clients);
      const rows = await listed();
      check(rows);
      return { events: changes(current) - before, rows };
    });
  }

  await step("the host advertises mcp-servers-events-v1", async () => {
    const reply = await fetch(`http://127.0.0.1:${port}${TEAM_API_ROUTES.compatibility}`, {
      headers: { [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10) },
    });
    const support = decodeTeamProtocolSupportExpanded(await reply.json());
    assert.equal(support.capabilities.includes(MCP_SERVERS_EVENTS_CAPABILITY), true, "The host does not advertise it.");
    return { status: reply.status, protocol: support.protocol };
  });

  const config: McpServerConfig = {
    id: "",
    name: "E2E tools",
    transport: "stdio",
    enabled: false,
    command: "openbot-e2e-missing-mcp-command",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
  let serverId = "";
  const row = (rows: ListedServer[]) => rows.find((candidate) => candidate.name === config.name);

  await changeSends(
    "an add through the Team API sends the event",
    async () => {
      const reply = await call("POST", MCP_ROUTES.save, { config }, token);
      assert.equal(reply.status, 200, `The save returned ${reply.status}: ${JSON.stringify(reply.body)}`);
    },
    (rows) => {
      const added = row(rows);
      assert.equal(added?.enabled, false, "The added server is not in the list.");
      serverId = added.id;
    },
  );

  await changeSends(
    "a turn-on through the Team API sends the event",
    async () => {
      const reply = await call("POST", MCP_ROUTES.toggle, { mcpServerId: serverId, enabled: true }, token);
      assert.equal(reply.status, 200, `The turn-on returned ${reply.status}.`);
    },
    (rows) => assert.equal(row(rows)?.enabled, true, "The list does not show the server on."),
  );

  await changeSends(
    "a turn-off on the host, as the agent tool makes it, sends the event",
    async () => {
      await runCauseEffect(agents.setMcpServerEnabled({ mcpServerId: serverId, enabled: false }));
    },
    (rows) => assert.equal(row(rows)?.enabled, false, "The list does not show the server off."),
  );

  await changeSends(
    "a turn-off through the Team API sends the event",
    async () => {
      await runCauseEffect(agents.setMcpServerEnabled({ mcpServerId: serverId, enabled: true }));
      await settle(clients);
      const reply = await call("POST", MCP_ROUTES.toggle, { mcpServerId: serverId, enabled: false }, token);
      assert.equal(reply.status, 200, `The turn-off returned ${reply.status}.`);
    },
    (rows) => assert.equal(row(rows)?.enabled, false, "The list does not show the server off."),
  );

  await changeSends(
    "a remove through the Team API sends the event",
    async () => {
      const reply = await call("POST", MCP_ROUTES.remove, { mcpServerId: serverId }, token);
      assert.equal(reply.status, 200, `The remove returned ${reply.status}.`);
    },
    (rows) => assert.equal(row(rows), undefined, "The removed server is still in the list."),
  );

  await step("a client without the capability gets no mcp-servers-changed event", async () => {
    await settle(clients);
    assert.equal(changes(older), 0, "The older client got the event.");
    return { current: changes(current), older: changes(older) };
  });

  report.passed = true;
} finally {
  for (const client of clients) client.socket.close();
  await Effect.runPromise(server.stop()).catch(() => undefined);
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ passed: report.passed, steps: report.steps.length }, null, 2)}\n`);
}
process.exit(report.passed ? 0 : 1);
