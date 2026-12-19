import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
const open = new Map<string, AcpRequest>();
let sessions = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

function say(peer: AcpPeer, sessionId: string, text: string, messageId?: string): void {
  peer.update(sessionId, {
    sessionUpdate: "agent_message_chunk",
    content: { type: "text", text },
    ...(messageId ? { messageId } : {}),
  });
}

function end(peer: AcpPeer, request: AcpRequest): void {
  peer.reply(request, { stopReason: "end_turn", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
}

const SCENARIOS: Readonly<Record<string, (peer: AcpPeer, sessionId: string) => void>> = {
  retry: (peer, sessionId) => {
    say(peer, sessionId, "PARTIAL first attempt line one. ", "step-1");
    say(peer, sessionId, "PARTIAL first attempt line two. ", "step-1");
    peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "Again." } });
    say(peer, sessionId, "\n\nFULL retried reply part one. ", "step-3");
    say(peer, sessionId, "FULL end.", "step-3");
  },
  tool: (peer, sessionId) => {
    say(peer, sessionId, "Let me check the files.", "step-1");
    peer.update(sessionId, {
      sessionUpdate: "tool_call",
      toolCallId: "tool-1",
      title: "ls",
      kind: "execute",
      status: "in_progress",
    });
    peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-1", status: "completed" });
    say(peer, sessionId, "The files are fine.", "step-3");
  },
  split: (peer, sessionId) => {
    say(peer, sessionId, "PARTIAL cut line. ", "step-1");
    say(peer, sessionId, "\n\n", "step-3");
    say(peer, sessionId, "FULL split reply.", "step-3");
  },
  resume: (peer, sessionId) => {
    say(peer, sessionId, "First half of the answer.", "step-1");
    say(peer, sessionId, "The stream was interrupted. Please continue the task you were working on.", "step-1");
    say(peer, sessionId, "Second half of the answer.", "step-2");
  },
  legacy: (peer, sessionId) => {
    say(peer, sessionId, "Old CLI part one. ");
    say(peer, sessionId, "Old CLI part two.");
  },
};

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.8" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `agy-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/resume": (request, peer) => peer.reply(request, { models: MODELS }),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = promptText(request);
    const previous = open.get(sessionId);
    logEntry({ event: "prompt", sessionId, text, steer: previous !== undefined });
    if (previous) {
      open.delete(sessionId);
      end(peer, previous);
      peer.update(sessionId, { sessionUpdate: "user_message_chunk", content: { type: "text", text } });
      say(peer, sessionId, `Steered answer: ${text}`, "step-3");
      end(peer, request);
      return;
    }
    if (text === "steer") {
      say(peer, sessionId, "Working on the first request.", "step-1");
      open.set(sessionId, request);
      return;
    }
    SCENARIOS[text]?.(peer, sessionId);
    end(peer, request);
  },
});
