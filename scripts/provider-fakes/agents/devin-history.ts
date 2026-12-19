import { serveFakeAcpAgent } from "../acp-agent";

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/load": (request, peer) => {
    const { sessionId } = request.params;
    const thought = (text: string) =>
      peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text } });
    const tool = (index: number) =>
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: `tool-${index}`,
        title: "Read",
        status: "completed",
      });
    const parts = (process.env.FAKE_PARTS ?? "A,B,C").split(",");
    for (const [index, part] of parts.entries()) {
      thought(part);
      tool(index);
    }
    for (let index = parts.length; index < 650; index++) tool(index);
    peer.update(sessionId, { sessionUpdate: "user_message_chunk", content: { type: "text", text: "Next" } });
    for (let index = 0; index < 32; index++) {
      thought("X".repeat(8192));
      tool(index);
    }
    peer.reply(request, { models: { availableModels: [{ modelId: "fake", name: "Fake" }], currentModelId: "fake" } });
  },
});
