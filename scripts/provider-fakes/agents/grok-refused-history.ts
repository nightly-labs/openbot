import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [{ modelId: "grok-fake", name: "Grok Fake" }];
const REFUSED_HISTORY = {
  code: -32603,
  message: "Internal error",
  data: "API 400 invalid_request_error: 'messages[58].content' did not match any supported type",
};
const sessionsWithPdfPages = new Set<string>();
let count = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.100" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `grok-${process.pid}-${count}`,
      models: { availableModels: MODELS, currentModelId: "grok-fake" },
    });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const refused = sessionsWithPdfPages.has(sessionId);
    logEntry({ event: "prompt", sessionId, refused });
    if (refused) {
      peer.fail(request, REFUSED_HISTORY);
      return;
    }
    if (prompt.includes("read the pdf")) {
      sessionsWithPdfPages.add(sessionId);
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: "pdf-1",
        title: "read_file",
        kind: "read",
        status: "in_progress",
      });
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "pdf-1", status: "completed" });
    }
    peer.update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    peer.reply(request, { stopReason: "end_turn" });
  },
});
