import { appendFileSync, existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { type AcpPeer, type AcpRequest, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "auto";
const sessionLog = process.env.FAKE_CURSOR_SESSION_LOG ?? "";
const dataHome = process.env.CURSOR_DATA_DIR?.trim() || join(homedir(), ".cursor");

function projectSlug(path: string): string {
  return path
    .replace(/[^a-zA-Z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function trusted(cwd: string): boolean {
  return existsSync(join(dataHome, "projects", projectSlug(realpathSync(cwd)), ".workspace-trusted"));
}

function openSession(request: AcpRequest, peer: AcpPeer, sessionId: string): void {
  const cwd = request.params.cwd ?? process.cwd();
  const allowed = trusted(cwd);
  if (sessionLog) appendFileSync(sessionLog, `${JSON.stringify({ method: request.method, cwd, allowed })}\n`);
  if (!allowed) {
    peer.fail(request, {
      code: -32600,
      message: "Invalid request",
      data: {
        workspacePath: cwd,
        message: `Workspace Trust Required: ${cwd} is not trusted. Run 'agent' in this folder interactively to decide, or start the ACP server with --trust, --yolo, or -f if you trust it.`,
      },
    });
    return;
  }
  peer.reply(request, {
    sessionId,
    models: { availableModels: [{ modelId: MODEL, name: "Auto" }], currentModelId: MODEL },
  });
}

let count = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: { loadSession: true },
      authMethods: [{ id: "cursor_login", name: "Cursor Login" }],
    }),
  authenticate: (request, peer) => peer.reply(request, {}),
  "session/new": (request, peer) => {
    count += 1;
    openSession(request, peer, `s-${process.pid}-${count}`);
  },
  "session/load": (request, peer) => openSession(request, peer, request.params.sessionId ?? ""),
  "session/prompt": (request, peer) => peer.reply(request, { stopReason: "end_turn" }),
});
