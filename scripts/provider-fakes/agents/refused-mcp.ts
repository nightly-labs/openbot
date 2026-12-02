import { type AcpHandler, logEntry, serveFakeAcpAgent } from "../acp-agent";

const REFUSAL = {
  code: -32603,
  message: "Internal error",
  data: {
    details:
      "ACP bridge mode does not support per-session MCP servers. Configure MCP on the OpenClaw gateway or agent instead.",
  },
};

const OTHER_FAILURE = { code: -32603, message: "Internal error", data: { details: "The gateway is not ready." } };

const http = process.env.FAKE_HTTP;
const failure = process.env.FAKE_ERROR === "other" ? OTHER_FAILURE : REFUSAL;
const mcpCapabilities = http === "omit" ? undefined : { http: http === "true", sse: false };

let sessions = 0;

const session: AcpHandler = (request, peer) => {
  const servers = request.params.mcpServers ?? [];
  const sessionId = request.params.sessionId ?? null;
  const refused = servers.length > 0;
  logEntry({ event: "open", method: request.method, servers: servers.length, sessionId, refused });
  if (refused) {
    peer.fail(request, failure);
    return;
  }
  if (request.method === "session/new") {
    sessions += 1;
    peer.reply(request, { sessionId: `refused-mcp-${process.pid}-${sessions}` });
  } else {
    peer.reply(request, {});
  }
};

serveFakeAcpAgent({
  initialize: (request, peer) => {
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "fake", title: "refused-mcp", version: "1.0.0" },
      agentCapabilities: {
        loadSession: true,
        sessionCapabilities: { resume: {} },
        ...(mcpCapabilities ? { mcpCapabilities } : {}),
      },
    });
  },
  "session/new": session,
  "session/load": session,
  "session/resume": session,
  "session/prompt": (request, peer) => {
    const prompt = JSON.stringify(request.params.prompt ?? []);
    logEntry({
      event: "prompt",
      sessionId: request.params.sessionId ?? null,
      toolsNote: prompt.includes("refused OpenBot's MCP servers"),
    });
    peer.say(request.params.sessionId, "OK");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
