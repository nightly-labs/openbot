import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [
  { value: "composer-2.5", name: "Composer 2.5" },
  { value: "deepseek-v4", name: "DeepSeek" },
] as const;

type ModelId = (typeof MODELS)[number]["value"];

const REASONING: Record<ModelId, readonly string[]> = {
  "composer-2.5": ["medium"],
  "deepseek-v4": ["low", "medium", "high", "xhigh"],
};

const CONTEXTS = ["128k", "256k"] as const;

let model: ModelId = "composer-2.5";
let fast = false;
let reasoning = "medium";
let context: (typeof CONTEXTS)[number] = "128k";
let count = 0;

const isModelId = (value: string): value is ModelId => MODELS.some((entry) => entry.value === value);

const isContext = (value: string): value is (typeof CONTEXTS)[number] => CONTEXTS.some((entry) => entry === value);

const configOptions = (withReasoning: boolean) => [
  {
    id: "model",
    name: "Model",
    category: "model",
    type: "select",
    currentValue: model,
    options: MODELS.map((entry) => ({ value: entry.value, name: entry.name })),
  },
  {
    id: "context",
    name: "Context",
    category: "session",
    type: "select",
    currentValue: context,
    options: CONTEXTS.map((value) => ({ value, name: value })),
  },
  {
    id: "fast",
    name: "Fast",
    category: "mode",
    type: "boolean",
    currentValue: fast,
  },
  ...(withReasoning
    ? [
        {
          id: "reasoning",
          name: "Reasoning",
          category: "session",
          type: "select",
          currentValue: reasoning,
          options: REASONING[model].map((value) => ({ value, name: value })),
        },
      ]
    : []),
];

function optionValue(params: { value?: string | boolean }): string {
  if (typeof params.value === "boolean") return params.value ? "true" : "false";
  return params.value ?? "";
}

function delayMs(name: string): number {
  const value = Number(process.env[name] ?? "0");
  return Number.isFinite(value) && value > 0 ? value : 0;
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `s-${process.pid}-${count}`,
      configOptions: configOptions(false),
      models: {
        availableModels: MODELS.map((entry) => ({ modelId: entry.value, name: entry.name })),
        currentModelId: model,
      },
    });
  },
  "session/set_config_option": (request, peer) => {
    const configId = request.params.configId ?? "";
    const value = optionValue(request.params);
    logEntry({ method: request.method, configId, value });
    if (configId === "model" && isModelId(value) && value !== model) {
      model = value;
      reasoning = "medium";
    } else if (configId === "context" && isContext(value)) {
      context = value;
    } else if (configId === "fast") {
      fast = value === "true";
    } else if (configId === "reasoning" && REASONING[model].includes(value)) {
      reasoning = value;
    }
    const answer = () => peer.reply(request, { configOptions: configOptions(true) });
    const wait = configId === "model" ? delayMs("FAKE_MODEL_SET_DELAY_MS") : 0;
    if (wait > 0) setTimeout(answer, wait);
    else answer();
  },
  "session/prompt": (request, peer) => {
    const answer = () => {
      logEntry({
        method: request.method,
        sessionId: request.params.sessionId,
        model,
        reasoning,
        fast,
        context,
      });
      peer.say(request.params.sessionId, `Model: ${model} Reasoning: ${reasoning} Fast: ${fast} Context: ${context}`);
      peer.reply(request, { stopReason: "end_turn" });
    };
    const wait = delayMs("FAKE_PROMPT_DELAY_MS");
    if (wait > 0) setTimeout(answer, wait);
    else answer();
  },
});
