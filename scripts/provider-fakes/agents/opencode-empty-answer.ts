import { type AcpPeer, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = {
  availableModels: [{ modelId: "ollama/fake-empty", name: "Fake empty" }],
  currentModelId: "ollama/fake-empty",
};
let count = 0;

function step(peer: AcpPeer, sessionId: string, toolCallId: string): void {
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId,
    title: "read",
    kind: "read",
    status: "in_progress",
  });
  peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
}

function message(peer: AcpPeer, sessionId: string, messageId: string, text: string): void {
  peer.update(sessionId, { sessionUpdate: "agent_message_chunk", messageId, content: { type: "text", text } });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "OpenCode", version: "2.4.5" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, { sessionId: `ses-${process.pid}-${count}`, models: MODELS });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    logEntry({ event: "prompt", text: prompt });
    if (prompt.includes("STEP-THEN-EMPTY")) step(peer, sessionId, `tool-${Date.now()}`);
    else if (prompt.includes("STEP-THEN-ANSWER")) {
      step(peer, sessionId, `tool-${Date.now()}`);
      message(peer, sessionId, "m-after-step", "Done after the step.");
    } else if (prompt.includes("NARRATION-THEN-STEP")) {
      message(peer, sessionId, "m-narration", "I will read the file.");
      step(peer, sessionId, `tool-${Date.now()}`);
    } else if (!prompt.includes("EMPTY-TURN")) message(peer, sessionId, `m-${Date.now()}`, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
