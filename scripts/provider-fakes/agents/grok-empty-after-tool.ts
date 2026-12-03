import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [{ modelId: "grok-fake", name: "Grok Fake" }];
const EMPTY_RESPONSE = { code: -32603, message: "Internal error", data: "empty response from model (reasoning_only)" };
let count = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.92" },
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
    const afterTool = prompt.includes("show the page");
    logEntry({ event: "prompt", sessionId, afterTool });
    if (afterTool) {
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: "page-1",
        title: "html_render",
        kind: "other",
        status: "in_progress",
      });
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "page-1", status: "completed" });
    }
    peer.fail(request, EMPTY_RESPONSE);
  },
});
