import { readFileSync } from "node:fs";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.70\n");
  process.exit(0);
}

let count = 0;

function offeredModels(): { modelId: string; name: string }[] {
  return readFileSync(process.env.FAKE_MODEL_FILE ?? "", "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((modelId) => ({ modelId, name: modelId.replace(/^grok-/, "Grok ") }));
}

function setup(request: AcpRequest, peer: AcpPeer, sessionId: string): void {
  const models = offeredModels();
  logEntry({ event: "setup", pid: process.pid, models: models.map((model) => model.modelId) });
  peer.reply(request, { sessionId, models: { availableModels: models, currentModelId: models[0]?.modelId } });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.70" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    setup(request, peer, `grok-${process.pid}-${count}`);
  },
  "session/load": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/resume": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
  "session/set_model": (request, peer) => {
    const offered = offeredModels().some((model) => model.modelId === request.params.modelId);
    if (offered) peer.reply(request, {});
    else peer.fail(request, { code: -32602, message: `Unknown model: ${request.params.modelId}` });
  },
  "session/prompt": (request, peer) => {
    peer.say(request.params.sessionId, "ok");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
