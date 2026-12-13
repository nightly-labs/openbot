import { readFileSync } from "node:fs";
import { type AcpHandler, type AcpParams, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("1.5.27\n");
  process.exit(0);
}

interface Control {
  models: string[];
  refuse: string[];
}

const NAMES: Readonly<Record<string, string>> = {
  "gemini-4-neon": "Gemini 4 Neon",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
};
const current = new Map<string, string>();
const servers = new Map<string, NonNullable<AcpParams["mcpServers"]>>();
let sessions = 0;

function control(): Control {
  return JSON.parse(readFileSync(process.env.FAKE_CONTROL ?? "", "utf8"));
}

async function mcpRequest(server: NonNullable<AcpParams["mcpServers"]>[number], method: string, id: number) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  const params =
    method === "initialize"
      ? { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fake-agy", version: "1" } }
      : {};
  const response = await fetch(server.url ?? "", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  return response.text();
}

async function listOpenBotTools(sessionId: string): Promise<void> {
  for (const server of servers.get(sessionId) ?? []) {
    if (server.type !== "http" || !server.name.startsWith("openbot")) continue;
    await mcpRequest(server, "initialize", 1);
    await mcpRequest(server, "tools/list", 2);
  }
}

const open = (sessionId: string, request: AcpRequest, peer: Parameters<AcpHandler>[1]) => {
  servers.set(sessionId, request.params.mcpServers ?? []);
  const { models, refuse } = control();
  const kept = current.get(sessionId);
  const currentModelId =
    kept && models.includes(kept) && !refuse.includes(kept)
      ? kept
      : (models.find((model) => !refuse.includes(model)) ?? models[0]);
  if (currentModelId) current.set(sessionId, currentModelId);
  const availableModels = models.map((modelId) => ({ modelId, name: NAMES[modelId] ?? modelId }));
  void listOpenBotTools(sessionId).then(() => {
    logEntry({ event: "open", method: request.method, sessionId, models, refuse });
    peer.reply(request, {
      ...(request.method === "session/new" ? { sessionId } : {}),
      models: { availableModels, currentModelId },
    });
  });
};

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.27" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    open(`agy-${process.pid}-${sessions}`, request, peer);
  },
  "session/resume": (request, peer) => open(request.params.sessionId ?? "", request, peer),
  "session/load": (request, peer) => open(request.params.sessionId ?? "", request, peer),
  "session/set_model": (request, peer) => {
    const sessionId = String(request.params.sessionId ?? "");
    const modelId = String(request.params.modelId ?? "");
    if (control().refuse.includes(modelId)) {
      logEntry({ event: "refused", sessionId, modelId });
      peer.fail(request, { code: -32602, message: `Unknown model ID: ${modelId}` });
      return;
    }
    current.set(sessionId, modelId);
    peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    const sessionId = String(request.params.sessionId ?? "");
    logEntry({ event: "prompt", sessionId, model: current.get(sessionId) ?? null });
    peer.say(request.params.sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
