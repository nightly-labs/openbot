// @vitest-environment node

import { mkdtempSync, rmSync } from "node:fs";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentBrowserHost } from "../backend/agent/turn-lifecycle";
import { AgentService } from "../backend/agent-service";
import { AgentStore } from "../backend/agent-store";
import { MailboxStore } from "../backend/mailbox-store";
import { OpenBotDatabase } from "../backend/openbot-database";
import { SidebarLayoutStore } from "../backend/sidebar-layout-store";
import { BrowserViewGateway } from "./browser-view-gateway";
import type { TeamApiBrowser } from "./team-api/dependencies";
import { HttpError } from "./team-api/http-error";
import { readBinary } from "./team-api/request-helpers";
import { TeamApiServer } from "./team-api-server";
import { TeamStore } from "./team-store";

const unused = () => Effect.die(new Error("Not used by this test."));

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
};

function fakeIncomingMessage(headers: Record<string, string> = {}): IncomingMessage {
  const message = new IncomingMessage(new Socket());
  message.headers = headers;
  return message;
}

describe("Team API DoS and resource leak hardening", () => {
  const cleanups: Array<() => Promise<void> | void> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const cleanup = cleanups.pop();
      if (cleanup) await cleanup();
    }
  });

  it("readBinary grows incrementally without eager Content-Length allocation and enforces idle timeout", async () => {
    const small = fakeIncomingMessage({ "content-length": String(50 * 1024 * 1024) });
    const promise = readBinary(small, 100 * 1024 * 1024, 5_000);
    small.push(Buffer.from("hello"));
    small.push(null);
    const bytes = await promise;
    expect(Buffer.from(bytes).toString("utf8")).toBe("hello");
    expect(bytes.byteLength).toBe(5);

    const stalled = fakeIncomingMessage({ "content-length": "100" });
    await expect(readBinary(stalled, 1024, 30)).rejects.toMatchObject({ status: 408 });
    expect(stalled.destroyed).toBe(true);

    const oversized = fakeIncomingMessage({});
    const overPromise = readBinary(oversized, 4, 5_000);
    oversized.push(Buffer.from("12345"));
    await expect(overPromise).rejects.toBeInstanceOf(HttpError);
  });

  it("expires unconnected BrowserViewGateway sessions after connectTimeoutMs", async () => {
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
    cleanups.push(() => Effect.runPromise(gateway.stop()));

    gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-1" });
    expect(() => gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-2" })).toThrow();

    const next = await vi.waitFor(
      () => gateway.createSession({ memberId: "member-1", teamSessionId: "sess-1", tabId: "tab-2" }),
      { timeout: 2_000, interval: 20 },
    );
    expect(next.tabId).toBe("tab-2");
  });

  it("isolates WebRTC peer rate limits, evicts LRU at capacity, limits invitation-preview, and counts only failures", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-team-api-hardening-"));
    cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
    const userData = join(dir, "user-data");
    const home = join(dir, "home");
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
    const invite = await Effect.runPromise(store.createInvite("member"));
    const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });

    const gatewayToken = "test-gateway-secret-token";
    const api = new TeamApiServer({
      appVersion: "1.0.0",
      rateLimitCapacity: 3,
      webRtcGatewayToken: gatewayToken,
      store,
      agents,
      mailbox,
      browser: teamBrowser,
      sidebarLayout: sidebar,
    });
    const port = await Effect.runPromise(api.start());
    cleanups.push(async () => {
      await Effect.runPromise(api.stop());
      await Effect.runPromise(agents.stop());
      database.close();
    });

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

    for (let i = 0; i < 7; i += 1) {
      const ok = await post(
        TEAM_API_ROUTES.auth.login,
        { username: "alice", password: "correct-password-123" },
        { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-good" },
      );
      expect(ok.status).toBe(200);
    }

    for (let i = 0; i < 5; i += 1) {
      const bad = await post(
        TEAM_API_ROUTES.auth.login,
        { username: "alice", password: "wrong" },
        { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-attacker" },
      );
      expect(bad.status).toBe(400);
    }
    const locked = await post(
      TEAM_API_ROUTES.auth.login,
      { username: "alice", password: "correct-password-123" },
      { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-attacker" },
    );
    expect(locked.status).toBe(429);

    const otherPeer = await post(
      TEAM_API_ROUTES.auth.login,
      { username: "alice", password: "correct-password-123" },
      { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-victim" },
    );
    expect(otherPeer.status).toBe(200);

    for (let i = 0; i < 6; i += 1) {
      const fill = await post(
        TEAM_API_ROUTES.auth.login,
        { username: `random-${i}`, password: "wrong" },
        { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": `peer-spam-${i}` },
      );
      expect(fill.status).toBe(400);
    }

    const stillLocked = await post(
      TEAM_API_ROUTES.auth.login,
      { username: "alice", password: "correct-password-123" },
      { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-attacker" },
    );
    expect(stillLocked.status).toBe(429);

    for (let i = 0; i < 5; i += 1) {
      const badPreview = await post(
        TEAM_API_ROUTES.join.invitationPreview,
        { inviteToken: `bad-${i}` },
        { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-preview" },
      );
      expect(badPreview.status).toBe(400);
    }
    const previewLimited = await post(
      TEAM_API_ROUTES.join.invitationPreview,
      { inviteToken: invite.token },
      { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-preview" },
    );
    expect(previewLimited.status).toBe(429);

    for (let i = 0; i < 5; i += 1) {
      const spoofed = await post(
        TEAM_API_ROUTES.auth.login,
        { username: "bob", password: "wrong" },
        { "X-OpenBot-WebRTC-Gateway-Token": "wrong-token", "X-OpenBot-WebRTC-Peer": `spoof-${i}` },
      );
      expect(spoofed.status).toBe(400);
    }
    const spoofLocked = await post(
      TEAM_API_ROUTES.auth.login,
      { username: "bob", password: "correct-password-123" },
      { "X-OpenBot-WebRTC-Gateway-Token": "wrong-token", "X-OpenBot-WebRTC-Peer": "spoof-new" },
    );
    expect(spoofLocked.status).toBe(429);

    const overflow = await post(
      TEAM_API_ROUTES.auth.login,
      { username: "charlie", password: "wrong" },
      { "X-OpenBot-WebRTC-Gateway-Token": gatewayToken, "X-OpenBot-WebRTC-Peer": "peer-overflow" },
    );
    expect(overflow.status).toBe(429);
  });
});
