import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { sourceText } from "@openbot/i18n/source";
import { runTeamEffect } from "@openbot/team-client";
import { createRemoteBrowserView } from "@openbot/team-client/browser-view";
import { errorReference, referenceFrom } from "@openbot/user-errors/reference";
import { plugin } from "bun";
import { Effect } from "effect";
import { strFromU8, unzipSync } from "fflate";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  endProcessGroupOnExit,
  isProcessGroupLeader,
  PROVIDER_PROCESS_GROUP,
} from "../src/backend/provider-process-group";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { BrowserViewGateway } from "../src/main/browser-view-gateway";
import { writeDirectoryZip } from "../src/main/directory-zip";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import { HttpError } from "../src/main/team-api/http-error";
import { readBinary } from "../src/main/team-api/request-helpers";
import { TeamStore } from "../src/main/team-store";

plugin({
  name: "desktop-host-ipc",
  setup(build) {
    build.module("electron", () => ({ loader: "object", exports: { ipcMain: {} } }));
  },
});
const { TeamApiServer } = await import("../src/main/team-api-server");

const OUT = resolve(import.meta.dirname, "../.openbot-build/desktop-host-stability-e2e");
const root = mkdtempSync(join(tmpdir(), "openbot-desktop-host-stability-e2e-"));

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

function fakeIncomingMessage(headers: Record<string, string> = {}): IncomingMessage {
  const message = new IncomingMessage(new Socket());
  message.headers = headers;
  return message;
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(predicate: () => boolean, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for condition.");
    await new Promise((done) => setTimeout(done, 20));
  }
}

const checks: Array<{ name: string; status: "pass" }> = [];

try {
  const small = fakeIncomingMessage({ "content-length": String(50 * 1024 * 1024) });
  const smallPromise = readBinary(small, 100 * 1024 * 1024, 5_000);
  small.push(Buffer.from("hello"));
  small.push(null);
  const smallBytes = await smallPromise;
  assert.equal(Buffer.from(smallBytes).toString("utf8"), "hello");
  const stalled = fakeIncomingMessage({ "content-length": "100" });
  await assert.rejects(
    readBinary(stalled, 1024, 30),
    (error: unknown) => error instanceof HttpError && error.status === 408,
  );
  assert.equal(stalled.destroyed, true);
  checks.push({ name: "readBinary incremental buffering and idle timeout", status: "pass" });

  const gateway = new BrowserViewGateway({
    browser: {
      startView: () => Effect.succeed(() => Effect.void),
      dispatchViewInput: () => Effect.void,
      copyViewSelection: () => Effect.succeed(""),
      answerViewDialog: () => Effect.void,
    },
    authenticate: () => ({ id: "member-1" }),
    maxSessions: 1,
    connectTimeoutMs: 40,
  });
  try {
    gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-1" });
    assert.throws(
      () => gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-2" }),
      (error: unknown) =>
        error instanceof HttpError &&
        error.status === 429 &&
        error.message === sourceText("error.backend.browserViewLimit"),
    );
    let created = false;
    await waitFor(() => {
      try {
        gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-2" });
        created = true;
        return true;
      } catch {
        return false;
      }
    });
    assert.equal(created, true);
  } finally {
    await Effect.runPromise(gateway.stop());
  }
  checks.push({ name: "BrowserViewGateway expires unconnected sessions", status: "pass" });

  const apiDir = join(root, "team-api");
  const userData = join(apiDir, "user-data");
  const home = join(apiDir, "home");
  const database = new OpenBotDatabase(join(userData, "openbot.db"));
  const agentStore = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const store = new TeamStore(join(userData, "team-server.json"));
  await Effect.runPromise(sidebar.initialize());
  await Effect.runPromise(agentStore.initialize());
  await Effect.runPromise(mailbox.initialize());
  await Effect.runPromise(store.initialize());
  await Effect.runPromise(store.configure("Test Host", "alice", "correct-password-123"));
  const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  const viewGateway = new BrowserViewGateway({
    browser: {
      startView: () => Effect.succeed(() => Effect.void),
      dispatchViewInput: () => Effect.void,
      copyViewSelection: () => Effect.succeed(""),
      answerViewDialog: () => Effect.void,
    },
    authenticate: (token) => store.authenticate(token),
    maxSessions: 1,
  });
  const api = new TeamApiServer({
    appVersion: "1.0.0",
    rateLimitCapacity: 3,
    store,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    browserView: viewGateway,
  });
  const port = await Effect.runPromise(api.start());
  try {
    const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
      fetch(`http://127.0.0.1:${port}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "OpenBot-Protocol-Version": "10",
          "OpenBot-App-Version": "1.0.0",
          ...headers,
        },
        body: JSON.stringify(body),
      });

    const viewer = await post(TEAM_API_ROUTES.auth.login, { username: "alice", password: "correct-password-123" });
    assert.equal(viewer.status, 200);
    const { sessionToken } = z.object({ sessionToken: z.string() }).parse(await viewer.json());
    const openView = (tabId: string) =>
      post(TEAM_API_ROUTES.browser.viewSessions, { tabId }, { Authorization: `Bearer ${sessionToken}` });
    assert.equal((await openView("tab-1")).status, 201);
    const refused = await openView("tab-2");
    assert.equal(refused.status, 429);
    const refusalText = z.object({ error: z.string() }).parse(await refused.json()).error;
    assert.equal(refusalText, sourceText("error.backend.browserViewLimit"));
    for (const status of [refused.status, 500]) {
      const view = createRemoteBrowserView(
        async () => {},
        async () => {
          throw Object.assign(new Error(refusalText), { reference: referenceFrom("host", status) });
        },
        () => false,
        () => false,
      );
      const failure = await runTeamEffect(
        view.open(
          "tab-2",
          () => {},
          () => {},
          () => {},
        ),
      ).then(
        () => null,
        (error: unknown) => error,
      );
      assert.ok(failure instanceof Error);
      assert.equal(failure.message, refusalText);
      assert.equal(errorReference(failure), `host/${status}`);
    }
    checks.push({ name: "Browser view limit is a 429 refusal that keeps its host reference", status: "pass" });

    for (let i = 0; i < 6; i += 1) {
      const ok = await post(TEAM_API_ROUTES.auth.login, { username: "alice", password: "correct-password-123" });
      assert.equal(ok.status, 200);
    }
    for (let i = 0; i < 5; i += 1) {
      const bad = await post(TEAM_API_ROUTES.auth.login, { username: "alice", password: "wrong" });
      assert.equal(bad.status, 400);
    }
    assert.equal(
      (await post(TEAM_API_ROUTES.auth.login, { username: "alice", password: "correct-password-123" })).status,
      429,
    );
    for (let i = 0; i < 6; i += 1) {
      assert.equal(
        (await post(TEAM_API_ROUTES.auth.login, { username: `random-${i}`, password: "wrong" })).status,
        400,
      );
    }
    assert.equal(
      (await post(TEAM_API_ROUTES.auth.login, { username: "alice", password: "correct-password-123" })).status,
      429,
    );
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await post(TEAM_API_ROUTES.auth.login, { username: "dana", password: "wrong" })).status, 400);
    }
    assert.equal((await post(TEAM_API_ROUTES.auth.login, { username: "dana", password: "wrong" })).status, 429);
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await post(TEAM_API_ROUTES.auth.login, { username: "bob", password: "wrong" })).status, 400);
    }
    assert.equal((await post(TEAM_API_ROUTES.auth.login, { username: "charlie", password: "wrong" })).status, 429);
  } finally {
    await Effect.runPromise(api.stop());
    await Effect.runPromise(agents.stop());
    database.close();
  }
  checks.push({ name: "TeamApiServer rate limits, lockout preservation, and overflow", status: "pass" });

  const zipDir = join(root, "zip");
  const source = join(zipDir, "OpenBot Backup");
  mkdirSync(join(source, "attachments"), { recursive: true });
  writeFileSync(join(source, "openbot-data.json"), '{"schemaVersion":4}\n', "utf8");
  writeFileSync(join(source, "attachments", "note.txt"), "hello backup", "utf8");
  const archivePath = join(zipDir, "backup.zip");
  await writeDirectoryZip(source, archivePath, "OpenBot Backup");
  const entries = unzipSync(new Uint8Array(readFileSync(archivePath)));
  assert.deepEqual(Object.keys(entries).sort(), [
    "OpenBot Backup/attachments/note.txt",
    "OpenBot Backup/openbot-data.json",
  ]);
  assert.equal(strFromU8(entries["OpenBot Backup/attachments/note.txt"] ?? new Uint8Array()), "hello backup");
  if (process.platform !== "win32") {
    assert.ok(execFileSync("unzip", ["-t", archivePath], { encoding: "utf8" }).includes("No errors detected"));
  }
  const limitPath = join(zipDir, "limit.zip");
  await assert.rejects(writeDirectoryZip(source, limitPath, "OpenBot Backup", { maxEntries: 1 }), /ZIP32 entry limit/);
  assert.equal(existsSync(limitPath), false);
  await assert.rejects(writeDirectoryZip(source, limitPath, "OpenBot Backup", { maxBytes: 5 }), /ZIP32 size limit/);
  assert.equal(existsSync(limitPath), false);
  checks.push({ name: "portable zip creation and ZIP32 limit guards", status: "pass" });

  const dbDir = join(root, "db");
  const stabilityDb = new OpenBotDatabase(dbDir);
  await Effect.runPromise(stabilityDb.initialize());
  stabilityDb.replaceAgents(
    "agents-1",
    [
      {
        id: "agent-1",
        name: "Alpha",
        title: "",
        description: "",
        notifications: true,
        provider: "codex",
        model: "gpt-5.5",
        reasoningEffort: "medium",
        threadId: "thread-1",
        workspacePath: dbDir,
        preview: "",
        updatedAt: "2026-01-01T00:00:00.000Z",
        avatarSeed: "seed",
        avatarHue: 100,
        avatarUrl: null,
      },
    ],
    "agents.updated",
  );
  stabilityDb.persistConversationChanges({
    agentId: "agent-1",
    threadId: "thread-1",
    activeTurnId: null,
    changedMessages: [
      {
        id: "m1",
        author: "assistant",
        text: "Deploying PostgreSQL cluster safely",
        createdAt: "2026-01-01T00:00:02.000Z",
        status: "completed",
      },
      {
        id: "m2",
        author: "user",
        text: "ok",
        createdAt: "2026-01-01T00:00:03.000Z",
        status: "completed",
      },
    ],
    removedMessageIds: [],
    eventType: "conversation.snapshot-updated",
  });
  stabilityDb.connection.exec(
    "INSERT INTO thread_message_search(thread_message_search) VALUES ('delete-all'); DELETE FROM thread_message_search_map; DELETE FROM thread_message_search_state;",
  );
  assert.equal(stabilityDb.searchConversationMessages("postgresql cluster").total, 1);
  assert.equal(stabilityDb.backfillMessageSearchBatch(1), 1);
  assert.equal(stabilityDb.backfillMessageSearchBatch(1), 1);
  assert.equal(stabilityDb.backfillMessageSearchBatch(10), 0);
  assert.equal(stabilityDb.searchConversationMessages("postgresql cluster").total, 1);
  const stateRow = stabilityDb.connection
    .prepare("SELECT backfilled, after_rowid FROM thread_message_search_state WHERE id = 1")
    .get();
  assert.equal(stateRow && "backfilled" in stateRow ? stateRow.backfilled : null, 1);

  const stabilityMailbox = new MailboxStore(join(dbDir, "mb-data"), join(dbDir, "mb-shared"), stabilityDb);
  await Effect.runPromise(stabilityMailbox.initialize());
  const receipt = await Effect.runPromise(
    stabilityMailbox.enqueue({
      sender: { kind: "user" },
      recipientAgentIds: ["agent-1"],
      text: "first",
      idempotencyKey: "user-send:1",
    }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId);
  const originalApply = stabilityDb.applyMailboxChanges.bind(stabilityDb);
  stabilityDb.applyMailboxChanges = () => {
    throw new Error("simulated write failure");
  };
  const failedWrite = await Effect.runPromise(Effect.result(stabilityMailbox.markStarting(deliveryId)));
  assert.equal(failedWrite._tag, "Failure");
  stabilityDb.applyMailboxChanges = originalApply;
  assert.equal(stabilityMailbox.listQueue("agent-1").deliveries[0]?.status, "queued");

  stabilityDb.close();
  stabilityDb.close();
  const verifyDb = new DatabaseSync(stabilityDb.path, { readOnly: true });
  const integrityRow = verifyDb.prepare("PRAGMA integrity_check").get();
  assert.equal(integrityRow && "integrity_check" in integrityRow ? integrityRow.integrity_check : null, "ok");
  verifyDb.close();
  checks.push({ name: "FTS5 cursor backfill and mailbox rollback", status: "pass" });

  if (process.platform !== "win32") {
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      stdio: "ignore",
      detached: PROVIDER_PROCESS_GROUP,
    });
    assert.ok(child.pid);
    endProcessGroupOnExit(child);
    assert.equal(isProcessGroupLeader(child), true);
    child.kill("SIGTERM");
    await waitFor(() => !isPidAlive(child.pid ?? 0));
    checks.push({ name: "POSIX provider process group teardown", status: "pass" });
  }

  mkdirSync(OUT, { recursive: true });
  const report = { passed: true, checks };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
