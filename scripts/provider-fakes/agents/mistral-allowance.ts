import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("vibe-acp 3.2.3\n");
  process.exit(0);
}

const SPENT = new Set((process.env.FAKE_SPENT_MODELS ?? "").split(",").filter(Boolean));
const MODELS = (process.env.FAKE_MODELS ?? "").split(",").filter(Boolean);
const LISTED = MODELS.map((modelId) => ({ modelId, name: modelId }));
const RESET_AT = "2027-01-01T00:00:00+00:00";
const models = new Map<string, string>();
let count = 0;

function allowanceError(model: string, withReset: boolean) {
  const data: Record<string, string> = { provider: "mistral", model, reason: "usage_limit" };
  if (withReset) data.resetAt = RESET_AT;
  const message = withReset
    ? "You're out of Vibe allowance. It resets on January 1, 2027."
    : "You're out of Vibe allowance.";
  return { code: -31001, message, data };
}

function modelState(model: string) {
  return { availableModels: LISTED, currentModelId: model };
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, fork: {}, close: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `vibe-${process.pid}-${count}`;
    const model = MODELS[0] ?? "";
    models.set(sessionId, model);
    peer.reply(request, { sessionId, models: modelState(model) });
  },
  "session/load": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const model = models.get(sessionId) ?? MODELS[0] ?? "";
    models.set(sessionId, model);
    peer.reply(request, { models: modelState(model) });
  },
  "session/set_model": (request, peer) => {
    models.set(request.params.sessionId ?? "", request.params.modelId ?? "");
    peer.reply(request, {});
  },
  "session/set_config_option": (request, peer) => {
    const { sessionId = "", configId, value = "" } = request.params;
    if (configId === "model") models.set(sessionId, value);
    peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId;
    const model = models.get(sessionId ?? "") ?? "";
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const limited = text.includes("ALLOWANCE-DATED") || text.includes("ALLOWANCE-UNDATED");
    const spent = SPENT.has(model) && limited;
    logEntry({ event: "prompt", sessionId, model, spent, text });
    if (spent) {
      peer.fail(request, allowanceError(model, text.includes("ALLOWANCE-DATED")));
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
