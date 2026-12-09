import { type AcpHandler, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [
  { value: "fast", name: "Fast" },
  { value: "deep", name: "Deep" },
];
const mode = process.env.FAKE_MODE ?? "classic";

let current = "fast";
let sessions = 0;

const configOptions = () => [
  { id: "model", name: "Model", category: "model", type: "select", currentValue: current, options: MODELS },
];

const session: AcpHandler = (request, peer) => {
  const types = (request.params.mcpServers ?? []).map((server) => server.type ?? "none");
  const refused = (mode === "typed" && types.includes("none")) || (mode === "refusing" && types.length > 0);
  logEntry({ method: request.method, types, refused });
  if (refused) {
    peer.fail(request, { code: -32602, message: "NewSessionRequest/mcpServers/0 must have required property 'type'" });
    return;
  }
  sessions += 1;
  peer.reply(request, {
    sessionId: request.params.sessionId ?? `s-${process.pid}-${sessions}`,
    configOptions: configOptions(),
  });
};

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "fake", title: `typed-requests-${mode}`, version: "1.0.0" },
      agentCapabilities: { loadSession: true },
    }),
  "session/new": session,
  "session/load": session,
  "session/set_config_option": (request, peer) => {
    const type = request.params.type ?? "none";
    const refused = mode === "typed" && type !== "id";
    logEntry({ method: request.method, type, value: request.params.value, refused });
    if (refused) {
      peer.fail(request, { code: -32602, message: "SetSessionConfigOptionRequest must have required property 'type'" });
      return;
    }
    current = request.params.value ?? current;
    peer.reply(request, { configOptions: configOptions() });
  },
  "session/prompt": (request, peer) => {
    peer.say(request.params.sessionId, "OK");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
