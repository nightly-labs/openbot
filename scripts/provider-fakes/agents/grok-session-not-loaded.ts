import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "grok-fake", name: "Grok Fake" }], currentModelId: "grok-fake" };
const resident = new Set<string>();
let count = 0;

const notLoaded = (sessionId: string) => ({
  code: -32602,
  message: "Invalid params",
  data: `unknown session id: session ${sessionId} is not loaded in this process; call session/load or session/resume first`,
});

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.92" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, resume: {}, close: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, { sessionId: `grok-${process.pid}-${count}`, models: MODELS });
  },
  "session/close": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    resident.delete(sessionId);
    logEntry({ event: "close", sessionId });
    peer.reply(request, {});
  },
  "session/resume": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    resident.add(sessionId);
    logEntry({ event: "resume", sessionId });
    peer.reply(request, { models: MODELS });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const neverLoads = prompt.includes("never loads");
    const loaded = resident.has(sessionId) && !neverLoads;
    logEntry({ event: "prompt", sessionId, loaded });
    if (!loaded) {
      peer.fail(request, notLoaded(sessionId));
      return;
    }
    peer.say(sessionId, "answer after reload");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
