import assert from "node:assert/strict";
import { IncomingMessage, Server, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { join } from "node:path";
import type { ChannelCommand, RespondToApprovalInput, RespondToPromptInput } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { teamCapabilitiesForProtocol, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentService } from "../src/backend/agent-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { MailboxStore } from "../src/backend/mailbox-store";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const APP_VERSION = "0.0.0-e2e";
const capabilityHeaders = teamCapabilityHeaders(TEAM_PROTOCOL_V10, teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10));

const unused = () => Effect.die(new Error("This check does not use the browser."));
const browser: TeamApiBrowser = {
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

interface Sender {
  id: string;
  name: string;
  sessionToken: string;
}

async function captureHttpServer(start: () => Promise<number>): Promise<Server> {
  const listen = Server.prototype.listen;
  let http: Server | undefined;
  Server.prototype.listen = function (this: Server, ...args: unknown[]) {
    const ready = args.at(-1);
    if (typeof ready !== "function") throw new Error("The Team API needs a listen callback.");
    http = this;
    this.address = () => ({ address: "127.0.0.1", port: 1, family: "IPv4" });
    queueMicrotask(() => ready());
    return this;
  };
  try {
    await start();
    assert.ok(http);
    return http;
  } finally {
    Server.prototype.listen = listen;
  }
}

export async function startWorkflowGateTeamApi({
  root,
  agents,
  mailbox,
}: {
  root: string;
  agents: AgentService;
  mailbox: MailboxStore;
}) {
  plugin({
    name: "workflow-gate-team-api-electron-boundary",
    setup(build) {
      build.module("electron", () => ({
        loader: "object",
        exports: {
          app: { getPath: () => root, getVersion: () => APP_VERSION, isPackaged: false, on: () => undefined },
          BrowserWindow: Object.assign(class {}, { getAllWindows: () => [] }),
          MessageChannelMain: class {},
          Notification: Object.assign(class {}, { isSupported: () => false }),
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
  const { AGENT_ACCESS_FILE, AgentAccessStore } = await import("../src/main/agent-access-store");
  const { TeamApiServer } = await import("../src/main/team-api-server");
  const { TeamStore } = await import("../src/main/team-store");
  const store = new TeamStore(join(root, "team.json"));
  const access = new AgentAccessStore(join(root, AGENT_ACCESS_FILE));
  await runCauseEffect(store.initialize());
  assert.equal(await runCauseEffect(access.load()), true);
  const password = `workflow-gate-${crypto.randomUUID()}`;
  await runCauseEffect(store.configure("Workflow Gate", "workflow-owner", password));
  const ownerSession = await runCauseEffect(store.login("workflow-owner", password));
  const invite = await runCauseEffect(store.createInvite("member"));
  const memberSession = await runCauseEffect(store.acceptInvite(invite.token, "workflow-member", password));
  const adminInvite = await runCauseEffect(store.createInvite("admin"));
  const adminSession = await runCauseEffect(store.acceptInvite(adminInvite.token, "workflow-admin", password));
  const revocableSession = await runCauseEffect(store.login("workflow-admin", password));
  const revocableAdmin = {
    id: revocableSession.member.id,
    name: revocableSession.member.name ?? "Team admin",
    sessionToken: revocableSession.sessionToken,
  };
  assert.equal(ownerSession.member.role, "owner");
  assert.equal(memberSession.member.role, "member");
  assert.equal(adminSession.member.role, "admin");
  const owner: Sender = {
    id: ownerSession.member.id,
    name: ownerSession.member.name ?? "Server owner",
    sessionToken: ownerSession.sessionToken,
  };
  const member: Sender = {
    id: memberSession.member.id,
    name: memberSession.member.name ?? "Team member",
    sessionToken: memberSession.sessionToken,
  };
  const admin: Sender = {
    id: adminSession.member.id,
    name: adminSession.member.name ?? "Team admin",
    sessionToken: adminSession.sessionToken,
  };
  const server = new TeamApiServer({
    appVersion: APP_VERSION,
    store,
    agents,
    agentAccess: access,
    mailbox,
    browser,
    channels: agents.channels,
  });
  const http = await captureHttpServer(() => runCauseEffect(server.start()));

  function post(path: string, sender: Sender, input: ChannelCommand | RespondToApprovalInput | RespondToPromptInput) {
    const body = Buffer.from(JSON.stringify(input));
    const request = new IncomingMessage(new Socket());
    request.method = "POST";
    request.url = path;
    request.headers = {
      authorization: `Bearer ${sender.sessionToken}`,
      "content-length": String(body.length),
      "content-type": "application/json",
      [TEAM_APP_VERSION_HEADER.toLowerCase()]: APP_VERSION,
      ...Object.fromEntries(Object.entries(capabilityHeaders).map(([key, value]) => [key.toLowerCase(), value])),
      [TEAM_PROTOCOL_VERSION_HEADER.toLowerCase()]: String(TEAM_PROTOCOL_V10),
    };
    request.push(body);
    request.push(null);
    return new Promise<{ status: number; text: string }>((resolve) => {
      const response = new ServerResponse(request);
      response.end = (...args: unknown[]) => {
        const [chunk] = args;
        resolve({
          status: response.statusCode,
          text: typeof chunk === "string" || Buffer.isBuffer(chunk) ? chunk.toString() : "",
        });
        return response;
      };
      http.emit("request", request, response);
    });
  }

  return {
    owner,
    member,
    admin,
    revocableAdmin,
    revokeAdminSession: () => {
      const current = store.authenticateSession(revocableAdmin.sessionToken);
      assert.ok(current);
      return runCauseEffect(store.revokeSession(current.sessionId));
    },
    command: (sender: Sender, input: ChannelCommand) => post(CHANNEL_ROUTES.command, sender, input),
    answer: (
      sender: Sender,
      requestId: RespondToApprovalInput["requestId"],
      decision: RespondToApprovalInput["decision"],
    ) => post(TEAM_API_ROUTES.respond.approval, sender, { requestId, decision }),
    answerPrompt: (sender: Sender, input: RespondToPromptInput) => post(TEAM_API_ROUTES.respond.prompt, sender, input),
    stop: () => runCauseEffect(server.stop()),
  };
}
