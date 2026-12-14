import { serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("3.2.1\n");
  process.exit(0);
}

const GLM = "GLM 5.3 Flash (Mistral Hosted)";
const MODELS = [
  { value: "mistral-medium-latest", name: "Mistral Medium", description: "mistral-medium-latest" },
  { value: "glm-5.3-flash", name: GLM, description: "glm-5.3-flash" },
  { value: "zai-glm-5-3-flash", name: ` ${GLM} `, description: "zai-glm-5-3-flash" },
  { value: "glm-5.3-flash", name: GLM, description: "glm-5.3-flash" },
  { value: "glm-flash-copy", name: `${GLM} (glm-flash-copy-2)`, description: "glm-flash-copy" },
  { value: "glm-flash-copy-2", name: GLM, description: "glm-flash-copy-2" },
];

let current = "mistral-medium-latest";
let count = 0;

const configOptions = () => [
  { id: "model", name: "Model", category: "model", type: "select", currentValue: current, options: MODELS },
  {
    id: "thinking",
    name: "Thinking",
    category: "thought_level",
    type: "select",
    currentValue: "off",
    options: [
      { value: "off", name: "Off" },
      { value: "high", name: "High" },
    ],
  },
];

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "@mistralai/mistral-vibe", version: "3.2.1" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {}, close: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, { sessionId: `vibe-${process.pid}-${count}`, configOptions: configOptions() });
  },
  "session/set_config_option": (request, peer) => {
    if (request.params.configId === "model") current = request.params.value ?? current;
    peer.reply(request, { configOptions: configOptions() });
  },
  "session/prompt": (request, peer) => peer.reply(request, { stopReason: "end_turn" }),
});
