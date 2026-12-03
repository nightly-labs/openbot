import { readFileSync } from "node:fs";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("1.5.11\n");
  process.exit(0);
}

interface Control {
  models: string[];
  failRelist?: boolean;
}

const NAMES: Readonly<Record<string, string>> = {
  "gemini-4-neon": "Gemini 4 Neon",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
};

const current = new Map<string, string>();
let created = 0;
let lists = 0;

function control(): Control {
  return JSON.parse(readFileSync(process.env.FAKE_CONTROL ?? "", "utf8"));
}

function setup(request: AcpRequest, peer: AcpPeer, sessionId: string): void {
  const { models, failRelist } = control();
  lists += 1;
  if (lists > 1 && failRelist === true) {
    logEntry({ event: "failed", pid: process.pid, method: request.method, at: Date.now() });
    peer.fail(request, { code: -32603, message: "Internal error" });
    return;
  }
  const listed = [...models, `gemini-list-${process.pid}-${lists}`];
  logEntry({ event: "setup", pid: process.pid, method: request.method, sessionId, models: listed, at: Date.now() });
  const availableModels = listed.map((modelId) => ({ modelId, name: NAMES[modelId] ?? modelId }));
  peer.reply(request, {
    sessionId,
    models: { availableModels, currentModelId: current.get(sessionId) ?? models[0] },
  });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.11" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    created += 1;
    setup(request, peer, `agy-${process.pid}-${created}`);
  },
  "session/resume": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/load": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/set_model": (request, peer) => {
    const sessionId = request.params.sessionId;
    const modelId = request.params.modelId;
    if (typeof sessionId === "string" && typeof modelId === "string") current.set(sessionId, modelId);
    peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    peer.say(request.params.sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
