import { type AcpHandler, logEntry, serveFakeAcpAgent } from "../acp-agent";

let sessions = 0;
let activeSession: string | null = null;

const inActiveSession =
  (handler: AcpHandler): AcpHandler =>
  (request, peer) => {
    if (request.params.sessionId === activeSession) handler(request, peer);
    else peer.fail(request, { code: -32602, message: "Session is not active" });
  };

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "fx", version: "0.0.21" },
        agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {}, close: {} } },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      activeSession = `s-${process.pid}-${sessions}`;
      peer.reply(request, { sessionId: activeSession });
    },
    "session/resume": (request, peer) => {
      if (process.env.FAKE_LOST_SESSIONS) {
        peer.fail(request, { code: -32602, message: "Session not found" });
        return;
      }
      activeSession = request.params.sessionId ?? null;
      peer.reply(request, {});
    },
    "session/prompt": inActiveSession((request, peer) => {
      peer.say(request.params.sessionId, "Done.");
      peer.reply(request, { stopReason: "end_turn" });
    }),
    "session/close": inActiveSession((request, peer) => {
      activeSession = null;
      peer.reply(request, {});
    }),
  },
  {
    onRequest: (request) =>
      logEntry({ pid: process.pid, method: request.method, sessionId: request.params.sessionId ?? null }),
  },
);
