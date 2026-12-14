import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/beam-free";
const limitFile = join(process.env.FAKE_CONTROL ?? "", "limit.json");

if (process.argv.includes("--version")) {
  process.stdout.write("2.4.5\n");
  process.exit(0);
}

const setup = (sessionId: string | undefined) => ({
  sessionId,
  models: { availableModels: [{ modelId: MODEL, name: "Beam Free" }], currentModelId: MODEL },
});
const promptText = (request: AcpRequest) => (request.params.prompt ?? []).map((part) => part.text ?? "").join(" ");

let sessions = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, setup(`s-${process.pid}-${sessions}`));
  },
  "session/load": (request, peer) => peer.reply(request, setup(request.params.sessionId)),
  "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
  "session/prompt": (request, peer) => {
    const text = promptText(request).slice(-300);
    if (existsSync(limitFile)) {
      const data = JSON.parse(readFileSync(limitFile, "utf8"));
      logEntry({ event: "limited", text });
      peer.fail(request, {
        code: -32603,
        message: "Internal error: Rate limit exceeded. Please try again later.",
        data,
      });
      return;
    }
    logEntry({ event: "answered", text });
    peer.say(request.params.sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
