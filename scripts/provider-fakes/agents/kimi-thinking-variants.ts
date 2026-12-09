import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("kimi, version 1.52.0\n");
  process.exit(0);
}

const AVAILABLE_MODELS = [
  { modelId: "kimi-code/k3.1-pro", name: "k3.1-pro" },
  { modelId: "kimi-code/k3.1-pro,thinking", name: "k3.1-pro (thinking)" },
  { modelId: "kimi-code/k3.1-pro-highspeed", name: "k3.1-pro-highspeed" },
  { modelId: "kimi-code/k3.1-pro-highspeed,thinking", name: "k3.1-pro-highspeed (thinking)" },
  { modelId: "kimi-code/kimi-thinking-preview,thinking", name: "kimi-thinking-preview" },
  { modelId: "kimi-code/k2.7-turbo", name: "k2.7-turbo" },
];

let sessions = 0;

function setup(request: AcpRequest, peer: AcpPeer, sessionId: string): void {
  logEntry({ event: "setup", method: request.method, sessionId });
  peer.reply(request, {
    sessionId,
    models: { availableModels: AVAILABLE_MODELS, currentModelId: "kimi-code/k3.1-pro" },
  });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Kimi Code CLI", version: "1.52.0" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    setup(request, peer, `kimi-${process.pid}-${sessions}`);
  },
  "session/load": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
});
