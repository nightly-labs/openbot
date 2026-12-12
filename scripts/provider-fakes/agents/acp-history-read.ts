import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const LOAD_DELAY_MS = Number(process.env.LOAD_DELAY_MS ?? 0);
const INIT_DELAY_MS = Number(process.env.INIT_DELAY_MS ?? 0);
const VERSION = process.env.AGENT_VERSION ?? "0.23.5";
const MODELS = { availableModels: [{ modelId: "scripted", name: "Scripted" }], currentModelId: "scripted" };
const MODES = { availableModes: [], currentModeId: "default" };

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      setTimeout(
        () =>
          peer.reply(request, {
            protocolVersion: 1,
            agentInfo: { name: "hermes", version: VERSION },
            agentCapabilities: { loadSession: true },
          }),
        INIT_DELAY_MS,
      ),
    "session/new": (request, peer) => peer.reply(request, { sessionId: "history-read", models: MODELS, modes: MODES }),
    "session/load": (request, peer) => {
      const sessionId = request.params.sessionId;
      peer.update(sessionId, { sessionUpdate: "user_message_chunk", content: { type: "text", text: "old question" } });
      peer.say(sessionId, "old answer");
      setTimeout(() => {
        logEntry({ method: "session/load answered", at: Date.now() });
        peer.reply(request, { models: MODELS, modes: MODES });
      }, LOAD_DELAY_MS);
    },
    "session/prompt": (request, peer) => {
      peer.say(request.params.sessionId, "LIVE ANSWER");
      setTimeout(() => peer.reply(request, { stopReason: "end_turn" }), 100);
    },
  },
  { onRequest: (request) => logEntry({ method: request.method, at: Date.now() }) },
);
