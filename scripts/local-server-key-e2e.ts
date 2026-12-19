import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { HostKeyHandover } from "@openbot/contracts/host-key-handover";
import { verifyEd25519Base64Url } from "@openbot/team-client/ed25519";
import { followHostKeyHandovers } from "@openbot/team-client/host-key-handover";
import { rotateHostKey } from "@openbot/team-client/team-admin-requests";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  LocalServerKeys,
  openLocalServerControl,
  parseLocalKeyRequest,
  startLocalServerChild,
  takeLocalServerChildEnvironment,
} from "../src/main/local-server-child";
import { LOCAL_SERVERS_FILE, LocalServerRegistry } from "../src/main/local-servers/local-server-registry";
import { LocalServers } from "../src/main/local-servers/local-servers";
import { verifyHostKeySignature } from "../src/main/remote-server-host-directory";
import type { LocalServerAttachInput } from "../src/main/remote-server-manager";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import { fingerprint, TeamStore } from "../src/main/team-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/local-server-key-e2e");
const APP_VERSION = "0.91.1";
const unused = () => Effect.die(new Error("Unexpected service call."));
plugin({
  name: "local-key-electron",
  setup(build) {
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { isPackaged: false, getVersion: () => APP_VERSION, on: () => undefined, getPath: () => OUT },
        BrowserWindow: class {},
        ipcMain: {},
        shell: {},
        screen: {},
        session: {},
        desktopCapturer: {},
        webContents: {},
        nativeImage: {},
        systemPreferences: {},
        dialog: {},
        net: {},
        powerMonitor: { on: () => undefined },
        clipboard: {},
        safeStorage: {},
        MessageChannelMain: class {},
      },
    }));
  },
});
async function child(userData: string) {
  const environment = takeLocalServerChildEnvironment(process.env, userData);
  assert.ok(environment);
  const { HostService } = await import("../src/main/host-service");
  const { AgentService } = await import("../src/backend/agent-service");
  const { AgentStore } = await import("../src/backend/agent-store");
  const { MailboxStore } = await import("../src/backend/mailbox-store");
  const { OpenBotDatabase } = await import("../src/backend/openbot-database");
  const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");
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
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, environment.agentRoot, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));

  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  const write = (line: string) => process.stdout.write(line);
  const fault = join(userData, "..", "..", "fault");
  const interruption = () => (existsSync(fault) ? readFileSync(fault, "utf8") : "");
  const keys: LocalServerKeys = new LocalServerKeys((line) => {
    const request = parseLocalKeyRequest(line);
    if (request && "handover" in request && interruption() === "wrong-signature") {
      write(line.replace(request.handover.signature, request.handover.previousSignature));
      return;
    }
    if (request && "publicKey" in request && interruption() === "after-save") {
      keys.answer({ type: "key-result", id: request.id, result: "unavailable" });
      return;
    }
    write(line);
  });
  const host = new HostService({
    appVersion: APP_VERSION,
    store: team,
    passwordOwner: true,
    localKeys: keys,
    agents: new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar }),
    agentsReady: () => Effect.void,
    skills: { listInstalledForChatTags: () => Effect.succeed([]) },
    sidebarLayout: sidebar,
    mailbox,
    browser: teamBrowser,
    registerRemoteHost: unused,
    handOverRemoteHostKey: unused,
    getSignedInUser: () => {
      throw new Error("The server has no account session.");
    },
    redeemCentralTicket: () => Effect.succeed(null),
    sendTeamInviteEmail: unused,
  });
  const control = openLocalServerControl(process.platform, () => process.exit(1));
  assert.ok(control);
  control.on("end", () => process.exit(0));
  await runCauseEffect(
    startLocalServerChild({
      environment,
      host,
      teamStore: team,
      keys,
      writeReady: write,
      readCommands: (onLine) => {
        createInterface({ input: control }).on("line", (line) => {
          if (interruption() === "before-save" && line.includes('"key-result"'))
            onLine(line.replace('"accepted"', '"unavailable"'));
          else onLine(line);
        });
      },
      members: { answer: () => false },
      marketplace: { answer: () => false },
      setTelemetryOff: () => Effect.void,
      publisher: { publish: () => Effect.void, unpublish: () => Effect.void },
      warn: (message) => process.stderr.write(`${message}\n`),
    }),
  );
}
async function check() {
  const { RemoteServerManager } = await import("../src/main/remote-server-manager");
  mkdirSync(OUT, { recursive: true });
  const root = await mkdtemp(join(OUT, "run-"));
  const cipher = {
    encrypt: (value: string) => Buffer.from(value, "utf8"),
    decrypt: (value: Buffer) => value.toString("utf8"),
  };
  const centralAccount = { createTeamAuthTicket: unused, getEmail: () => "e2e@example.invalid" };

  const manager = new RemoteServerManager(join(root, "servers.json"), cipher, centralAccount, {
    appVersion: APP_VERSION,
  });
  const registryPath = join(root, LOCAL_SERVERS_FILE);
  const registrations: string[] = [];
  const handovers: HostKeyHandover[] = [];
  let mode: "accept" | "refuse" | "lose-reply" = "accept";
  let accountId: string | null = "owner";
  const attachments: LocalServerAttachInput[] = [];
  let starts = 0;
  const locals = new LocalServers({
    registryPath,
    userDataRoot: join(root, "profiles"),
    agentRoot: join(root, "workspaces"),
    runtimeRoot: join(root, "runtime"),
    cipher,
    remoteServers: {
      setThisComputerServers: (ids) => manager.setThisComputerServers(ids),
      setRegisteredThisComputerServers: (ids) => manager.setRegisteredThisComputerServers(ids),
      detachLocalServer: manager.detachLocalServer,
      attachLocalServer: (input) => {
        attachments.push(input);
        return manager.attachLocalServer(input);
      },
    },
    command: { executable: process.execPath, args: [import.meta.filename] },
    platform: process.platform,
    spawn: (command, args, options) => {
      starts++;
      const server = spawn(command, args, options);
      server.stderr?.pipe(process.stderr, { end: false });
      return server;
    },
    account: {
      accountId: () => accountId,
      accountPending: () => false,
      register: ({ devicePublicKey }) =>
        Effect.sync(() => {
          registrations.push(devicePublicKey);
        }),
      registerRetryAfterMs: () => null,
      credential: () => "test-machine-token",
      listMembers: () => Effect.succeed([]),
      remove: unused,
      apiOrigin: "https://example.invalid",
      requestAuthorized: unused,
      downloadAuthorized: unused,
      handOver: (handover) =>
        Effect.gen(function* () {
          if (mode === "refuse") return "refused" as const;
          const previous = handovers.at(-1);
          if (previous?.publicKey === handover.publicKey) assert.deepEqual(handover, previous);
          else handovers.push(handover);
          if (mode === "lose-reply") return yield* new RemoteWorkflowError({ cause: new Error("Lost response") });
          return "accepted" as const;
        }),
    },
    trash: () => Promise.reject(new Error("Unexpected trash request.")),
    log: { info: () => undefined, warn: (message) => process.stderr.write(`${message}\n`) },
    telemetryOff: () => false,
  });
  async function published() {
    const deadline = Date.now() + 30000;
    while (!locals.list().servers[0]?.published) {
      assert.ok(Date.now() < deadline, "The server was not published.");
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  }
  async function pin() {
    const registry = new LocalServerRegistry(registryPath);
    await runCauseEffect(registry.load());
    const entry = registry.servers[0];
    assert.ok(entry?.publicKey);
    assert.equal(entry.fingerprint, fingerprint(entry.publicKey));
    return entry.publicKey;
  }
  try {
    await runCauseEffect(manager.initialize());
    await runCauseEffect(locals.load());
    const server = await runCauseEffect(locals.create("Local key check", "device"));
    const rotate = () =>
      runCauseEffect(
        rotateHostKey((method, path, decode, body) =>
          runCauseEffect(manager.request(server.id, path, decode, { method, body })),
        ),
      );
    const original = await pin();
    assert.equal(registrations[0], original);
    writeFileSync(join(root, "fault"), "wrong-signature");
    await assert.rejects(rotate());
    assert.equal(handovers.length, 0);
    assert.equal(await pin(), original);
    writeFileSync(join(root, "fault"), "");
    mode = "refuse";
    await assert.rejects(rotate());
    assert.equal(await pin(), original);
    mode = "accept";
    const first = await rotate();
    assert.notEqual(first.publicKey, original);
    assert.equal(await pin(), first.publicKey);
    const renewal = attachments[0];
    assert.ok(renewal);
    await runCauseEffect(manager.attachLocalServer(renewal));
    await runCauseEffect(manager.refreshIdentity(server.id));
    await runCauseEffect(locals.restart(server.id));
    await published();
    assert.equal(registrations.at(-1), first.publicKey);
    await runCauseEffect(manager.refreshIdentity(server.id));
    mode = "lose-reply";
    await assert.rejects(rotate());
    assert.equal(await pin(), first.publicKey);
    mode = "accept";
    const registrationCount = registrations.length;
    accountId = "another-account";
    await runCauseEffect(locals.accountChanged());
    assert.equal(registrations.length, registrationCount);
    assert.equal(locals.list().servers[0]?.published, false);
    accountId = "owner";
    await runCauseEffect(locals.restart(server.id));
    await published();
    const final = await pin();
    assert.equal(handovers.length, 2);
    assert.equal(handovers[1]?.publicKey, final);
    assert.equal(registrations.at(-1), final);
    for (const verify of [verifyHostKeySignature, verifyEd25519Base64Url])
      assert.ok(
        await Effect.runPromise(
          followHostKeyHandovers({
            hostId: server.id,
            trustedFingerprint: fingerprint(original),
            advertisedPublicKey: final,
            handovers,
            verify,
          }),
        ),
      );
    await runCauseEffect(manager.refreshIdentity(server.id));
    accountId = null;
    await runCauseEffect(locals.accountChanged());
    await assert.rejects(rotate());
    accountId = "owner";
    await runCauseEffect(locals.accountChanged());
    await published();
    assert.equal(registrations.at(-1), final);
    assert.equal(await pin(), final);
    for (const point of ["before-save", "after-save"]) {
      const previous = await pin();
      const count: number = handovers.length;
      writeFileSync(join(root, "fault"), point);
      await assert.rejects(rotate());
      assert.equal(handovers.length, count + 1);
      const next = handovers.at(-1)?.publicKey;
      assert.notEqual(next, previous);
      assert.equal(await pin(), previous);
      writeFileSync(join(root, "fault"), "");
      await runCauseEffect(locals.restart(server.id));
      await published();
      assert.equal(await pin(), next);
      assert.equal(handovers.length, count + 1);
      assert.equal(registrations.at(-1), next);
      await runCauseEffect(manager.refreshIdentity(server.id));
    }
    const runningStarts = starts;
    const previous = await pin();
    const count: number = handovers.length;
    mode = "lose-reply";
    await assert.rejects(rotate());
    const accepted = handovers.at(-1)?.publicKey;
    assert.ok(accepted && accepted !== previous);
    mode = "accept";
    const deadline = Date.now() + 15000;
    while ((await pin()) !== accepted) {
      assert.ok(Date.now() < deadline, "The running server did not recover the accepted key after a lost reply.");
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    assert.equal(handovers.length, count + 1);
    assert.equal(starts, runningStarts);
    await runCauseEffect(manager.refreshIdentity(server.id));
    const report = {
      passed: true,
      checks: [
        "altered signature",
        "refusal",
        "owner key change",
        "session renewal",
        "restart",
        "interruption before and after the child saves",
        "lost reply",
        "lost reply without restart",
        "account switch during recovery",
        "verified handovers",
        "sign out and back in",
      ],
      registrations: registrations.length,
    };
    writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
    process.stdout.write(`${JSON.stringify(report)}\n`);
  } finally {
    await runCauseEffect(locals.stop());
    await runCauseEffect(manager.stop());
    await rm(root, { recursive: true, force: true });
  }
}
const directory = process.argv.find((arg) => arg.startsWith("--user-data-dir="))?.slice("--user-data-dir=".length);
if (directory) await child(directory);
else await check();
