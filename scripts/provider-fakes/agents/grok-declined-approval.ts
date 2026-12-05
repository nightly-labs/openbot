import { existsSync } from "node:fs";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.92\n");
  process.exit(0);
}

const MODELS = [{ modelId: "grok-fake", name: "Grok Fake" }];
const LONG_WORK = "LONG-WORK";
const ASK_FLAG = process.env.FAKE_ASK_FLAG ?? "";
const queuedInterjections = new Map<string, string[]>();
let sessions = 0;

function setup(request: AcpRequest, peer: AcpPeer, sessionId: string): void {
  peer.reply(request, { sessionId, models: { availableModels: MODELS, currentModelId: "grok-fake" } });
}

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

function orderIn(text: string): string | null {
  return /ORDER-\d+/u.exec(text)?.[0] ?? null;
}

function runInterjectionFallback(peer: AcpPeer, sessionId: string): void {
  const queued = queuedInterjections.get(sessionId) ?? [];
  queuedInterjections.delete(sessionId);
  for (const text of queued) {
    const promptId = `interject-fallback-${sessionId}-${Date.now()}`;
    logEntry({ event: "fallback", sessionId, text });
    peer.notify("_x.ai/queue/changed", {
      sessionId,
      entries: [],
      runningPromptId: promptId,
      runningText: text,
      runningKind: "prompt",
    });
    peer.say(sessionId, `Done: ${orderIn(text) ?? text}`);
    peer.notify("_x.ai/session_notification", {
      sessionId,
      update: { sessionUpdate: "turn_completed", prompt_id: promptId, stop_reason: "end_turn" },
    });
  }
}

function allowsOnce(answer: unknown): boolean {
  if (typeof answer !== "object" || answer === null || !("outcome" in answer)) return false;
  const { outcome } = answer;
  return (
    typeof outcome === "object" &&
    outcome !== null &&
    "outcome" in outcome &&
    outcome.outcome === "selected" &&
    "optionId" in outcome &&
    outcome.optionId === "allow-once"
  );
}

async function runLongWork(request: AcpRequest, peer: AcpPeer, sessionId: string): Promise<void> {
  peer.say(sessionId, "Working on it.");
  while (ASK_FLAG && !existsSync(ASK_FLAG)) await new Promise((done) => setTimeout(done, 25));
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId: "call-1",
    title: "run_terminal_command",
    kind: "execute",
    status: "pending",
    rawInput: { command: "rm old-data.db" },
  });
  logEntry({ event: "permission", sessionId });
  const answer = await peer.ask("session/request_permission", {
    sessionId,
    toolCall: { toolCallId: "call-1", title: "Execute `rm old-data.db`", kind: "execute", status: "pending" },
    options: [
      { optionId: "allow-once", name: "Allow", kind: "allow_once" },
      { optionId: "reject-once", name: "Reject", kind: "reject_once" },
    ],
  });
  const allowed = allowsOnce(answer);
  logEntry({ event: "permission-answer", sessionId, allowed });
  peer.update(sessionId, {
    sessionUpdate: "tool_call_update",
    toolCallId: "call-1",
    status: allowed ? "completed" : "failed",
  });
  if (allowed) {
    peer.say(sessionId, "Removed the old data.");
    peer.reply(request, { stopReason: "end_turn" });
    return;
  }
  peer.reply(request, {
    stopReason: "cancelled",
    _meta: {
      cancellationCategory: "PermissionRejected",
      cancellationContext: { tool_name: "run_terminal_command", reason: "User rejected the execution" },
    },
  });
  runInterjectionFallback(peer, sessionId);
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "grok", version: "1.0.92" },
        agentCapabilities: { loadSession: true },
        authMethods: [],
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      setup(request, peer, `grok-${process.pid}-${sessions}`);
    },
    "session/load": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
    "session/resume": (request, peer) => setup(request, peer, request.params.sessionId ?? ""),
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const text = promptText(request);
      const order = orderIn(text);
      logEntry({ event: "prompt", sessionId, order, longWork: text.includes(LONG_WORK) });
      if (text.includes(LONG_WORK)) {
        void runLongWork(request, peer, sessionId);
        return;
      }
      peer.say(sessionId, order ? `Done: ${order}` : "ok");
      peer.reply(request, { stopReason: "end_turn" });
    },
    "_x.ai/interject": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const text = request.params.text ?? "";
      logEntry({ event: "interject", sessionId, order: orderIn(text) });
      queuedInterjections.set(sessionId, [...(queuedInterjections.get(sessionId) ?? []), text]);
      peer.reply(request, { status: "queued" });
      peer.notify("_x.ai/session/interjection", { sessionId, text, interjectionId: request.params.interjectionId });
      peer.say(sessionId, " Still working.");
    },
  },
  {
    onNotification: (method, params) => {
      if (method === "session/cancel") {
        queuedInterjections.delete(params.sessionId ?? "");
        logEntry({ event: "cancel", sessionId: params.sessionId ?? "" });
      }
    },
  },
);
