import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
const REPLIES: Readonly<Record<string, readonly string[]>> = {
  greet: ["Hello! How can I", " help you today?\n\n<!-", "- GOAL_COMPL", "ETE -->\n"],
  mention: ["Antigravity ends a goal with <!-- GOAL", "_COMPLETE --> and then", " stops."],
  only: ["<!-- GOAL_CANCELLED -->"],
};
let sessions = 0;
let replies = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.21" },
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
    logEntry({ event: "prompt", sessionId, text });
    for (const chunk of REPLIES[text] ?? ["I do not know this prompt."]) peer.say(sessionId, chunk);
    replies += 1;
    peer.reply(request, {
      stopReason: "end_turn",
      usage: { inputTokens: replies, outputTokens: 1, totalTokens: replies + 1 },
    });
  },
});
