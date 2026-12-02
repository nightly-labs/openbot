import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const configurable = "gemini-4-neon";
const fixed = "gemini-pro-orchestrator-neon";
const path = process.env.FAKE_EFFORT_DISCOVERY;
const byMetadata = path === "metadata";
const unknownEffort = [{ value: "unrecognized" }];

if (process.argv.includes("--version")) {
  process.stdout.write("1.5.11\n");
  process.exit(0);
}

const availableModels = byMetadata
  ? [
      {
        modelId: configurable,
        name: "Gemini 4 (Neon)",
        _meta: { reasoningEffort: "low", reasoningEfforts: ["low", "medium", "high"].map((value) => ({ value })) },
      },
      { modelId: fixed, name: "Orchestrator (Neon)", _meta: { reasoningEfforts: [] } },
    ]
  : [
      { modelId: `${configurable}-low`, name: "Gemini 4 (Neon) Low" },
      {
        modelId: fixed,
        name: "Orchestrator (Neon)",
        ...(path === "malformed" ? { _meta: { reasoningEfforts: unknownEffort } } : {}),
      },
    ];

const thought = (levels: string[], currentValue: string) => ({
  id: "thinking_level",
  name: "Thinking Level",
  type: "select",
  category: "thought_level",
  currentValue,
  options: levels.map((value) => ({ value, name: value })),
});

function configOptions(model: string) {
  if (byMetadata) return [thought(["medium"], "medium")];
  return [
    {
      id: "model",
      name: "Model",
      type: "select",
      category: "model",
      currentValue: model,
      options: [
        { value: configurable, name: "Gemini 4 (Neon)" },
        { value: fixed, name: "Orchestrator (Neon)" },
      ],
    },
    ...(model === configurable && path !== "timeout" ? [thought(["low", "medium", "high"], "low")] : []),
  ];
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.11" },
      agentCapabilities: {},
      authMethods: [],
    }),
  "session/new": (request, peer) =>
    peer.reply(request, {
      sessionId: "neon",
      models: { currentModelId: byMetadata ? configurable : `${configurable}-low`, availableModels },
      configOptions: configOptions(configurable),
    }),
  "session/set_config_option": (request, peer) => {
    const model = request.params.value === fixed ? fixed : configurable;
    logEntry({ event: "probe", model });
    if (path !== "timeout" || model !== fixed) peer.reply(request, { configOptions: configOptions(model) });
  },
});
