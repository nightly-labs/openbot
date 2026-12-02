import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const EMPTY_REPLY =
  "scripted didn't produce a reply this time, even after retries. Send `continue` to try again, or switch models with /model.";
const NOTICES: Readonly<Record<string, string>> = {
  NOTICE: `⚠️ No reply: ${EMPTY_REPLY}`,
  GERMAN:
    "⚠️ Keine Antwort: scripted hat diesmal auch nach mehreren Versuchen keine Antwort erzeugt. Senden Sie `continue`, um es erneut zu versuchen, oder wechseln Sie das Modell mit /model.",
  PREFIXLESS: `⚠️ ${EMPTY_REPLY}`,
};
const PARTIAL_ANSWER = "The release notes";

let sessions = 0;
serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "hermes", version: "0.23.3" },
        agentCapabilities: { loadSession: true },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      peer.reply(request, {
        sessionId: `s-${process.pid}-${sessions}`,
        models: { availableModels: [{ modelId: "scripted", name: "Scripted" }], currentModelId: "scripted" },
      });
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId;
      const words = (request.params.prompt ?? [])
        .filter((block) => block.type === "text")
        .map((block) => block.text ?? "")
        .join(" ")
        .split(/\s+/u);
      if (words.includes("TOOL")) {
        const toolCallId = `call-${Date.now()}`;
        peer.update(sessionId, {
          sessionUpdate: "tool_call",
          toolCallId,
          title: "send_message",
          kind: "other",
          status: "in_progress",
        });
        peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
      }
      if (words.includes("PARTIAL")) {
        peer.say(sessionId, PARTIAL_ANSWER);
        peer.say(sessionId, `\n\n${NOTICES.NOTICE}`);
      }
      const notice = words.map((word) => NOTICES[word]).find(Boolean);
      if (notice) peer.say(sessionId, notice);
      if (words.includes("ANSWER")) peer.say(sessionId, "Done.");
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  { onRequest: (request) => logEntry({ method: request.method }) },
);
