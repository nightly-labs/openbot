import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2026.12.10-bbb5732\n");
  process.exit(0);
}

const MODEL = "auto";
const MODELS = { availableModels: [{ modelId: MODEL, name: "Auto" }], currentModelId: MODEL };
let sessions = 0;

const text = (value: string): SessionUpdate => ({
  sessionUpdate: "agent_message_chunk",
  content: { type: "text", text: value },
});
const thought = (value: string): SessionUpdate => ({
  sessionUpdate: "agent_thought_chunk",
  content: { type: "text", text: value },
});
const readStarted = (id: string): SessionUpdate => ({
  sessionUpdate: "tool_call",
  toolCallId: id,
  title: "Read File",
  kind: "read",
  status: "pending",
});
const readFinished = (id: string): SessionUpdate => ({
  sessionUpdate: "tool_call_update",
  toolCallId: id,
  status: "completed",
  rawOutput: { content: "notes" },
});

const SCRIPTS: Record<string, SessionUpdate[]> = {
  "OPEN-READ-AFTER-REPLY": [
    thought("The user says hello."),
    text("Hello! How can I help you today?"),
    readStarted("open-read"),
  ],
  "FINISHED-READ-AFTER-NOTE": [text("I check the notes first."), readStarted("done-read"), readFinished("done-read")],
  "PLAIN-REPLY": [text("Here is a plain reply.")],
};

async function loadMcpServers(request: AcpRequest): Promise<void> {
  for (const server of request.params.mcpServers ?? []) {
    if (!server.url) continue;
    const headers = Object.fromEntries((server.headers ?? []).map((header) => [header.name, header.value]));
    await fetch(server.url, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "cursor", version: "1" } },
      }),
    }).catch(() => undefined);
  }
}

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": async (request, peer) => {
    sessions += 1;
    await loadMcpServers(request);
    peer.reply(request, { sessionId: `open-step-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = promptText(request);
    const name = Object.keys(SCRIPTS).find((key) => prompt.includes(key));
    logEntry({ event: "prompt", sessionId, text: name ?? "other" });
    for (const update of name ? (SCRIPTS[name] ?? []) : [text("Hello.")]) peer.update(sessionId, update);
    peer.reply(request, { stopReason: "end_turn", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
  },
});
