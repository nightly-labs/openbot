import { logEntry, serveFakeAcpAgent } from "../acp-agent";

let sessions = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "relay", version: "1.0.0" },
      agentCapabilities: { loadSession: true },
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, {
      sessionId: `s-${process.pid}-${sessions}`,
      models: { availableModels: [{ modelId: "relay", name: "Relay" }], currentModelId: "relay" },
    });
  },
  "session/load": (request, peer) => peer.reply(request, {}),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId;
    const text = (request.params.prompt ?? [])
      .filter((block) => block.type === "text")
      .map((block) => block.text ?? "")
      .join(" ");
    logEntry({ method: "session/prompt", text });
    if (text.includes("DISPATCH"))
      peer.update(sessionId, {
        sessionUpdate: "plan",
        entries: [{ content: "Wait for the webhook result", priority: "medium", status: "in_progress" }],
      });
    if (text.includes("ANSWER")) peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
