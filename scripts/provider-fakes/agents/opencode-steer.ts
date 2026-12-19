import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = {
  availableModels: [{ modelId: "opencode/fake-free", name: "Fake Free" }],
  currentModelId: "opencode/fake-free",
};
const steers = process.env.FAKE_NO_STEERING !== "1";
const neverRunning = process.env.FAKE_NEVER_RUNNING === "1";
const idleSteer = process.env.FAKE_IDLE_STEER;
const replyIds = process.env.FAKE_REPLY_IDS === "1";
const workAfterSteer = process.env.FAKE_WORK_AFTER_STEER === "1";
const steersPerTurn = Number(process.env.FAKE_STEERS_PER_TURN ?? "1");
const heldReply = process.env.FAKE_HELD_REPLY === "1";
const answerDuringTool = process.env.FAKE_ANSWER_DURING_TOOL === "1";
const open = new Map<string, AcpRequest>();
const steered = new Map<string, number>();
let count = 0;

function text(blocks: AcpRequest["params"]["prompt"]): string {
  return (blocks ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

function sayInMessage(peer: AcpPeer, sessionId: string, messageId: string, value: string): void {
  peer.update(sessionId, { sessionUpdate: "agent_message_chunk", messageId, content: { type: "text", text: value } });
}

function answerSteer(peer: AcpPeer, sessionId: string, steer: string): void {
  const index = (steered.get(sessionId) ?? 0) + 1;
  steered.set(sessionId, index);
  if (index === 1) sayInMessage(peer, sessionId, "msg-ready", heldReply ? "</think>Ready." : "dy.");
  setTimeout(() => {
    sayInMessage(peer, sessionId, `msg-answer-${index}`, `answer: ${steer}`);
    if (index < steersPerTurn) return;
    const prompt = open.get(sessionId);
    open.delete(sessionId);
    if (workAfterSteer) {
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: "tool-2",
        title: "Switch branch",
        kind: "execute",
        status: "in_progress",
      });
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-2", status: "completed" });
      sayInMessage(peer, sessionId, "msg-done", "done");
    }
    if (prompt) peer.reply(prompt, { stopReason: "end_turn" });
  }, 200);
}

function answerDuringToolStep(peer: AcpPeer, sessionId: string, steer: string): void {
  const index = (steered.get(sessionId) ?? 0) + 1;
  steered.set(sessionId, index);
  setTimeout(() => {
    if (index === 1)
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-1", status: "completed" });
    sayInMessage(peer, sessionId, `msg-answer-${index}`, `answer: ${steer}`);
    if (index < steersPerTurn) return;
    const prompt = open.get(sessionId);
    open.delete(sessionId);
    peer.update(sessionId, {
      sessionUpdate: "tool_call",
      toolCallId: "tool-2",
      title: "Switch branch",
      kind: "execute",
      status: "in_progress",
    });
    peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-2", status: "completed" });
    sayInMessage(peer, sessionId, "msg-step", "Checking the build.");
    peer.update(sessionId, {
      sessionUpdate: "tool_call",
      toolCallId: "tool-3",
      title: "Build",
      kind: "execute",
      status: "in_progress",
    });
    peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-3", status: "completed" });
    sayInMessage(peer, sessionId, "msg-done", "done");
    if (prompt) peer.reply(prompt, { stopReason: "end_turn" });
  }, 200);
}

function finish(peer: AcpPeer, sessionId: string, reply: string): void {
  const prompt = open.get(sessionId);
  if (!prompt) return;
  open.delete(sessionId);
  peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-1", status: "completed" });
  peer.say(sessionId, reply);
  peer.reply(prompt, { stopReason: "end_turn" });
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "OpenCode", version: steers ? "2.3.0" : "2.2.6" },
        agentCapabilities: { loadSession: true, promptCapabilities: { image: true } },
        authMethods: [],
        ...(steers ? { _meta: { steering: { supported: true } } } : {}),
      }),
    "session/new": (request, peer) => {
      count += 1;
      peer.reply(request, { sessionId: `ses-${process.pid}-${count}`, models: MODELS });
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const prompt = text(request.params.prompt);
      logEntry({ event: "prompt", sessionId, text: prompt });
      if (replyIds && /(^|>)ask$/u.test(prompt)) {
        open.set(sessionId, request);
        if (heldReply) {
          sayInMessage(peer, sessionId, "msg-before", "Before.");
          sayInMessage(peer, sessionId, "msg-ready", "<think>Plan");
          peer.update(sessionId, { sessionUpdate: "usage_update", used: 100, size: 1000 });
        } else sayInMessage(peer, sessionId, "msg-ready", "Rea");
        return;
      }
      if (!/(^|>)work$/u.test(prompt)) {
        peer.say(sessionId, "ok");
        peer.reply(request, { stopReason: "end_turn" });
        return;
      }
      open.set(sessionId, request);
      peer.update(sessionId, {
        sessionUpdate: "tool_call",
        toolCallId: "tool-1",
        title: "Long build",
        kind: "execute",
        status: "in_progress",
      });
    },
    "_session/steering": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const blocks = request.params.prompt ?? [];
      logEntry({
        event: "steering",
        sessionId,
        text: text(blocks),
        content: blocks.map((block) => block.type),
      });
      if (!steers) {
        peer.fail(request, { code: -32601, message: "Method not found" });
        return;
      }
      if (neverRunning || !open.has(sessionId)) {
        peer.reply(request, { outcome: "promptRequired", reason: "noRunningTurn" });
        finish(peer, sessionId, "done without steering");
        return;
      }
      if (idleSteer === "before") {
        finish(peer, sessionId, "done before the steer");
        peer.reply(request, { outcome: "injected" });
        return;
      }
      if (idleSteer === "after") {
        peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "tool-1", status: "completed" });
        peer.say(sessionId, "done before the steer");
        peer.reply(request, { outcome: "injected" });
        const prompt = open.get(sessionId);
        open.delete(sessionId);
        if (prompt) setTimeout(() => peer.reply(prompt, { stopReason: "end_turn" }), 200);
        return;
      }
      peer.reply(request, { outcome: "injected" });
      if (answerDuringTool) answerDuringToolStep(peer, sessionId, text(blocks));
      else if (replyIds) answerSteer(peer, sessionId, text(blocks));
      else finish(peer, sessionId, `steered: ${text(blocks)}`);
    },
  },
  {
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      logEntry({ event: "cancel", sessionId: params.sessionId ?? "" });
    },
  },
);
