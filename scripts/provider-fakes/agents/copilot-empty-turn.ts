import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [{ modelId: "copilot-fake", name: "Copilot Fake" }];
const EMPTY_TURN = "No response was returned. Send your message again to retry.";
const ANSWER = "The test reply arrived.";
let count = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "copilot", version: "1.0.125" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `copilot-${process.pid}-${count}`,
      models: { availableModels: MODELS, currentModelId: "copilot-fake" },
    });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const answers = prompt.includes("mode-answer");
    const usesTool = prompt.includes("mode-tool");
    const endsEmpty = prompt.includes("mode-empty-turn");
    const thinks = prompt.includes("mode-thought");
    logEntry({ event: "prompt", sessionId, answers, usesTool, endsEmpty, thinks });
    if (thinks)
      peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "Planning." } });
    if (answers) peer.say(sessionId, ANSWER);
    if (usesTool) {
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: `read-${count}`,
        title: "read",
        kind: "read",
        status: "in_progress",
      });
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: `read-${count}`, status: "completed" });
    }
    if (endsEmpty) {
      peer.notify("_github.com/copilot/sessionEvent", {
        sessionId,
        type: "session.error",
        data: { errorType: "query", errorCode: "empty_turn", message: EMPTY_TURN },
      });
      peer.say(sessionId, `Error: ${EMPTY_TURN}`);
    }
    peer.reply(request, { stopReason: "end_turn" });
  },
});
