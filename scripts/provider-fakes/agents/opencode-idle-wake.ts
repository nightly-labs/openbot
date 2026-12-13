import { existsSync } from "node:fs";
import { join } from "node:path";
import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const control = process.env.FAKE_CONTROL ?? "";
const flag = (name: string) => existsSync(join(control, name));

if (process.argv.includes("--version")) {
  process.stdout.write("2.4.5\n");
  process.exit(0);
}
logEntry({ event: "start", pid: process.pid });

const setup = (sessionId: string | undefined) => ({
  sessionId,
  models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
});
const promptText = (request: AcpRequest) => (request.params.prompt ?? []).map((part) => part.text ?? "").join(" ");

function afterHold(answer: () => void): void {
  if (!flag("hold")) {
    answer();
    return;
  }
  const timer = setInterval(() => {
    if (!flag("go")) return;
    clearInterval(timer);
    answer();
  }, 20);
}

let sessions = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    afterHold(() => {
      if (flag("fail")) {
        logEntry({ event: "start-failed", pid: process.pid });
        peer.fail(request, { code: -32000, message: "OpenCode could not open its database." });
        return;
      }
      logEntry({ event: "ready", pid: process.pid });
      peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] });
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, setup(`s-${process.pid}-${sessions}`));
  },
  "session/load": (request, peer) => peer.reply(request, setup(request.params.sessionId)),
  "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
  "session/prompt": (request, peer) => {
    logEntry({ event: "prompt", pid: process.pid, text: promptText(request).slice(-300) });
    peer.say(request.params.sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
