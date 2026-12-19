import {
  type AcpHandler,
  type AcpParams,
  type AcpPeer,
  type AcpRequest,
  logEntry,
  serveFakeAcpAgent,
} from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("1.6.0\n");
  process.exit(0);
}

const MODELS = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
const servers = new Map<string, NonNullable<AcpParams["mcpServers"]>>();
let sessions = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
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

function open(sessionId: string, request: AcpRequest, peer: Parameters<AcpHandler>[1]): void {
  servers.set(sessionId, request.params.mcpServers ?? []);
  void listOpenBotTools(sessionId).then(() =>
    peer.reply(request, { ...(request.method === "session/new" ? { sessionId } : {}), models: MODELS }),
  );
}

function step(peer: AcpPeer, sessionId: string, id: string): void {
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId: id,
    title: `read ${id}`,
    kind: "read",
    status: "in_progress",
  });
  peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: id, status: "completed" });
}

function playShape(peer: AcpPeer, sessionId: string, shape: string): void {
  peer.update(sessionId, {
    sessionUpdate: "agent_thought_chunk",
    content: { type: "text", text: "Planning the steps." },
  });
  step(peer, sessionId, `${shape}-1`);
  step(peer, sessionId, `${shape}-2`);
  if (shape === "REPLY-THEN-STEP") {
    peer.say(sessionId, "The report is ready: 3 files changed.");
    step(peer, sessionId, `${shape}-3`);
  } else if (shape === "NOTE-THEN-REPLY") {
    peer.say(sessionId, "I check the last file now.");
    step(peer, sessionId, `${shape}-3`);
    peer.say(sessionId, "All 4 files are correct.");
  }
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.6.0" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    open(`agy-${process.pid}-${sessions}`, request, peer);
  },
  "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
  "session/resume": (request, peer) => open(request.params.sessionId ?? "", request, peer),
  "session/load": (request, peer) => open(request.params.sessionId ?? "", request, peer),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const shape = promptText(request);
    logEntry({ event: "prompt", sessionId, text: shape });
    void listOpenBotTools(sessionId).then(() => {
      playShape(peer, sessionId, shape);
      peer.reply(request, { stopReason: "end_turn", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
    });
  },
});
