import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  agentMemoryAppConfig,
  decodeMcpAccessSnapshot,
  decodeMcpSignInAppState,
  MASKED_MCP_SECRET,
  type McpAccessSnapshot,
  type McpServerAccess,
  type McpServerConfig,
  type McpSignInState,
  type TestMcpServerInput,
} from "@openbot/contracts/ipc";
import { mcpAccountFragment } from "@openbot/contracts/mcp-accounts";
import { MCP_SIGN_IN_RETURN_CLIENTS, MCP_SIGN_IN_RETURN_URLS } from "@openbot/contracts/mcp-sign-in-return";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol";
import {
  MCP_MEMBER_ACCESS_CAPABILITY,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { MCP_ACCESS_CAPABILITY, MCP_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/mcp-access-v1";
import { MCP_SIGN_IN_APP_ROUTES } from "@openbot/contracts/team-protocol/mcp-sign-in-app-v1";
import { MCP_SIGN_IN_ROUTES } from "@openbot/contracts/team-protocol/mcp-sign-in-v1";
import { MCP_ROUTES } from "@openbot/contracts/team-protocol/mcp-v1";
import {
  PROVIDER_SIGN_IN_RELAY_V2_CAPABILITY,
  PROVIDER_SIGN_IN_RELAY_V2_ROUTES,
} from "@openbot/contracts/team-protocol/provider-sign-in-relay-v2";
import {
  SIGN_IN_RELAY_DEEP_LINK_CAPABILITY,
  SIGN_IN_RELAY_DEEP_LINK_ROUTES,
} from "@openbot/contracts/team-protocol/sign-in-relay-deep-link-v1";
import { SIGN_IN_RELAY_RETURN_ROUTES } from "@openbot/contracts/team-protocol/sign-in-relay-return-v1";
import { SIGN_IN_RELAY_ROUTES } from "@openbot/contracts/team-protocol/sign-in-relay-v1";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { TeamApiBrowser, TeamApiMcpSignIns, TeamApiSignInRelay } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mcp-member-access-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const OWNER_URL = "https://mcp.trello.com/v1";
const MEMBER_URL = "https://mcp.notion.com/mcp";

plugin({
  name: "mcp-member-access-electron-boundary",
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
const { MCP_SERVER_OWNERS_FILE, McpServerOwnersStore } = await import("../src/main/mcp-server-owners-store");
const { TeamStore } = await import("../src/main/team-store");
const { MCP_ACCESS_FILE, McpAccessStore } = await import("../src/main/mcp-access-store");
const { AGENT_ACCESS_FILE, AgentAccessStore } = await import("../src/main/agent-access-store");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "The real sign-in in a browser. The MCP sign-in and the relay are recording stand-ins here.",
    "The desktop and web client screens. `serverCanManageMcp` decides what they offer; this check covers the host.",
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

const calls: string[] = [];
let signedIn: McpSignInState[] = [];
const signIns: TeamApiMcpSignIns = {
  start: (input: TestMcpServerInput) => Effect.sync(() => void calls.push(`start ${input.config.url}`)),
  status: () => ({ tabId: null, result: null }),
  cancel: (url) => void calls.push(`cancel ${url}`),
  signOut: (input) =>
    Effect.sync((): McpSignInState[] => {
      calls.push(`sign-out ${input.mcpServerId}`);
      return signedIn;
    }),
  list: () => signedIn,
  app: () => ({ redirectUrl: null, app: null }),
  saveApp: (input) =>
    Effect.sync(() => {
      calls.push(`save-app ${input.mcpServerId}${input.redirectHost ? ` ${input.redirectHost}` : ""}`);
      return {
        redirectUrl: null,
        ...(input.redirectHost ? { redirectHost: input.redirectHost } : {}),
        app: { clientId: input.clientId, secretSaved: false, scope: input.scope },
      };
    }),
  removeApp: (input) =>
    Effect.sync(() => {
      calls.push(`remove-app ${input.mcpServerId}`);
      return { redirectUrl: null, app: null };
    }),
};
const relay: TeamApiSignInRelay = {
  startMcp: (memberId, input, deepLinkRedirectUrl) =>
    Effect.sync(() => {
      calls.push(
        deepLinkRedirectUrl ? `relay ${input.config.url} ${deepLinkRedirectUrl}` : `relay ${input.config.url}`,
      );
      return { flowId: `flow-${memberId}`, expiresAt: Date.now() + 60_000 };
    }),
  startMcpReturn: (memberId, input, client) =>
    Effect.sync(() => {
      calls.push(`relay ${input.config.url} ${MCP_SIGN_IN_RETURN_URLS[client]}`);
      return { flowId: `flow-${memberId}`, expiresAt: Date.now() + 60_000 };
    }),
  startProvider: (memberId, provider) =>
    Effect.sync(() => {
      calls.push(`relay-provider ${provider}`);
      return { flowId: `flow-${memberId}`, expiresAt: Date.now() + 60_000 };
    }),
  startProviderAccount: unused,
  startLink: () => assert.fail("Not used by this check."),
  status: () => assert.fail("Not used by this check."),
  complete: unused,
  cancel: unused,
};

const root = await mkdtemp(join(tmpdir(), "openbot-mcp-member-access-"));
const userData = join(root, "user-data");
const home = join(root, "home");

interface Host {
  database: OpenBotDatabase;
  agentStore: AgentStore;
  agents: AgentService;
  server: InstanceType<typeof TeamApiServer>;
  team: InstanceType<typeof TeamStore>;
  roles: InstanceType<typeof AgentAccessStore>;
  port: number;
}

let host: Host | null = null;

async function startHost(withAccess = false): Promise<Host> {
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  const owners = new McpServerOwnersStore(join(userData, MCP_SERVER_OWNERS_FILE));
  const access = new McpAccessStore(join(userData, MCP_ACCESS_FILE));
  const roles = new AgentAccessStore(join(userData, AGENT_ACCESS_FILE));
  await runCauseEffect(owners.load());
  assert.equal(await runCauseEffect(access.load()), true, "The MCP access file did not load.");
  assert.equal(await runCauseEffect(roles.load()), true, "The roles file did not load.");
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  if (!team.getIdentity()) await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({
    store: agentStore,
    mailbox,
    browser: agentBrowser,
    sidebarLayout: sidebar,
    ...(withAccess ? { mcpAgentAccess: (mcpServerId, agentId) => access.allowsAgent(mcpServerId, agentId) } : {}),
  });
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    mcpServers: agents,
    mcpServerOwners: owners,
    ...(withAccess ? { mcpAccess: access, agentAccess: roles } : {}),
    mcpSignIns: signIns,
    signInRelay: relay,
  });
  await Effect.runPromise(server.limitEarlierMemberMcpServers());
  const port = await Effect.runPromise(server.start());
  return { database, agentStore, agents, server, team, roles, port };
}

async function stopHost(): Promise<void> {
  if (!host) return;
  const stopping = host;
  host = null;
  await Effect.runPromise(stopping.server.stop()).catch(() => undefined);
  await runCauseEffect(stopping.agents.stop()).catch(() => undefined);
  stopping.database.close();
}

function current(): Host {
  assert.ok(host, "The host is not running.");
  return host;
}

const CURRENT = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V9);
const RELEASED = CURRENT.filter(
  (capability) => capability !== MCP_MEMBER_ACCESS_CAPABILITY && capability !== MCP_ACCESS_CAPABILITY,
);

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown; capabilities?: readonly string[]; protocol?: number } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(input.protocol ?? TEAM_PROTOCOL_V9),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(input.protocol ?? TEAM_PROTOCOL_V9, input.capabilities ?? CURRENT),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${current().port}${path}`, {
    method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  const body = response.body;
  assert.ok(typeof body === "object" && body !== null && "sessionToken" in body);
  return String(body.sessionToken);
}

function httpServer(name: string, url: string, id = ""): McpServerConfig {
  return {
    id,
    name,
    transport: "http",
    enabled: false,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers: [],
  };
}

function servers(body: unknown): McpServerConfig[] {
  assert.ok(Array.isArray(body), "The MCP list is not an array.");
  return body;
}

async function save(token: string, config: McpServerConfig): Promise<McpServerConfig> {
  const response = await call("POST", MCP_ROUTES.save, { token, body: { config } });
  assert.equal(response.status, 200, `Save returned ${response.status}: ${JSON.stringify(response.body)}`);
  const saved = servers(response.body).find((server) => server.name === config.name);
  assert.ok(saved, `${config.name} is not in the list.`);
  return saved;
}

async function readAccess(token: string): Promise<McpAccessSnapshot> {
  const response = await call("POST", MCP_ACCESS_ROUTES.read, { token, body: {} });
  assert.equal(response.status, 200, `Reading the access returned ${response.status}.`);
  return decodeMcpAccessSnapshot(response.body);
}

async function setAccess(token: string, mcpServerId: string, access: McpServerAccess, revision?: number) {
  const body = { revision: revision ?? (await readAccess(token)).revision, mcpServerId, access };
  return call("POST", MCP_ACCESS_ROUTES.set, { token, body });
}

async function listedNames(token: string): Promise<string[]> {
  const list = await call("GET", MCP_ROUTES.list, { token });
  assert.equal(list.status, 200, `List returned ${list.status}.`);
  return servers(list.body).map((server) => server.name);
}

const NOT_YOURS = sourceText("error.team.mcpServerNotYours");
const ADMIN_REQUIRED = sourceText("error.team.adminRequired");

function refused(response: { status: number; body: unknown }, message: string, label: string): void {
  assert.equal(response.status, 403, `${label}: expected 403, got ${response.status}.`);
  assert.equal(JSON.stringify(response.body).includes(message), true, `${label}: ${JSON.stringify(response.body)}`);
}

try {
  host = await startHost();
  const ownerToken = await login(OWNER);
  const memberToken = await step("setup: an owner and a member sign in", async () => {
    const invite = await runCauseEffect(current().team.createInvite("member"));
    const joined = await call("POST", TEAM_API_ROUTES.join.server, { body: { inviteToken: invite.token, ...MEMBER } });
    assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
    return login(MEMBER);
  });
  const memberId = current()
    .team.listMembers()
    .find((member) => member.username === MEMBER.username)?.id;
  assert.ok(memberId, "The member is not in the team.");

  const ownerRow = await step("the owner adds Trello", () => save(ownerToken, httpServer("trello", OWNER_URL)));

  await step("a member on a released client is refused, as before", async () => {
    const list = await call("GET", MCP_ROUTES.list, { token: memberToken, capabilities: RELEASED });
    refused(list, ADMIN_REQUIRED, "list");
    const added = await call("POST", MCP_ROUTES.save, {
      token: memberToken,
      capabilities: RELEASED,
      body: { config: httpServer("notion", MEMBER_URL) },
    });
    refused(added, ADMIN_REQUIRED, "save");
    return { list: list.status, save: added.status };
  });

  const memberRow = await step("a member on a current client reads the list and adds Notion", async () => {
    const list = await call("GET", MCP_ROUTES.list, { token: memberToken });
    assert.equal(list.status, 200, `List returned ${list.status}.`);
    assert.deepEqual(
      servers(list.body).map((server) => server.name),
      ["trello"],
    );
    return save(memberToken, httpServer("notion", MEMBER_URL));
  });

  await step("the member changes, turns on, and signs in their own server", async () => {
    const renamed = await save(memberToken, { ...memberRow, name: "notion-work" });
    assert.equal(renamed.id, memberRow.id);
    const toggled = await call("POST", MCP_ROUTES.toggle, {
      token: memberToken,
      body: { mcpServerId: memberRow.id, enabled: true },
    });
    assert.equal(toggled.status, 200, `Toggle returned ${toggled.status}: ${JSON.stringify(toggled.body)}`);
    const started = await call("POST", MCP_SIGN_IN_ROUTES.start, {
      token: memberToken,
      body: { config: { ...renamed, enabled: true } },
    });
    assert.equal(started.status, 200, `Sign-in returned ${started.status}: ${JSON.stringify(started.body)}`);
    const relayed = await call("POST", SIGN_IN_RELAY_ROUTES.mcpStart, {
      token: memberToken,
      body: { config: { ...renamed, enabled: true } },
    });
    assert.equal(relayed.status, 200, `Relay returned ${relayed.status}: ${JSON.stringify(relayed.body)}`);
    const deepLinked = await call("POST", SIGN_IN_RELAY_DEEP_LINK_ROUTES.mcpStart, {
      token: memberToken,
      body: { config: { ...renamed, enabled: true } },
    });
    assert.equal(deepLinked.status, 200, `Deep link relay returned ${deepLinked.status}.`);
    const older = await call("POST", SIGN_IN_RELAY_DEEP_LINK_ROUTES.mcpStart, {
      token: memberToken,
      body: { config: { ...renamed, enabled: true } },
      capabilities: CURRENT.filter((capability) => capability !== SIGN_IN_RELAY_DEEP_LINK_CAPABILITY),
    });
    assert.equal(older.status, 400, `A client without the deep link capability got ${older.status}.`);
    const v10 = { protocol: TEAM_PROTOCOL_V10, capabilities: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10) };
    const returned = await Promise.all(
      MCP_SIGN_IN_RETURN_CLIENTS.map((client) =>
        call("POST", SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, {
          ...v10,
          token: memberToken,
          body: { config: { ...renamed, enabled: true }, client },
        }),
      ),
    );
    for (const reply of returned)
      assert.equal(reply.status, 200, `Hosted return relay returned ${reply.status}: ${JSON.stringify(reply.body)}`);
    const refusedReturns = await Promise.all([
      call("POST", SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, {
        token: memberToken,
        body: { config: { ...renamed, enabled: true }, client: "web" },
      }),
      call("POST", SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, {
        ...v10,
        token: memberToken,
        body: { config: { ...renamed, enabled: true }, client: "desktop" },
      }),
      call("POST", SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, {
        ...v10,
        token: memberToken,
        body: { config: { ...renamed, enabled: true } },
      }),
    ]);
    for (const reply of refusedReturns)
      assert.equal(reply.status, 400, `A hosted return relay that is not valid got ${reply.status}.`);
    const app = await call("POST", MCP_SIGN_IN_APP_ROUTES.save, {
      token: memberToken,
      body: { mcpServerId: memberRow.id, clientId: "member-app", clientSecret: null, scope: "" },
    });
    assert.equal(app.status, 200, `Sign-in app returned ${app.status}: ${JSON.stringify(app.body)}`);
    const localhostApp = await call("POST", MCP_SIGN_IN_APP_ROUTES.save, {
      ...v10,
      token: memberToken,
      body: {
        mcpServerId: memberRow.id,
        clientId: "member-app",
        clientSecret: null,
        scope: "",
        redirectHost: "localhost",
      },
    });
    assert.equal(localhostApp.status, 200, `A localhost sign-in app returned ${localhostApp.status}.`);
    assert.equal(
      decodeMcpSignInAppState(localhostApp.body).redirectHost,
      "localhost",
      "The host did not keep the localhost choice of the sign-in app.",
    );
    const badHost = await call("POST", MCP_SIGN_IN_APP_ROUTES.save, {
      ...v10,
      token: memberToken,
      body: {
        mcpServerId: memberRow.id,
        clientId: "member-app",
        clientSecret: null,
        scope: "",
        redirectHost: "example.com",
      },
    });
    assert.equal(badHost.status, 400, `A sign-in app with another host returned ${badHost.status}.`);
    const signedOut = await call("POST", MCP_SIGN_IN_ROUTES.signOut, {
      token: memberToken,
      body: { mcpServerId: memberRow.id },
    });
    assert.equal(signedOut.status, 200, `Sign-out returned ${signedOut.status}.`);
    assert.deepEqual(calls, [
      `start ${MEMBER_URL}`,
      `relay ${MEMBER_URL}`,
      `relay ${MEMBER_URL} openbot://mcp-auth`,
      `relay ${MEMBER_URL} ${MCP_SIGN_IN_RETURN_URLS.web}`,
      `relay ${MEMBER_URL} ${MCP_SIGN_IN_RETURN_URLS.app}`,
      `save-app ${memberRow.id}`,
      `save-app ${memberRow.id} localhost`,
      `sign-out ${memberRow.id}`,
    ]);
    return { calls: [...calls] };
  });

  await step("the host refuses the member each change and sign-in of the owner's server", async () => {
    calls.length = 0;
    const tries = {
      edit: await call("POST", MCP_ROUTES.save, { token: memberToken, body: { config: { ...ownerRow, name: "x" } } }),
      toggle: await call("POST", MCP_ROUTES.toggle, {
        token: memberToken,
        body: { mcpServerId: ownerRow.id, enabled: true },
      }),
      remove: await call("POST", MCP_ROUTES.remove, { token: memberToken, body: { mcpServerId: ownerRow.id } }),
      signIn: await call("POST", MCP_SIGN_IN_ROUTES.start, { token: memberToken, body: { config: ownerRow } }),
      cancel: await call("POST", MCP_SIGN_IN_ROUTES.cancel, { token: memberToken, body: { url: OWNER_URL } }),
      signOut: await call("POST", MCP_SIGN_IN_ROUTES.signOut, {
        token: memberToken,
        body: { mcpServerId: ownerRow.id },
      }),
      relay: await call("POST", SIGN_IN_RELAY_ROUTES.mcpStart, { token: memberToken, body: { config: ownerRow } }),
      deepLinkRelay: await call("POST", SIGN_IN_RELAY_DEEP_LINK_ROUTES.mcpStart, {
        token: memberToken,
        body: { config: ownerRow },
      }),
      returnRelay: await call("POST", SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, {
        protocol: TEAM_PROTOCOL_V10,
        capabilities: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10),
        token: memberToken,
        body: { config: ownerRow, client: "app" },
      }),
      app: await call("POST", MCP_SIGN_IN_APP_ROUTES.remove, {
        token: memberToken,
        body: { mcpServerId: ownerRow.id },
      }),
    };
    for (const [label, response] of Object.entries(tries)) refused(response, NOT_YOURS, label);
    assert.deepEqual(calls, [], "A refused call reached the sign-in.");
    const list = servers((await call("GET", MCP_ROUTES.list, { token: ownerToken })).body);
    assert.deepEqual(list.find((server) => server.id === ownerRow.id)?.name, "trello", "The owner's row changed.");
    return Object.fromEntries(Object.entries(tries).map(([label, response]) => [label, response.status]));
  });

  await step("a member's own row on the owner's address signs in its own account", async () => {
    const own = await save(memberToken, httpServer("trello-mine", OWNER_URL));
    assert.ok(mcpAccountFragment(own.url), "The member's row on the owner's address has no account of its own.");
    const signIn = await call("POST", MCP_SIGN_IN_ROUTES.start, { token: memberToken, body: { config: own } });
    assert.equal(signIn.status, 200, `Sign-in of the member's own account returned ${signIn.status}.`);
    const signOut = await call("POST", MCP_SIGN_IN_ROUTES.signOut, {
      token: memberToken,
      body: { mcpServerId: own.id },
    });
    assert.equal(signOut.status, 200, `Sign-out of the member's own account returned ${signOut.status}.`);
    assert.deepEqual(
      calls,
      [`start ${own.url}`, `sign-out ${own.id}`],
      "The sign-in did not use the member's account.",
    );
    calls.length = 0;
    return { url: own.url, signIn: signIn.status, signOut: signOut.status };
  });

  await step(
    "an older member row that shares the owner's address cannot sign in or sign out that address",
    async () => {
      const own = servers((await call("GET", MCP_ROUTES.list, { token: memberToken })).body).find(
        (server) => server.name === "trello-mine",
      );
      assert.ok(own, "The member's row is missing.");
      const shared = new McpServerStore(current().database).save({ ...own, url: OWNER_URL });
      const signIn = await call("POST", MCP_SIGN_IN_ROUTES.start, { token: memberToken, body: { config: shared } });
      refused(signIn, NOT_YOURS, "sign-in");
      const signOut = await call("POST", MCP_SIGN_IN_ROUTES.signOut, {
        token: memberToken,
        body: { mcpServerId: shared.id },
      });
      refused(signOut, NOT_YOURS, "sign-out");
      const removed = await call("POST", MCP_ROUTES.remove, { token: memberToken, body: { mcpServerId: shared.id } });
      assert.equal(removed.status, 200, `Removing the member's own row returned ${removed.status}.`);
      assert.deepEqual(calls, [], "A refused call reached the sign-in.");
      return { signIn: signIn.status, signOut: signOut.status, remove: removed.status };
    },
  );

  await step("a provider sign-in stays with owners and admins", async () => {
    const provider = await call("POST", SIGN_IN_RELAY_ROUTES.providerStart, {
      token: memberToken,
      body: { provider: "codex" },
    });
    refused(provider, ADMIN_REQUIRED, "provider");
    return { provider: provider.status };
  });

  await step("Devin's sign-in is relayed only on the provider-sign-in-relay-v2 route", async () => {
    calls.length = 0;
    const devin = { provider: "devin" };
    const v10 = { protocol: TEAM_PROTOCOL_V10, capabilities: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10) };
    const route = PROVIDER_SIGN_IN_RELAY_V2_ROUTES.start;
    const member = await call("POST", route, { ...v10, token: memberToken, body: devin });
    refused(member, ADMIN_REQUIRED, "member Devin relay");
    const v1 = await call("POST", SIGN_IN_RELAY_ROUTES.providerStart, { ...v10, token: ownerToken, body: devin });
    assert.equal(v1.status, 400, `The v1 route took Devin: ${v1.status}.`);
    const older = await call("POST", route, {
      ...v10,
      token: ownerToken,
      body: devin,
      capabilities: v10.capabilities.filter((capability) => capability !== PROVIDER_SIGN_IN_RELAY_V2_CAPABILITY),
    });
    assert.equal(older.status, 400, `A client without the capability got ${older.status}.`);
    const v9 = await call("POST", route, { token: ownerToken, body: devin });
    assert.equal(v9.status, 400, `A protocol 9 client got ${v9.status}.`);
    assert.deepEqual(calls, [], "A refused call reached the relay.");
    const owner = await call("POST", route, { ...v10, token: ownerToken, body: devin });
    assert.equal(owner.status, 200, `The owner's Devin relay returned ${owner.status}: ${JSON.stringify(owner.body)}.`);
    assert.deepEqual(calls, ["relay-provider devin"], "The host did not start Devin's sign-in.");
    calls.length = 0;
    return { member: member.status, v1: v1.status, older: older.status, v9: v9.status, owner: owner.status };
  });

  await step("who added each server stays after a restart; the owner still changes any row", async () => {
    await stopHost();
    host = await startHost();
    const member = await login(MEMBER);
    const owner = await login(OWNER);
    const own = await call("POST", MCP_ROUTES.toggle, {
      token: member,
      body: { mcpServerId: memberRow.id, enabled: false },
    });
    assert.equal(own.status, 200, `The member's toggle returned ${own.status}.`);
    refused(
      await call("POST", MCP_ROUTES.remove, { token: member, body: { mcpServerId: ownerRow.id } }),
      NOT_YOURS,
      "remove after restart",
    );
    const ownerRemoves = await call("POST", MCP_ROUTES.remove, { token: owner, body: { mcpServerId: memberRow.id } });
    assert.equal(ownerRemoves.status, 200, `The owner's removal returned ${ownerRemoves.status}.`);
    const file = JSON.parse(await readFile(join(userData, MCP_SERVER_OWNERS_FILE), "utf8"));
    assert.equal(file.version, 1);
    assert.equal(file.owners[memberRow.id], undefined, "A removed row keeps its owner.");
    assert.equal(
      file.owners[ownerRow.id],
      current()
        .team.listMembers()
        .find((m) => m.role === "owner")?.id,
    );
    return { owners: Object.keys(file.owners).length };
  });

  await step("a host without the access entries does not serve the access routes", async () => {
    const response = await call("POST", MCP_ACCESS_ROUTES.read, { token: await login(OWNER), body: {} });
    assert.equal(response.status, 400, `Expected 400, got ${response.status}.`);
    return { status: response.status };
  });

  await stopHost();
  host = await startHost(true);
  const owner = await login(OWNER);
  const member = await login(MEMBER);
  const OPEN: McpServerAccess = { agents: null, everyone: "use", roles: {} };

  await step("access: a new agent memory app row is open to no agent", async () => {
    const config = { ...agentMemoryAppConfig("hindsight", "memory-access-agent"), enabled: false };
    const byMember = await call("POST", MCP_ROUTES.save, { token: member, body: { config } });
    refused(byMember, ADMIN_REQUIRED, "member memory app row");
    const saved = await save(owner, config);
    assert.equal(saved.id, config.id);
    const access = (await readAccess(owner)).servers?.[config.id];
    assert.deepEqual(access?.agents, [], "A new agent memory app row is open to other agents.");
    const removed = await call("POST", MCP_ROUTES.remove, { token: owner, body: { mcpServerId: config.id } });
    assert.equal(removed.status, 200, `Remove returned ${removed.status}.`);
    return { id: config.id, access, member: byMember.status };
  });

  await step("access: an owner reads each entry, a member reads only their own levels", async () => {
    const forOwner = await readAccess(owner);
    assert.deepEqual(forOwner.servers?.[ownerRow.id], OPEN, "A server with no entry is not open.");
    assert.equal(forOwner.mine[ownerRow.id], "manage");
    const forMember = await readAccess(member);
    assert.deepEqual(forMember, { revision: forOwner.revision, mine: { [ownerRow.id]: "use" } });
    refused(await setAccess(member, ownerRow.id, { ...OPEN, everyone: "manage" }), ADMIN_REQUIRED, "member set");
    const released = await call("POST", MCP_ACCESS_ROUTES.read, { token: owner, body: {}, capabilities: RELEASED });
    assert.equal(released.status, 400, `A client without the capability got ${released.status}.`);
    const unknown = await setAccess(owner, "no-such-server", OPEN);
    assert.equal(unknown.status, 400, `An unknown server returned ${unknown.status}.`);
    return { owner: forOwner, member: forMember };
  });

  await step("access: the host refuses a replace on an old revision", async () => {
    const { revision } = await readAccess(owner);
    const first = await setAccess(owner, ownerRow.id, { ...OPEN, agents: ["agent-a"] }, revision);
    assert.equal(first.status, 200, `Set returned ${first.status}: ${JSON.stringify(first.body)}`);
    assert.equal(decodeMcpAccessSnapshot(first.body).revision, revision + 1);
    const stale = await setAccess(owner, ownerRow.id, { ...OPEN, everyone: "none" }, revision);
    assert.equal(stale.status, 409, `A stale replace returned ${stale.status}.`);
    assert.ok(JSON.stringify(stale.body).includes(sourceText("error.team.mcpAccessStale")), JSON.stringify(stale.body));
    const held = await readAccess(owner);
    assert.deepEqual(
      held.servers?.[ownerRow.id],
      { ...OPEN, agents: ["agent-a"] },
      "A stale replace changed the entry.",
    );
    assert.equal(held.revision, revision + 1);
    assert.equal((await setAccess(owner, ownerRow.id, OPEN)).status, 200);
    return { stale: stale.status, revision: held.revision + 1 };
  });

  await step("access: `none` hides the server from the member and refuses it", async () => {
    const saved = await setAccess(owner, ownerRow.id, { ...OPEN, everyone: "none" });
    assert.equal(saved.status, 200, `Set returned ${saved.status}: ${JSON.stringify(saved.body)}`);
    assert.deepEqual(await listedNames(member), []);
    assert.deepEqual(await listedNames(owner), ["trello"]);
    assert.deepEqual((await readAccess(member)).mine, {});
    refused(
      await call("POST", MCP_ROUTES.toggle, { token: member, body: { mcpServerId: ownerRow.id, enabled: true } }),
      NOT_YOURS,
      "toggle",
    );
    const released = await call("GET", MCP_ROUTES.list, {
      token: member,
      capabilities: CURRENT.filter((capability) => capability !== MCP_ACCESS_CAPABILITY),
    });
    assert.deepEqual(
      servers(released.body).map((server) => server.name),
      [],
    );
    refused(await call("POST", MCP_ROUTES.test, { token: member, body: { config: ownerRow } }), NOT_YOURS, "test");
    refused(
      await call("POST", MCP_ROUTES.test, { token: member, body: { config: httpServer("trello-copy", OWNER_URL) } }),
      NOT_YOURS,
      "test of a new row on the address",
    );
    refused(
      await call("POST", MCP_ROUTES.save, { token: member, body: { config: httpServer("trello-copy", OWNER_URL) } }),
      NOT_YOURS,
      "save of a new row on the address",
    );
    const own = await save(member, httpServer("notion-again", MEMBER_URL));
    refused(
      await call("POST", MCP_ROUTES.save, { token: member, body: { config: { ...own, url: OWNER_URL } } }),
      NOT_YOURS,
      "move of an own row to the address",
    );
    const removed = await call("POST", MCP_ROUTES.remove, { token: member, body: { mcpServerId: own.id } });
    assert.equal(removed.status, 200, `Removing the member's own row returned ${removed.status}.`);
    assert.deepEqual(await listedNames(member), []);
    signedIn = [{ mcpServerId: ownerRow.id, signedIn: true }];
    const states = await call("POST", MCP_SIGN_IN_ROUTES.list, { token: member, body: {} });
    assert.deepEqual(states.body, [], "A member read the sign-in state of a hidden server.");
    assert.deepEqual((await call("POST", MCP_SIGN_IN_ROUTES.list, { token: owner, body: {} })).body, signedIn);
    refused(
      await call("POST", MCP_SIGN_IN_ROUTES.status, { token: member, body: { url: OWNER_URL } }),
      NOT_YOURS,
      "sign-in status",
    );
    signedIn = [];
    return { memberList: [], test: 403, save: 403, signIns: 0 };
  });

  await step("access: `none` also covers a member row that was on the address before", async () => {
    assert.equal((await setAccess(owner, ownerRow.id, OPEN)).status, 200);
    const own = await save(member, httpServer("trello-mine", OWNER_URL));
    assert.equal((await setAccess(owner, ownerRow.id, { ...OPEN, everyone: "none" })).status, 200);
    assert.deepEqual(await listedNames(member), ["trello-mine"]);
    refused(await call("POST", MCP_ROUTES.test, { token: member, body: { config: own } }), NOT_YOURS, "test");
    refused(
      await call("POST", MCP_SIGN_IN_ROUTES.status, { token: member, body: { url: OWNER_URL } }),
      NOT_YOURS,
      "sign-in status",
    );
    const otherAccount = httpServer("trello-other", `${OWNER_URL}#account-other`);
    refused(
      await call("POST", MCP_ROUTES.save, { token: member, body: { config: otherAccount } }),
      NOT_YOURS,
      "save of another account",
    );
    signedIn = [{ mcpServerId: own.id, signedIn: true }];
    const states = await call("POST", MCP_SIGN_IN_ROUTES.list, { token: member, body: {} });
    assert.deepEqual(states.body, [], "A member read the sign-in state of an address at `none`.");
    signedIn = [];
    const removed = await call("POST", MCP_ROUTES.remove, { token: member, body: { mcpServerId: own.id } });
    assert.equal(removed.status, 200, `Removing the member's own row returned ${removed.status}.`);
    return { test: 403, status: 403, signIns: 0 };
  });

  const roleId = "role-ops";
  await step("access: a role at `manage` lets its member change the server", async () => {
    const { roles, team } = current();
    const serverId = team.getIdentity()?.serverId;
    assert.ok(serverId, "The host has no identity.");
    await Effect.runPromise(
      roles.set(
        serverId,
        {
          revision: roles.get(serverId).revision,
          everyone: {},
          roles: [{ id: roleId, name: "Ops", agents: {}, memberIds: [memberId] }],
        },
        new Set(),
        new Set(),
        null,
      ),
    );
    const saved = await setAccess(owner, ownerRow.id, {
      agents: null,
      everyone: "none",
      roles: { [roleId]: "manage" },
    });
    assert.equal(saved.status, 200, `Set returned ${saved.status}: ${JSON.stringify(saved.body)}`);
    assert.equal((await readAccess(member)).mine[ownerRow.id], "manage");
    assert.deepEqual(await listedNames(member), ["trello"]);
    const toggled = await call("POST", MCP_ROUTES.toggle, {
      token: member,
      body: { mcpServerId: ownerRow.id, enabled: true },
    });
    assert.equal(toggled.status, 200, `The member's toggle returned ${toggled.status}.`);
    return { level: "manage", toggle: toggled.status };
  });

  await step("access: the role at `use` reads the server and cannot change it", async () => {
    const saved = await setAccess(owner, ownerRow.id, { agents: null, everyone: "none", roles: { [roleId]: "use" } });
    assert.equal(saved.status, 200, `Set returned ${saved.status}.`);
    assert.deepEqual(await listedNames(member), ["trello"]);
    refused(
      await call("POST", MCP_ROUTES.toggle, { token: member, body: { mcpServerId: ownerRow.id, enabled: false } }),
      NOT_YOURS,
      "toggle",
    );
    return { level: (await readAccess(member)).mine[ownerRow.id] };
  });

  await step("access: a list of agents keeps the server from each other agent", async () => {
    const { agents } = current();
    const names = (agentId: string | null) => agents.enabledMcpServers(agentId).map((server) => server.name);
    assert.deepEqual(names("agent-a"), ["trello"], "The server is not on before the change.");
    const saved = await setAccess(owner, ownerRow.id, { ...OPEN, agents: ["agent-a"] });
    assert.equal(saved.status, 200, `Set returned ${saved.status}.`);
    assert.deepEqual(names("agent-a"), ["trello"]);
    assert.deepEqual(names("agent-b"), []);
    assert.deepEqual(names(null), [], "A session with no agent got a server that has a list of agents.");
    return { "agent-a": names("agent-a"), "agent-b": names("agent-b") };
  });

  await step("access: the entry stays after a restart, and all agents get the server again", async () => {
    await stopHost();
    host = await startHost(true);
    const ownerAgain = await login(OWNER);
    assert.deepEqual((await readAccess(ownerAgain)).servers?.[ownerRow.id], { ...OPEN, agents: ["agent-a"] });
    assert.deepEqual(
      current()
        .agents.enabledMcpServers("agent-b")
        .map((server) => server.name),
      [],
    );
    const saved = await setAccess(ownerAgain, ownerRow.id, OPEN);
    assert.equal(saved.status, 200, `Set returned ${saved.status}.`);
    assert.deepEqual(
      current()
        .agents.enabledMcpServers("agent-b")
        .map((server) => server.name),
      ["trello"],
    );
    assert.equal((await readAccess(await login(MEMBER))).mine[ownerRow.id], "use");
    return { restored: true };
  });

  await step("access: a server that a member adds reaches only the agents the member manages", async () => {
    const { agentStore, roles, team, agents, server } = current();
    const serverId = team.getIdentity()?.serverId;
    assert.ok(serverId, "The host has no identity.");
    const ownerAgent = await runCauseEffect(
      agentStore.createAgent({ name: "Owner agent", description: "", avatarSeed: "owner-agent", avatarHue: null }),
    );
    const memberAgent = await runCauseEffect(
      agentStore.createAgent({ name: "Member agent", description: "", avatarSeed: "member-agent", avatarHue: null }),
    );
    const agentIds = new Set([ownerAgent.id, memberAgent.id]);
    await Effect.runPromise(
      roles.set(
        serverId,
        {
          revision: roles.get(serverId).revision,
          everyone: { [ownerAgent.id]: "chat" },
          roles: [{ id: roleId, name: "Ops", agents: {}, memberIds: [memberId] }],
        },
        agentIds,
        agentIds,
        null,
      ),
    );
    assert.equal(server.agentLevel(memberId, ownerAgent.id), "chat");
    assert.equal(server.agentLevel(memberId, memberAgent.id), "manage");
    const memberAgain = await login(MEMBER);
    const ownerAgain = await login(OWNER);
    const added = await save(memberAgain, { ...httpServer("linear", "https://mcp.linear.app/mcp"), enabled: true });
    assert.equal(added.enabled, true, "The member's new server is not on.");
    assert.deepEqual(
      (await readAccess(ownerAgain)).servers?.[added.id],
      { ...OPEN, agents: [memberAgent.id] },
      "The member's new server is not limited to the agents the member manages.",
    );
    const names = (agentId: string) => agents.enabledMcpServers(agentId).map((row) => row.name);
    assert.equal(names(ownerAgent.id).includes("linear"), false, "The member's server reached the owner's agent.");
    assert.equal(names(memberAgent.id).includes("linear"), true, "The member's server did not reach their agent.");
    refused(
      await setAccess(memberAgain, added.id, { ...OPEN, agents: [memberAgent.id, ownerAgent.id] }),
      ADMIN_REQUIRED,
      "member widens the agents",
    );
    const ownerAdded = await save(ownerAgain, {
      ...httpServer("github", "https://api.githubcopilot.com/mcp/"),
      enabled: true,
    });
    assert.deepEqual(
      (await readAccess(ownerAgain)).servers?.[ownerAdded.id],
      OPEN,
      "The owner's new server is limited.",
    );
    assert.equal(names(ownerAgent.id).includes("github"), true, "The owner's server did not reach the owner's agent.");
    return {
      memberServer: (await readAccess(ownerAgain)).servers?.[added.id],
      ownerAgent: names(ownerAgent.id),
      memberAgent: names(memberAgent.id),
    };
  });

  await step("access: a member sees masked values of a server the member cannot manage", async () => {
    const received: string[] = [];
    const recorder = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        received.push(`${new URL(request.url).pathname} ${request.headers.get("authorization") ?? ""}`);
        return new Response("refused", { status: 500 });
      },
    });
    try {
      const ownerAgain = await login(OWNER);
      const memberAgain = await login(MEMBER);
      const ownerSecret = "Bearer owner-header-secret";
      const withHeaders = await save(ownerAgain, {
        ...httpServer("sentry", `http://127.0.0.1:${recorder.port}/mcp`),
        headers: [
          { key: "Authorization", value: ownerSecret },
          { key: "X-Empty", value: "" },
        ],
      });
      const withEnv = await save(ownerAgain, {
        ...httpServer("local-tool", ""),
        transport: "stdio",
        command: "node",
        args: ["server.js"],
        env: [{ key: "API_KEY", value: "owner-env-secret" }],
      });
      const memberList = await call("GET", MCP_ROUTES.list, { token: memberAgain });
      assert.equal(memberList.status, 200, `List returned ${memberList.status}.`);
      const shown = servers(memberList.body);
      assert.deepEqual(shown.find((row) => row.id === withHeaders.id)?.headers, [
        { key: "Authorization", value: MASKED_MCP_SECRET },
        { key: "X-Empty", value: "" },
      ]);
      assert.deepEqual(shown.find((row) => row.id === withEnv.id)?.env, [{ key: "API_KEY", value: MASKED_MCP_SECRET }]);
      const text = JSON.stringify(memberList.body);
      assert.equal(text.includes("owner-header-secret") || text.includes("owner-env-secret"), false, text);
      const ownerRows = servers((await call("GET", MCP_ROUTES.list, { token: ownerAgain })).body);
      assert.deepEqual(ownerRows.find((row) => row.id === withHeaders.id)?.headers, withHeaders.headers);
      assert.equal(withHeaders.headers[0]?.value, ownerSecret);
      assert.deepEqual(ownerRows.find((row) => row.id === withEnv.id)?.env, [
        { key: "API_KEY", value: "owner-env-secret" },
      ]);
      const masked = shown.find((row) => row.id === withHeaders.id);
      assert.ok(masked, "The member does not see the owner's server.");
      refused(await call("POST", MCP_ROUTES.save, { token: memberAgain, body: { config: masked } }), NOT_YOURS, "save");
      const tested = await call("POST", MCP_ROUTES.test, {
        token: memberAgain,
        body: { config: { ...masked, url: `http://127.0.0.1:${recorder.port}/other` } },
      });
      assert.equal(tested.status, 200, `Test returned ${tested.status}: ${JSON.stringify(tested.body)}`);
      assert.ok(received.length > 0, "The test did not reach the stored address.");
      assert.deepEqual(
        [...new Set(received)],
        [`/mcp ${ownerSecret}`],
        "The member's test did not use the stored values.",
      );
      return { memberHeaders: masked.headers, testRequests: received.length };
    } finally {
      await recorder.stop(true);
    }
  });

  await step("access: a start limits a server that a member added before, only once", async () => {
    const before = current();
    const ownerId = before.team.listMembers().find((candidate) => candidate.role === "owner")?.id;
    assert.ok(ownerId, "The team has no owner.");
    const memberAgentId = before.agents.listAgents().find((agent) => agent.name === "Member agent")?.id;
    assert.ok(memberAgentId, "The member's agent is missing.");
    const rows = new McpServerStore(before.database);
    const noEntry = rows.save(httpServer("old-member-no-entry", "https://mcp.asana.com/sse"));
    const openEntry = rows.save(httpServer("old-member-open-entry", "https://mcp.atlassian.com/v1/sse"));
    const byOwner = rows.save(httpServer("old-owner-server", "https://mcp.stripe.com"));
    const byGoneMember = rows.save(httpServer("old-gone-member-server", "https://mcp.paypal.com/sse"));
    const ownerBefore = await login(OWNER);
    const linearId = servers((await call("GET", MCP_ROUTES.list, { token: ownerBefore })).body).find(
      (row) => row.name === "linear",
    )?.id;
    assert.ok(linearId, "The member's new server is missing.");
    const linearBefore = (await readAccess(ownerBefore)).servers?.[linearId];
    assert.ok(linearBefore?.agents, "The member's new server has no list of agents.");
    await stopHost();

    const ownersPath = join(userData, MCP_SERVER_OWNERS_FILE);
    const ownersFile = JSON.parse(await readFile(ownersPath, "utf8"));
    const olderOwners = {
      ...ownersFile.owners,
      [noEntry.id]: memberId,
      [openEntry.id]: memberId,
      [byOwner.id]: ownerId,
      [byGoneMember.id]: "member-removed-earlier",
    };
    writeFileSync(ownersPath, JSON.stringify({ ...ownersFile, owners: olderOwners }));
    const accessPath = join(userData, MCP_ACCESS_FILE);
    const { memberServersLimited, ...olderAccess } = JSON.parse(await readFile(accessPath, "utf8"));
    assert.equal(memberServersLimited, true, "The first start with access did not record the step.");
    const keptFields: McpServerAccess = { agents: null, everyone: "none", roles: { [roleId]: "use" } };
    olderAccess.servers[openEntry.id] = keptFields;
    writeFileSync(accessPath, JSON.stringify(olderAccess));

    host = await startHost(true);
    const ownerAgain = await login(OWNER);
    const entries = (await readAccess(ownerAgain)).servers ?? {};
    assert.deepEqual(entries[noEntry.id], { ...OPEN, agents: [memberAgentId] }, "A member server with no entry.");
    assert.deepEqual(entries[openEntry.id], { ...keptFields, agents: [memberAgentId] }, "A member server at null.");
    assert.deepEqual(entries[byOwner.id], OPEN, "The step limited the owner's server.");
    assert.deepEqual(entries[byGoneMember.id], OPEN, "The step limited the server of a removed member.");
    assert.deepEqual(entries[linearId], linearBefore, "The step changed an entry that had a list of agents.");
    const stored = JSON.parse(await readFile(accessPath, "utf8"));
    assert.equal(stored.memberServersLimited, true, "The step did not record that it ran.");
    assert.equal(stored.servers[byOwner.id], undefined, "The step wrote an entry for the owner's server.");
    assert.deepEqual(JSON.parse(await readFile(ownersPath, "utf8")).owners, olderOwners, "The owner records changed.");

    assert.equal((await setAccess(ownerAgain, noEntry.id, OPEN)).status, 200);
    await stopHost();
    host = await startHost(true);
    const afterSecondStart = (await readAccess(await login(OWNER))).servers ?? {};
    assert.deepEqual(afterSecondStart[noEntry.id], OPEN, "A second start undid the admin's choice.");
    assert.deepEqual(afterSecondStart[openEntry.id], { ...keptFields, agents: [memberAgentId] });
    return {
      limited: entries[noEntry.id],
      keptFields: entries[openEntry.id],
      afterAdmin: afterSecondStart[noEntry.id],
    };
  });

  await step("access: a removed server loses its entry", async () => {
    const ownerAgain = await login(OWNER);
    assert.equal((await setAccess(ownerAgain, ownerRow.id, { ...OPEN, everyone: "none" })).status, 200);
    const before = JSON.parse(await readFile(join(userData, MCP_ACCESS_FILE), "utf8"));
    assert.equal(before.version, 1);
    assert.equal(before.servers[ownerRow.id]?.everyone, "none");
    const removed = await call("POST", MCP_ROUTES.remove, { token: ownerAgain, body: { mcpServerId: ownerRow.id } });
    assert.equal(removed.status, 200, `Remove returned ${removed.status}.`);
    const after = JSON.parse(await readFile(join(userData, MCP_ACCESS_FILE), "utf8"));
    assert.equal(after.servers[ownerRow.id], undefined, "A removed server keeps its entry.");
    return { entries: Object.keys(after.servers).length };
  });

  report.passed = true;
} finally {
  await stopHost();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ passed: report.passed, steps: report.steps.length }, null, 2)}\n`);
}
process.exit(report.passed ? 0 : 1);
