import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const ADMIN_LIMIT =
  "You've reached your individual weekly usage limit set by your administrator. It resets in 155h9m0s. Contact your administrator if you need a higher limit.";
const QUOTED_LIMIT = `The log says: ${ADMIN_LIMIT}`;

let sessions = 0;
serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "gemini", version: "0.40.0" },
        agentCapabilities: { loadSession: true },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      peer.reply(request, {
        sessionId: `s-${process.pid}-${sessions}`,
        models: { availableModels: [{ modelId: "gemini-pro", name: "Gemini Pro" }], currentModelId: "gemini-pro" },
      });
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId;
      const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join(" ");
      if (text.includes("LIMIT")) peer.say(sessionId, ADMIN_LIMIT);
      else if (text.includes("QUOTE")) peer.say(sessionId, QUOTED_LIMIT);
      else peer.say(sessionId, "Done.");
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  { onRequest: (request) => logEntry({ method: request.method }) },
);
