import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2.1.4\n");
  process.exit(0);
}

const MODEL = "feed/fake";
const MODELS = { availableModels: [{ modelId: MODEL, name: "Feed Fake" }], currentModelId: MODEL };
let sessions = 0;

type Step = SessionUpdate | number;

const text = (value: string): SessionUpdate => ({
  sessionUpdate: "agent_message_chunk",
  content: { type: "text", text: value },
});
const thought = (value: string): SessionUpdate => ({
  sessionUpdate: "agent_thought_chunk",
  content: { type: "text", text: value },
});

const SCRIPTS: Record<string, Step[]> = {
  "THOUGHT-BETWEEN-TEXT": [
    text("The first "),
    10,
    text("half. "),
    10,
    thought("Check the rest."),
    10,
    text("The second "),
    10,
    text("half."),
    150,
  ],
  "NOTES-BETWEEN-TOOLS": [
    text("Password written, clicking Next."),
    20,
    { sessionUpdate: "tool_call", toolCallId: "click-next", title: "click", kind: "other", status: "completed" },
    20,
    text("Password accepted, now at the 2FA page."),
    20,
    { sessionUpdate: "tool_call", toolCallId: "read-page", title: "read", kind: "read", status: "completed" },
    20,
    text("Signed in."),
    150,
  ],
  "THOUGHT-THEN-PLAN": [
    thought("Plan the "),
    10,
    thought("work."),
    10,
    { sessionUpdate: "plan", entries: [{ content: "Read the files", priority: "medium", status: "in_progress" }] },
    150,
    text("Done."),
    150,
  ],
};

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
}

async function play(peer: AcpPeer, request: AcpRequest, sessionId: string, steps: readonly Step[]): Promise<void> {
  for (const step of steps) {
    if (typeof step === "number") await new Promise((done) => setTimeout(done, step));
    else peer.update(sessionId, step);
  }
  peer.reply(request, { stopReason: "end_turn", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "OpenCode", version: "2.1.4" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `feed-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = promptText(request);
    const name = Object.keys(SCRIPTS).find((key) => prompt.includes(key));
    logEntry({ event: "prompt", sessionId, text: name ?? "other" });
    void play(peer, request, sessionId, name ? (SCRIPTS[name] ?? []) : [text("Hello.")]);
  },
});
