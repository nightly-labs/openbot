import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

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
const stuck = new Map<string, "ignoresCancel" | "finishesOnCancel">();
const hung = new Map<
  string,
  { request: AcpRequest; peer: AcpPeer; messageId: string; mode: "ignoresCancel" | "finishesOnCancel" }
>();
let sessions = 0;
let compactions = 0;

const compactionUpdate = (messageId: string, failed: boolean) => ({
  sessionUpdate: "session_info_update" as const,
  _meta: {
    "opencode/compaction": {
      status: failed ? "failed" : "completed",
      messageId,
      reason: "manual",
      ...(failed ? { error: { type: "compaction.failed", message: "The summary failed." } } : {}),
    },
  },
});

serveFakeAcpAgent(
  {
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
        const mode = stuck.get(sessionId);
        logEntry({ event: "compact", sessionId, blocks: blocks.length, text: first, failed, hangs: mode });
        if (mode) {
          stuck.delete(sessionId);
          hung.set(sessionId, { request, peer, messageId: `msg-compaction-${compactions}`, mode });
          return;
        }
        peer.update(sessionId, compactionUpdate(`msg-compaction-${compactions}`, failed));
        if (!failed)
          peer.update(sessionId, { sessionUpdate: "usage_update", used: COMPACTED_TOKENS, size: WINDOW_TOKENS });
        peer.reply(request, { stopReason: "end_turn" });
        return;
      }
      const text = blocks.map((block) => block.text ?? "").join(" ");
      if (text.includes("Fail first.")) failing.add(sessionId);
      if (text.includes("Hang first.")) stuck.set(sessionId, "ignoresCancel");
      if (text.includes("Finish on stop.")) stuck.set(sessionId, "finishesOnCancel");
      logEntry({ event: "prompt", sessionId, text: text.slice(-120) });
      peer.say(sessionId, "Done.");
      peer.update(sessionId, { sessionUpdate: "usage_update", used: FULL_TOKENS, size: WINDOW_TOKENS });
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      const sessionId = String(params.sessionId ?? "");
      const compaction = hung.get(sessionId);
      logEntry({ event: "cancel", sessionId, hangs: compaction?.mode });
      if (!compaction || compaction.mode === "ignoresCancel") return;
      hung.delete(sessionId);
      compaction.peer.update(sessionId, compactionUpdate(compaction.messageId, false));
      compaction.peer.update(sessionId, { sessionUpdate: "usage_update", used: COMPACTED_TOKENS, size: WINDOW_TOKENS });
      compaction.peer.reply(compaction.request, { stopReason: "cancelled" });
    },
  },
);
