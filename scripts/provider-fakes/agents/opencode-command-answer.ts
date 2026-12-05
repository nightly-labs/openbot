import { serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const COMMANDS = [
  { name: "review", description: "review changes" },
  { name: "compact", description: "Compact the session" },
];

let count = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `s-${process.pid}-${count}`;
    peer.reply(request, {
      sessionId,
      models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
    });
    peer.update(sessionId, { sessionUpdate: "available_commands_update", availableCommands: COMMANDS });
  },
  "session/prompt": (request, peer) => {
    const { sessionId } = request.params;
    const prompt = request.params.prompt?.map((part) => part.text ?? "").join("") ?? "";
    if (!prompt.startsWith("/")) peer.say(sessionId, "Plain answer.");
    else if (prompt.includes("reasoning"))
      peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "Plan." } });
    peer.reply(request, { stopReason: "end_turn" });
  },
});
