import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
type ToolInput =
  | { readonly Action: string }
  | { readonly Prompt: string; readonly Role: string; readonly TypeName: string };

const sessions = new Map<string, { cwd: string; updatedAt: number }>();
let opened = 0;
let calls = 0;
let replies = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

function runTool(peer: AcpPeer, sessionId: string, title: string, rawInput: ToolInput): void {
  calls += 1;
  const toolCallId = `call_${process.pid}_${calls}`;
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId,
    title,
    kind: "other",
    status: "in_progress",
    rawInput,
  });
  peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, title, status: "completed", rawInput });
}

function startSubagent(peer: AcpPeer, sessionId: string): void {
  runTool(peer, sessionId, "Run invoke_subagent", { Prompt: "Read the files.", Role: "Reader", TypeName: "self" });
}

function stopSubagents(peer: AcpPeer, sessionId: string): void {
  runTool(peer, sessionId, "Run manage_subagents", { Action: "kill_all" });
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.30" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {}, list: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    opened += 1;
    const sessionId = `agy-${process.pid}-${opened}`;
    sessions.set(sessionId, { cwd: request.params.cwd ?? "", updatedAt: Date.now() });
    peer.reply(request, { sessionId, models: MODELS });
  },
  "session/resume": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    if (!sessions.has(sessionId)) sessions.set(sessionId, { cwd: request.params.cwd ?? "", updatedAt: Date.now() });
    peer.reply(request, { models: MODELS });
  },
  "session/list": (request, peer) => {
    const listed = [...sessions.entries()]
      .filter(([, session]) => session.cwd === request.params.cwd)
      .map(([sessionId, session]) => ({
        sessionId,
        cwd: session.cwd,
        updatedAt: new Date(session.updatedAt).toISOString(),
      }));
    logEntry({ event: "list" });
    peer.reply(request, { sessions: listed });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = promptText(request);
    logEntry({ event: "prompt", sessionId, text });
    if (text.endsWith("stop")) {
      startSubagent(peer, sessionId);
      startSubagent(peer, sessionId);
      stopSubagents(peer, sessionId);
      peer.say(sessionId, "The subagents are stopped.");
    } else if (text.endsWith("keep")) {
      startSubagent(peer, sessionId);
      peer.say(sessionId, "The subagent works.");
    } else if (text.endsWith("restart")) {
      startSubagent(peer, sessionId);
      stopSubagents(peer, sessionId);
      startSubagent(peer, sessionId);
      peer.say(sessionId, "A new subagent works.");
    } else peer.say(sessionId, "ok");
    replies += 1;
    peer.reply(request, {
      stopReason: "end_turn",
      usage: { inputTokens: replies, outputTokens: 1, totalTokens: replies + 1 },
    });
  },
});
