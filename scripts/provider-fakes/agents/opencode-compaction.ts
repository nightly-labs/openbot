import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const WINDOW_TOKENS = 200_000;
const FULL_TOKENS = 180_000;
const COMPACTED_TOKENS = 20_000;

if (process.argv.includes("--version")) {
  process.stdout.write("2.4.5\n");
  process.exit(0);
}

const setup = (sessionId: string | undefined) => ({
  sessionId,
  models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
});
const failing = new Set<string>();
let sessions = 0;
let compactions = 0;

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
    const blocks = request.params.prompt ?? [];
    const first = blocks[0]?.text ?? "";
    if (first.startsWith("/compact")) {
      compactions += 1;
      const failed = failing.has(sessionId);
      logEntry({ event: "compact", sessionId, blocks: blocks.length, text: first, failed });
      peer.update(sessionId, {
        sessionUpdate: "session_info_update",
        _meta: {
          "opencode/compaction": {
            status: failed ? "failed" : "completed",
            messageId: `msg-compaction-${compactions}`,
            reason: "manual",
            ...(failed ? { error: { type: "compaction.failed", message: "The summary failed." } } : {}),
          },
        },
      });
      if (!failed)
        peer.update(sessionId, { sessionUpdate: "usage_update", used: COMPACTED_TOKENS, size: WINDOW_TOKENS });
      peer.reply(request, { stopReason: "end_turn" });
      return;
    }
    const text = blocks.map((block) => block.text ?? "").join(" ");
    if (text.includes("Fail first.")) failing.add(sessionId);
    logEntry({ event: "prompt", sessionId, text: text.slice(-120) });
    peer.say(sessionId, "Done.");
    peer.update(sessionId, { sessionUpdate: "usage_update", used: FULL_TOKENS, size: WINDOW_TOKENS });
    peer.reply(request, { stopReason: "end_turn" });
  },
});
