import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2.2.5\n");
  process.exit(0);
}

const MODELS = (process.env.FAKE_MODELS ?? "").split(",").filter(Boolean);
const LIMITED = process.env.FAKE_LIMITED_MODEL ?? "";
const LISTED = MODELS.map((modelId) => ({ modelId, name: modelId }));
const models = new Map<string, string>();
const held = new Map<string, { request: AcpRequest; peer: AcpPeer }>();
let count = 0;

function setup(sessionId: string) {
  const model = models.get(sessionId) ?? MODELS[0] ?? "";
  models.set(sessionId, model);
  return { sessionId, models: { availableModels: LISTED, currentModelId: model } };
}

function rateLimitRetry(peer: AcpPeer, sessionId: string, waitMs: number): void {
  peer.update(sessionId, {
    sessionUpdate: "session_info_update",
    _meta: {
      "opencode/retry": {
        attempt: 2,
        nextRetryAt: new Date(Date.now() + waitMs).toISOString(),
        error: { type: "provider.rate-limit", message: "Rate limit exceeded", status: 429 },
      },
    },
  });
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
    "session/new": (request, peer) => {
      count += 1;
      peer.reply(request, setup(`ses-${process.pid}-${count}`));
    },
    "session/load": (request, peer) => peer.reply(request, setup(request.params.sessionId ?? "")),
    "session/resume": (request, peer) => peer.reply(request, setup(request.params.sessionId ?? "")),
    "session/set_model": (request, peer) => {
      models.set(request.params.sessionId ?? "", request.params.modelId ?? "");
      peer.reply(request, {});
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const model = models.get(sessionId) ?? "";
      const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
      const limited = model === LIMITED && /RATE-LIMIT-(?:HOLD|ONCE)/u.test(text);
      logEntry({ event: "prompt", sessionId, model, limited });
      if (limited && text.includes("RATE-LIMIT-HOLD")) {
        held.set(sessionId, { request, peer });
        rateLimitRetry(peer, sessionId, 120_000);
        return;
      }
      if (limited) {
        rateLimitRetry(peer, sessionId, 1_000);
        setTimeout(() => {
          peer.update(sessionId, { sessionUpdate: "session_info_update", _meta: { "opencode/retry": null } });
          peer.say(sessionId, "Done after the wait.");
          peer.reply(request, { stopReason: "end_turn" });
        }, 1_500);
        return;
      }
      peer.say(sessionId, "Done.");
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      const sessionId = params.sessionId ?? "";
      const prompt = held.get(sessionId);
      held.delete(sessionId);
      logEntry({ event: "cancel", sessionId, held: prompt !== undefined });
      prompt?.peer.reply(prompt.request, { stopReason: "cancelled" });
    },
  },
);
