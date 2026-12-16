import { existsSync, readFileSync } from "node:fs";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.92\n");
  process.exit(0);
}
const MODELS = [
  { modelId: "grok-4.5", name: "Grok 4.5" },
  { modelId: "grok-4.6", name: "Grok 4.6" },
];
const hangs = () =>
  existsSync(process.env.FAKE_CONTROL ?? "") && readFileSync(process.env.FAKE_CONTROL ?? "", "utf8").includes("hang");
let count = 0;
const setup = (request: AcpRequest, peer: AcpPeer, sessionId: string) => {
  logEntry({ event: request.method, sessionId });
  peer.reply(request, { sessionId, models: { availableModels: MODELS, currentModelId: "grok-4.5" } });
};
const settings = (request: AcpRequest, peer: AcpPeer) => {
  logEntry({ event: request.method, hang: hangs() });
  if (hangs()) return;
  peer.reply(request, {});
};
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
    setup(request, peer, `grok-${process.pid}-${count}`);
  },
  "session/load": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/resume": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/set_model": settings,
  "session/set_config_option": settings,
  "session/prompt": (request, peer) => {
    logEntry({ event: "prompt", sessionId: request.params.sessionId ?? "" });
    peer.say(request.params.sessionId ?? "", "grok ok");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
