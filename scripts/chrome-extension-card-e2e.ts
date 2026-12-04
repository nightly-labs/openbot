import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_V7,
  TEAM_PROTOCOL_V7_CAPABILITIES,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { TEAM_CLIENT_KIND_HEADER, type TeamClientUseKind } from "@openbot/contracts/team-protocol/client-kind-v1";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { ChromeExtensionSeen } from "../src/main/chrome-extension-seen";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/chrome-extension-card-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };

plugin({
  name: "chrome-extension-card-electron-boundary",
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

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function record(value: unknown, label: string): DynamicRecord {
  assert.ok(isDynamicRecord(value), `${label} is not an object.`);
  return value;
}

function text(value: unknown, label: string): string {
  assert.equal(typeof value, "string", `${label} is not text.`);
  return String(value);
}

const root = await mkdtemp(join(tmpdir(), "openbot-chrome-extension-card-"));
const userData = join(root, "user-data");
const seenFile = join(userData, "openbot-chrome-extension-seen-v1.json");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
const chromeExtensionSeen = new ChromeExtensionSeen({
  path: seenFile,
  ownerMemberId: () => (team.configured ? team.getOwnerMemberId() : null),
});
const seenEvents: boolean[] = [];
chromeExtensionSeen.subscribe((seen) => seenEvents.push(seen));
const hostCalls: { memberId: string; client: TeamClientUseKind }[] = [];
const pendingNotes: Promise<void>[] = [];
const server = new TeamApiServer({
  store: team,
  agents,
  mailbox,
  browser: teamBrowser,
  sidebarLayout: sidebar,
  appVersion: HOST_VERSION,
  onAuthenticatedRequest: (memberId, client) => {
    hostCalls.push({ memberId, client });
    pendingNotes.push(Effect.runPromise(chromeExtensionSeen.noteRequest(memberId, client)));
  },
});
let port = 0;

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown; client?: string } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V7),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    [TEAM_CAPABILITIES_HEADER]: TEAM_PROTOCOL_V7_CAPABILITIES.join(","),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  if (input.client) headers[TEAM_CLIENT_KIND_HEADER] = input.client;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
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
  return text(record(response.body, "login").sessionToken, "session token");
}

async function settleNotes(): Promise<void> {
  await Promise.all(pendingNotes.splice(0));
}

async function readMe(token: string, client?: string): Promise<void> {
  const response = await call("GET", TEAM_API_ROUTES.me, { token, ...(client ? { client } : {}) });
  assert.equal(response.status, 200, `GET ${TEAM_API_ROUTES.me} returned ${response.status}.`);
  await settleNotes();
}

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  await Effect.runPromise(chromeExtensionSeen.load());
  port = await Effect.runPromise(server.start());

  const { ownerToken, memberToken, ownerId, memberId } = await step(
    "setup: the owner and a member sign in to the host",
    async () => {
      const invite = await Effect.runPromise(team.createInvite("member"));
      const joined = await call("POST", TEAM_API_ROUTES.join.server, {
        body: { inviteToken: invite.token, ...MEMBER },
      });
      assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
      const ownerId = team.getOwnerMemberId();
      assert.ok(ownerId, "The host has no owner.");
      return {
        ownerToken: await login(OWNER),
        memberToken: await login(MEMBER),
        ownerId,
        memberId: text(record(record(joined.body, "join").member, "member").id, "member id"),
      };
    },
  );

  await step("the owner's desktop client and a client with no kind do not hide the card", async () => {
    await readMe(ownerToken, "desktop");
    await readMe(ownerToken);
    assert.equal(chromeExtensionSeen.seen(), false);
    assert.equal(existsSync(seenFile), false, "A non-extension client saved the flag.");
    assert.deepEqual(seenEvents, []);
    return { seen: false };
  });

  await step("another member's extension does not hide the owner's card", async () => {
    await readMe(memberToken, "extension");
    assert.ok(
      hostCalls.some((entry) => entry.memberId === memberId && entry.client === "extension"),
      "The host did not report the member's extension request.",
    );
    assert.equal(chromeExtensionSeen.seen(), false);
    assert.equal(existsSync(seenFile), false, "Another member's extension saved the flag.");
    assert.deepEqual(seenEvents, []);
    return { seen: false };
  });

  await step("a read-only GET from the owner's extension hides the card and tells the renderer once", async () => {
    await readMe(ownerToken, "extension");
    await readMe(ownerToken, "extension");
    assert.equal(chromeExtensionSeen.seen(), true);
    assert.deepEqual(seenEvents, [true], "The change event was not sent exactly once.");
    const saved = record(JSON.parse(readFileSync(seenFile, "utf8")), "saved flag");
    assert.equal(saved.version, 1);
    assert.equal(saved.seen, true);
    return { seen: true, events: seenEvents.length, ownerId };
  });

  await step("after a restart the card stays hidden", async () => {
    const restarted = new ChromeExtensionSeen({ path: seenFile, ownerMemberId: () => ownerId });
    await Effect.runPromise(restarted.load());
    assert.equal(restarted.seen(), true);
    return { seen: restarted.seen() };
  });

  report.passed = report.steps.every((entry) => entry.passed);
} finally {
  await Effect.runPromise(server.stop()).catch(() => undefined);
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`Chrome extension card check passed. Report: ${join(OUT, "report.json")}\n`);
