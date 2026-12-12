import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.92\n");
  process.exit(0);
}

const LIMITED_MODEL = "grok-4.7";
const MODELS = [
  { modelId: LIMITED_MODEL, name: "Grok 4.7" },
  { modelId: "grok-4.6", name: "Grok 4.6" },
];
const FAILURES: Readonly<Record<string, string>> = {
  "LIMIT-NOW": "Grok 4.7 usage limit reached. Try again later.",
  "BALANCE-NOW": "Your credit balance is too low to use Grok 4.7.",
};
const models = new Map<string, string>();
let count = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.92" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `grok-${process.pid}-${count}`;
    models.set(sessionId, LIMITED_MODEL);
    peer.reply(request, { sessionId, models: { availableModels: MODELS, currentModelId: LIMITED_MODEL } });
  },
  "session/load": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const model = models.get(sessionId) ?? LIMITED_MODEL;
    peer.reply(request, { models: { availableModels: MODELS, currentModelId: model } });
  },
  "session/set_model": (request, peer) => {
    models.set(request.params.sessionId ?? "", request.params.modelId ?? "");
    peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const model = models.get(sessionId) ?? LIMITED_MODEL;
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const failure =
      model === LIMITED_MODEL ? Object.entries(FAILURES).find(([marker]) => text.includes(marker))?.[1] : undefined;
    logEntry({ event: "prompt", sessionId, model, failure: failure ?? null });
    if (failure) {
      peer.fail(request, { code: -32603, message: "Internal error", data: failure });
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
