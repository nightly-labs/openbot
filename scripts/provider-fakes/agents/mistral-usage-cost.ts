import { serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("3.2.4\n");
  process.exit(0);
}

const RATES = { input: 0.7, cached: 0.07, output: 2.1 };
const MODELS = [
  { value: "mistral-large-4-0", name: "Mistral Large 4", description: "mistral-large-4-0" },
  { value: "local-unpriced", name: "Local model", description: "local-unpriced" },
];

interface SessionStats {
  model: string;
  prompt: number;
  cached: number;
  completion: number;
}

const sessions = new Map<string, SessionStats>();
let count = 0;

const configOptions = (model: string) => [
  { id: "model", name: "Model", category: "model", type: "select", currentValue: model, options: MODELS },
];

function sessionCost(stats: SessionStats): number {
  if (stats.model !== "mistral-large-4-0") return 0;
  return (
    ((stats.prompt - stats.cached) * RATES.input + stats.cached * RATES.cached + stats.completion * RATES.output) /
    1_000_000
  );
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "@mistralai/mistral-vibe", version: "3.2.4" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {}, close: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `vibe-${process.pid}-${count}`;
    sessions.set(sessionId, { model: "mistral-large-4-0", prompt: 0, cached: 0, completion: 0 });
    peer.reply(request, { sessionId, configOptions: configOptions("mistral-large-4-0") });
  },
  "session/set_config_option": (request, peer) => {
    const stats = sessions.get(request.params.sessionId ?? "");
    if (stats && request.params.configId === "model" && request.params.value) stats.model = request.params.value;
    peer.reply(request, { configOptions: configOptions(stats?.model ?? "mistral-large-4-0") });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const stats = sessions.get(sessionId);
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const sent = /SEND in=(\d+) cached=(\d+) out=(\d+)/u.exec(text);
    if (!stats || !sent) {
      peer.fail(request, { code: -32602, message: "The fake needs a SEND line." });
      return;
    }
    const [input, cached, output] = [Number(sent[1]), Number(sent[2]), Number(sent[3])];
    stats.prompt += input;
    stats.cached += cached;
    stats.completion += output;
    peer.say(sessionId, "Done.");
    const cost = sessionCost(stats);
    peer.update(sessionId, {
      sessionUpdate: "usage_update",
      used: input + output,
      size: 1_048_576,
      ...(cost > 0 ? { cost: { amount: cost, currency: "USD" } } : {}),
    });
    peer.reply(request, {
      stopReason: "end_turn",
      usage: {
        inputTokens: input,
        outputTokens: output,
        totalTokens: input + output,
        ...(cached > 0 ? { cachedReadTokens: cached } : {}),
      },
    });
  },
});
