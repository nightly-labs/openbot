import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";

if (process.argv.includes("--version")) {
  process.stdout.write("2.6.1\n");
  process.exit(0);
}

const setup = (sessionId: string | undefined) => ({
  sessionId,
  models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
});
let sessions = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    sessions += 1;
    const sessionId = `s-${process.pid}-${sessions}`;
    logEntry({ event: "session-new", sessionId });
    peer.reply(request, setup(sessionId));
  },
  "session/load": (request, peer) => {
    logEntry({ event: "session-load", sessionId: request.params.sessionId });
    peer.reply(request, setup(request.params.sessionId));
  },
  "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join(" ");
    const fail = text.includes("FAIL") && !text.includes("PELICAN");
    logEntry({ event: "prompt", sessionId, fail, text });
    if (fail) {
      peer.fail(request, {
        code: -32603,
        message:
          "Internal error: internal server error (FileNotFoundError: [Errno 2] No such file or directory: '/tmp/strata-vision-x/cache.sve')",
        data: { errorName: "provider.internal" },
      });
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
