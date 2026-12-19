import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2.2.5\n");
  process.exit(0);
}

interface Failure {
  errorName?: string;
  message: string;
}

const MODELS = (process.env.FAKE_MODELS ?? "").split(",").filter(Boolean);
const LISTED = MODELS.map((modelId) => ({ modelId, name: modelId }));
const FAILURES: Record<string, Failure> = JSON.parse(process.env.FAKE_FAILURES ?? "{}");
const models = new Map<string, string>();
let count = 0;

function configOptions(model: string) {
  return [
    {
      id: "model",
      name: "Model",
      category: "model",
      type: "select",
      currentValue: model,
      options: LISTED.map((entry) => ({ value: entry.modelId, name: entry.name })),
    },
  ];
}

function session(sessionId: string) {
  const model = models.get(sessionId) ?? MODELS[0] ?? "";
  models.set(sessionId, model);
  return { configOptions: configOptions(model), models: { availableModels: LISTED, currentModelId: model } };
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `opencode-${process.pid}-${count}`;
    peer.reply(request, { sessionId, ...session(sessionId) });
  },
  "session/resume": (request, peer) => peer.reply(request, session(request.params.sessionId ?? "")),
  "session/load": (request, peer) => peer.reply(request, session(request.params.sessionId ?? "")),
  "session/set_config_option": (request, peer) => {
    const { sessionId = "", configId, value = "" } = request.params;
    if (configId === "model") models.set(sessionId, value);
    peer.reply(request, { configOptions: configOptions(models.get(sessionId) ?? "") });
  },
  "session/set_model": (request, peer) => {
    models.set(request.params.sessionId ?? "", request.params.modelId ?? "");
    peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId;
    const model = models.get(sessionId ?? "") ?? "";
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const failure = text.includes("LIMIT-NOW") ? FAILURES[model] : undefined;
    logEntry({ event: "prompt", sessionId, model, spent: failure !== undefined });
    if (failure) {
      peer.fail(request, {
        code: -32603,
        message: `Internal error: ${failure.message}`,
        data: { ...(failure.errorName ? { errorName: failure.errorName } : {}), service: "session" },
      });
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
