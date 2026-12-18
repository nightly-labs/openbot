import { serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const TOKENS = [
  "B",
  "aca",
  " gambar",
  ".",
  " G",
  "ambar",
  ":",
  " tabel",
  " R",
  "enc",
  "ana",
  " (",
  "prot",
  "otype",
  ").",
];

let count = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `s-${process.pid}-${count}`,
      models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
    });
  },
  "session/prompt": (request, peer) => {
    const { sessionId } = request.params;
    const prompt = request.params.prompt?.map((part) => part.text ?? "").join("") ?? "";
    const message = (messageId: string, text: string) =>
      peer.update(sessionId, { sessionUpdate: "agent_message_chunk", messageId, content: { type: "text", text } });
    const thought = (messageId: string, text: string) =>
      peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", messageId, content: { type: "text", text } });
    const short = /short-reply (\S+) (\S+)/u.exec(prompt);
    if (short) {
      if (short[1] === "plan")
        peer.update(sessionId, {
          sessionUpdate: "plan",
          entries: [{ content: "Check", status: "completed", priority: "low" }],
        });
      if (short[1] === "tool")
        peer.update(sessionId, {
          sessionUpdate: "tool_call",
          toolCallId: "t-short",
          title: "read",
          status: "completed",
        });
      if (short[1] !== "plain" && short[1] !== "usage") thought("m-short:reasoning:0", "Thinking.");
      for (const token of short[2] ?? "") message("m-short", token);
      if (short[1] === "usage") {
        peer.reply(request, {
          stopReason: "end_turn",
          usage: { inputTokens: 10, outputTokens: 6, thoughtTokens: 5, totalTokens: 16 },
        });
        return;
      }
    } else if (prompt.includes("parts")) {
      for (const text of ["**Step", " one**"]) thought("m-parts:reasoning:0", text);
      thought("m-parts:reasoning:1", "**Step two**");
      thought("m-parts:reasoning:2", "\n\n**Step three**");
      message("m-parts", "Done.");
    } else if (prompt.includes("tagged")) {
      for (const text of ["\n<thi", "nking>Plan the", " reply.</thin", "king>\n", "\nClean answer."])
        message("m-tagged", text);
    } else if (prompt.includes("messages")) {
      for (const text of ["<think>First plan.</think>", "First part."]) message("m-first", text);
      for (const text of ["<think>Second", " plan.</think>\n\nSecond part."]) message("m-second", text);
    } else if (prompt.includes("unclosed")) {
      for (const text of ["<think>Never", " closed."]) message("m-unclosed", text);
    } else if (prompt.includes("mention")) {
      for (const text of ["Use the <think> tag ", "like this.", " <thinker> stays."]) message("m-mention", text);
    } else if (prompt.includes("tool first")) {
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: "t-first",
        title: "read",
        kind: "read",
        status: "completed",
      });
      message("m-tool", "<think>The file is read.</think>Answer after the tool.");
    } else if (prompt.includes("dropped")) {
      message("m-dropped", "I will check the logs.");
      peer.update(sessionId, {
        sessionUpdate: "session_info_update",
        _meta: { "opencode/retry": { attempt: 1, error: { message: "ECONNRESET" } } },
      });
    } else if (prompt.includes("reconnected")) {
      message("m-cut", "Yes, I am working normally.");
      peer.update(sessionId, {
        sessionUpdate: "session_info_update",
        _meta: { "opencode/retry": { attempt: 1, error: { message: "ECONNRESET" } } },
      });
      message("m-again", "Yes, I work normally.");
    } else if (prompt.includes("retried")) {
      message("m-retry-1", "<think>Partial");
      peer.update(sessionId, {
        sessionUpdate: "session_info_update",
        _meta: { "opencode/retry": { attempt: 1, error: { message: "The provider failed." } } },
      });
      message("m-retry-2", "<think>Plan.</think>Full answer.");
    } else if (prompt.includes("broken")) {
      message("m-broken", "<think>Partial");
      message("m-broken", "API Error: The stream ended. The response above may be incomplete.");
      message("m-broken", "<think>Plan.</think>Full answer.");
    } else if (prompt.includes("harness")) {
      peer.say(sessionId, "Partial ans");
      peer.say(sessionId, "API Error: The stream ended. The response above may be incomplete.");
      peer.say(sessionId, "Full answer.");
    } else {
      for (const [index, token] of TOKENS.entries()) {
        peer.say(sessionId, token);
        if (index % 3 === 0)
          peer.update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "hmm" } });
      }
    }
    peer.reply(request, { stopReason: "end_turn" });
  },
});
