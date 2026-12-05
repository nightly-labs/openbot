import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const NEW_SESSION_MODELS = [
  { value: "deepseek-flash", name: "DeepSeek Flash" },
  { value: "minimax-m4", name: "MiniMax-M4" },
];
const LOADED_SESSION_MODELS = NEW_SESSION_MODELS.slice(0, 1);
const current = new Map<string, string>();
let sessions = 0;

function modelOption(sessionId: string, loaded: boolean) {
  return [
    {
      id: "model",
      name: "Model",
      category: "model",
      type: "select",
      currentValue: current.get(sessionId) ?? "deepseek-flash",
      options: loaded ? LOADED_SESSION_MODELS : NEW_SESSION_MODELS,
    },
  ];
}

const loadedSessions = new Set<string>();

function setModel(request: AcpRequest, peer: AcpPeer) {
  const { params } = request;
  const sessionId = params.sessionId ?? "";
  const listed = modelOption(sessionId, loadedSessions.has(sessionId))[0]?.options ?? [];
  if (!listed.some((option) => option.value === params.value))
    return peer.fail(request, { code: -32602, message: `Invalid value ${params.value}` });
  current.set(sessionId, params.value ?? "");
  peer.reply(request, { configOptions: modelOption(sessionId, loadedSessions.has(sessionId)) });
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "fake", title: "Jcode", version: "1.0.0" },
        agentCapabilities: { loadSession: true },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      const sessionId = `s-${process.pid}-${sessions}`;
      peer.reply(request, { sessionId, configOptions: modelOption(sessionId, false) });
    },
    "session/load": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      loadedSessions.add(sessionId);
      peer.reply(request, { configOptions: modelOption(sessionId, true) });
    },
    "session/set_config_option": setModel,
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      peer.say(sessionId, `ran on ${current.get(sessionId) ?? "deepseek-flash"}`);
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onRequest: (request) =>
      logEntry({
        event: "request",
        method: request.method,
        sessionId: request.params.sessionId ?? null,
        model: current.get(request.params.sessionId ?? "") ?? null,
      }),
  },
);
