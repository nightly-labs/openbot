import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.104\n");
  process.exit(0);
}

const MODELS = [{ modelId: "grok-fake", name: "Grok Fake" }];
const REFUSED_REQUEST = {
  code: -32603,
  message: "Internal error",
  data: {
    message: "API error (status 400 Bad Request): invalid-argument: Invalid arguments passed to the model.",
    http_status: 400,
  },
};
const brokenSessions = new Set<string>();
let count = 0;
let tools = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.104" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `grok-${process.pid}-${count}`,
      models: { availableModels: MODELS, currentModelId: "grok-fake" },
    });
  },
  "session/load": (request, peer) =>
    peer.reply(request, { models: { availableModels: MODELS, currentModelId: "grok-fake" } }),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const handoff = text.includes("PELICAN");
    if (text.includes("STUBBORN_IMAGE")) brokenSessions.add(sessionId);
    if (text.includes("BROKEN_IMAGE") && !handoff) brokenSessions.add(sessionId);
    const refused = brokenSessions.has(sessionId);
    const tool = refused && text.includes("TOOL_STEP") && !handoff;
    logEntry({ event: "prompt", sessionId, refused, tool, handoff });
    if (tool) {
      tools += 1;
      const toolCallId = `read-${tools}`;
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId,
        title: "read_file screenshot.png",
        kind: "read",
        status: "in_progress",
      });
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
    }
    if (refused) {
      peer.fail(request, REFUSED_REQUEST);
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
