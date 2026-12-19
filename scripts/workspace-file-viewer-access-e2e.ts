import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES, WORKSPACE_FILE_EXACT_PATH_QUERY } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { teamCapabilitiesForProtocol } from "@openbot/contracts/team-protocol/current";
import { TEAM_PROTOCOL_V7 } from "@openbot/contracts/team-protocol/v7";
import { translateFor } from "@openbot/i18n";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { WorkspacePathRefused } from "../src/backend/workspace-paths";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workspace-file-viewer-access-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const OUTSIDE_TEXT = "outside file bytes\n";
const TRUSTED_SENDER = { senderFrame: { url: "openbot-app://app/index.html" } };
const ipcInvokers = new Map<string, (event: typeof TRUSTED_SENDER, payload: unknown) => unknown>();
const openedPaths: string[] = [];
const revealedPaths: string[] = [];

plugin({
  name: "workspace-file-viewer-access-electron-boundary",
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
        ipcMain: {
          handle: (channel: string, invoke: (event: typeof TRUSTED_SENDER, payload: unknown) => unknown) =>
            ipcInvokers.set(channel, invoke),
          removeHandler: () => undefined,
          on: () => undefined,
        },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: {},
        session: {},
        shell: {
          openExternal: async () => undefined,
          openPath: async (path: string) => {
            openedPaths.push(path);
            return "";
          },
          showItemInFolder: (path: string) => {
            revealedPaths.push(path);
          },
        },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { attachmentIpcHandlers } = await import("../src/main/ipc/attachment-handlers");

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

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

const report: { passed: boolean; checks: Check[]; error?: string } = { passed: false, checks: [] };

function check(name: string, passed: boolean, detail: unknown): void {
  report.checks.push({ name, passed, detail });
  process.stdout.write(`${passed ? "ok" : "FAIL"} ${name}\n`);
}

function refusal(error: unknown): string | null {
  for (let cause = error; cause instanceof Error; cause = cause.cause) {
    if (cause instanceof WorkspacePathRefused) return cause.reason;
  }
  return null;
}

async function outcome<T>(
  run: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; refused: string | null }> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, refused: refusal(error) };
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-workspace-file-viewer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const outsideFolder = join(root, "outside");
const outsideFile = join(outsideFolder, "report.txt");
const outsideProgram = join(outsideFolder, "setup.sh");
const addedFolder = join(root, "project");
const addedVideo = join(addedFolder, "clip.mp4");
const fakeOpenerFolder = join(root, "opener");
const fakeOpenerLog = join(root, "opener.log");
mkdirSync(outsideFolder, { recursive: true });
mkdirSync(join(addedFolder, "plans"), { recursive: true });
mkdirSync(fakeOpenerFolder, { recursive: true });
writeFileSync(join(addedFolder, "plans", "launch.md"), "# launch plan\n");
writeFileSync(outsideFile, OUTSIDE_TEXT);
writeFileSync(outsideProgram, "#!/bin/sh\n");
writeFileSync(addedVideo, "video bytes");
writeFileSync(join(fakeOpenerFolder, "xdg-open"), `#!/bin/sh\nprintf '%s\\n' "$1" >> '${fakeOpenerLog}'\n`);
chmodSync(join(fakeOpenerFolder, "xdg-open"), 0o755);
process.env.PATH = `${fakeOpenerFolder}${delimiter}${process.env.PATH ?? ""}`;

function opened(): string[] {
  const started = existsSync(fakeOpenerLog) ? readFileSync(fakeOpenerLog, "utf8").split("\n").filter(Boolean) : [];
  return [...openedPaths, ...started];
}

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
  hiddenAgents: agents,
});
const port = await Effect.runPromise(server.start());
const failUnused = () => Effect.die(new Error("Not used by this check."));
const attachmentHandlers = attachmentIpcHandlers({
  service: agents,
  mailbox,
  remoteServers: {
    supportsCapability: () => false,
    request: failUnused,
    downloadAttachment: failUnused,
    stopAttachmentDownload: () => undefined,
    downloadSharedFile: failUnused,
    downloadWorkspaceFile: failUnused,
    uploadAttachment: failUnused,
    finishAttachmentDraft: () => undefined,
  },
  getMainWindow: () => null,
  translate: translateFor("en"),
});
attachmentHandlers.agentAttachments.openWorkspaceFile("agent:open-workspace-file");

async function openWorkspaceFile(agentId: string, path: string, action: "open" | "reveal") {
  const invoke = ipcInvokers.get("agent:open-workspace-file");
  assert.ok(invoke, "The open workspace file handler is not registered.");
  const before = { opened: opened().length, revealed: revealedPaths.length };
  await invoke(TRUSTED_SENDER, { serverId: LOCAL_SERVER_ID, payload: { agentId, path, action } });
  return { opened: opened().slice(before.opened), revealed: revealedPaths.slice(before.revealed) };
}

async function call(path: string, token: string): Promise<{ status: number; text: string }> {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V7),
      [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
      [TEAM_CAPABILITIES_HEADER]: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V7).join(","),
    },
  });
  return { status: response.status, text: await response.text() };
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await fetch(`http://127.0.0.1:${port}${TEAM_API_ROUTES.auth.login}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V7),
      [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    },
    body: JSON.stringify(credentials),
  });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  const body = await response.json();
  assert.ok(isDynamicRecord(body) && isString(body.sessionToken), "Sign-in gave no session token.");
  return body.sessionToken;
}

try {
  const created = await runCauseEffect(
    agents.createAgentProfile({ name: "Scout", description: "Scout", avatarSeed: "scout", avatarHue: null }),
  );
  await runCauseEffect(
    agentStore.updateAgent({ agentId: created.id, access: "workspace", additionalFolders: [addedFolder] }),
  );
  assert.equal(agents.listAgents().find((agent) => agent.id === created.id)?.access, "workspace");
  const fullAccess = await runCauseEffect(
    agents.createAgentProfile({ name: "Atlas", description: "Atlas", avatarSeed: "atlas", avatarHue: null }),
  );
  const invite = await runCauseEffect(team.createInvite("member"));
  const joined = await fetch(`http://127.0.0.1:${port}${TEAM_API_ROUTES.join.server}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V7),
      [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    },
    body: JSON.stringify({ inviteToken: invite.token, ...MEMBER }),
  });
  assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
  const ownerToken = await login(OWNER);
  const memberToken = await login(MEMBER);

  const click = await outcome(() => runCauseEffect(agents.resolveLocalWorkspaceFile(created.id, outsideFile)));
  check(
    "this computer: a click on a link to a file outside a Workspace only agent's folders opens the file",
    click.ok && click.value.path.endsWith("report.txt") && click.value.insideWorkspace === false,
    click,
  );
  const fullClick = await outcome(() => runCauseEffect(agents.resolveLocalWorkspaceFile(fullAccess.id, outsideFile)));
  check(
    "this computer: a Full access agent gives the same result",
    fullClick.ok && click.ok && fullClick.value.path === click.value.path,
    fullClick,
  );
  const automatic = await outcome(() =>
    runCauseEffect(agents.resolveLocalWorkspaceFile(created.id, outsideFile, { exactPath: true })),
  );
  check(
    "this computer: an automatic exact-path read (inline picture) keeps the agent's limits",
    !automatic.ok && automatic.refused === "outside",
    automatic,
  );
  const folder = await outcome(() => runCauseEffect(agents.listLocalWorkspaceDirectory(created.id, outsideFolder)));
  check(
    "this computer: a link to a folder outside the agent's folders lists the folder",
    folder.ok && folder.value.entries.some((entry) => entry.name === "report.txt"),
    folder,
  );

  const addedFile = await outcome(() =>
    runCauseEffect(agents.resolveLocalWorkspaceFile(created.id, "plans/launch.md")),
  );
  check(
    "this computer: a relative link to a file in an added folder still opens that file",
    addedFile.ok && addedFile.value.path.endsWith(join("project", "plans", "launch.md")),
    addedFile,
  );
  const addedDirectory = await outcome(() => runCauseEffect(agents.listLocalWorkspaceDirectory(created.id, "plans")));
  check(
    "this computer: a relative link to a folder in an added folder still lists that folder",
    addedDirectory.ok && addedDirectory.value.entries.some((entry) => entry.name === "launch.md"),
    addedDirectory,
  );

  const videoOpen = await openWorkspaceFile(created.id, addedVideo, "open");
  check(
    "this computer: Open file externally on a video in an added folder opens it in its default app",
    videoOpen.opened.length === 1 &&
      videoOpen.opened[0]?.endsWith("clip.mp4") === true &&
      videoOpen.revealed.length === 0,
    videoOpen,
  );
  const videoReveal = await openWorkspaceFile(created.id, addedVideo, "reveal");
  check(
    "this computer: Show in folder on the same video still only shows it in its folder",
    videoReveal.opened.length === 0 && videoReveal.revealed.length === 1,
    videoReveal,
  );
  const programOpen = await openWorkspaceFile(fullAccess.id, outsideProgram, "open");
  check(
    "this computer: Open file externally on a program outside the workspace only shows it in its folder",
    programOpen.opened.length === 0 && programOpen.revealed[0]?.endsWith("setup.sh") === true,
    programOpen,
  );

  const query = (extra: Record<string, string> = {}) =>
    `${TEAM_API_ROUTES.workspaceFiles}?${new URLSearchParams({ botId: created.id, path: outsideFile, ...extra })}`;
  const owner = await call(query(), ownerToken);
  check(
    "Team API: the owner opens the outside file as on this computer",
    owner.status === 200 && owner.text === OUTSIDE_TEXT,
    { status: owner.status },
  );
  const ownerExact = await call(query({ [WORKSPACE_FILE_EXACT_PATH_QUERY]: "1" }), ownerToken);
  check("Team API: an owner's exact-path read keeps the agent's limits", ownerExact.status === 404, {
    status: ownerExact.status,
  });
  const member = await call(query(), memberToken);
  check(
    "Team API: a member who is not an admin still reads only the workspace",
    member.status === 404 && !member.text.includes(OUTSIDE_TEXT.trim()),
    { status: member.status },
  );

  report.passed = report.checks.every((item) => item.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await Effect.runPromise(server.stop()).catch(() => undefined);
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
