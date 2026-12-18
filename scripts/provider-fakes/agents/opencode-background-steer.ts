import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const GROWING_LISTS = Number(process.env.FAKE_GROWING_LISTS ?? 6);

interface Session {
  id: string;
  cwd: string;
  history: SessionUpdate[];
  updatedAt: number;
  prompts: number;
  wake: "none" | "queued" | "running" | "ended";
  growing: boolean;
  output: string[];
  inbox: string[];
}

const sessions = new Map<string, Session>();
let clock = Date.parse("2026-12-18T12:00:00.000Z");
let count = 0;

function touch(session: Session): void {
  clock += 1_000;
  session.updatedAt = clock;
}

function text(messageId: string, value: string): SessionUpdate {
  return { sessionUpdate: "agent_message_chunk", messageId, content: { type: "text", text: value } };
}

function promptText(request: AcpRequest): string {
  return request.params.prompt?.map((part) => part.text ?? "").join("") ?? "";
}

function send(peer: AcpPeer, session: Session, updates: SessionUpdate[]): void {
  for (const update of updates) {
    session.history.push(update);
    peer.update(session.id, update);
  }
}

function outputUpdate(session: Session): SessionUpdate {
  return {
    sessionUpdate: "tool_call_update",
    toolCallId: "tool_wake",
    status: "in_progress",
    content: [{ type: "content", content: { type: "text", text: session.output.join("\n") } }],
  };
}

function advance(session: Session): void {
  if (session.wake === "queued") {
    session.history.push(text("msg_wake", "Checking the server."), {
      sessionUpdate: "tool_call",
      toolCallId: "tool_wake",
      title: "bash",
      kind: "execute",
      status: "in_progress",
      rawInput: { command: "npm run check" },
    });
    if (session.growing) session.history.push(outputUpdate(session));
    session.wake = "running";
    touch(session);
    logEntry({ event: "wake-started", session: session.id });
    return;
  }
  if (session.wake !== "running") return;
  touch(session);
  if (!session.growing) {
    logEntry({ event: "touched", session: session.id });
    return;
  }
  session.output.push(`line ${session.output.length + 1}`);
  const index = session.history.findLastIndex(
    (update) => update.sessionUpdate === "tool_call_update" && update.toolCallId === "tool_wake",
  );
  session.history[index] = outputUpdate(session);
  logEntry({ event: "output", session: session.id, lines: session.output.length });
  if (session.output.length < GROWING_LISTS) return;
  session.history.push(
    { sessionUpdate: "tool_call_update", toolCallId: "tool_wake", status: "completed" },
    text("msg_wake_done", "The check passed."),
  );
  session.wake = "ended";
  logEntry({ event: "wake-ended", session: session.id });
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "OpenCode", version: "2.3.0" },
        agentCapabilities: { loadSession: true, sessionCapabilities: { close: {}, list: {}, resume: {} } },
        authMethods: [],
        _meta: { steering: { supported: true } },
      }),
    "session/new": (request, peer) => {
      count += 1;
      const session: Session = {
        id: `ses_${process.pid}_${count}`,
        cwd: request.params.cwd ?? "",
        history: [],
        updatedAt: 0,
        prompts: 0,
        wake: "none",
        growing: false,
        output: [],
        inbox: [],
      };
      touch(session);
      sessions.set(session.id, session);
      peer.reply(request, {
        sessionId: session.id,
        models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
      });
    },
    "session/list": (request, peer) => {
      for (const session of sessions.values()) advance(session);
      const listed = [...sessions.values()]
        .filter((session) => session.cwd === request.params.cwd)
        .map((session) => ({
          sessionId: session.id,
          cwd: session.cwd,
          title: "Session",
          updatedAt: new Date(session.updatedAt).toISOString(),
        }));
      peer.reply(request, { sessions: listed });
    },
    "session/load": (request, peer) => {
      const session = sessions.get(request.params.sessionId ?? "");
      if (!session) {
        peer.fail(request, { code: -32002, message: "Resource not found" });
        return;
      }
      logEntry({ event: "load", session: session.id });
      for (const update of session.history) peer.update(session.id, update);
      peer.reply(request, {});
    },
    "session/resume": (request, peer) => {
      logEntry({ event: "resume", session: request.params.sessionId ?? "" });
      peer.reply(request, {});
    },
    "_session/steering": (request, peer) => {
      const session = sessions.get(request.params.sessionId ?? "");
      const steer = promptText(request);
      logEntry({ event: "steering", session: session?.id ?? "", text: steer, running: session?.wake === "running" });
      if (session?.wake !== "running") {
        peer.reply(request, { outcome: "promptRequired", reason: "noRunningTurn" });
        return;
      }
      session.inbox.push(steer);
      touch(session);
      peer.reply(request, { outcome: "injected" });
    },
    "session/prompt": (request, peer) => {
      const session = sessions.get(request.params.sessionId ?? "");
      if (!session) {
        peer.fail(request, { code: -32002, message: "Resource not found" });
        return;
      }
      session.prompts += 1;
      const turn = `msg_${session.prompts}`;
      const prompt = promptText(request);
      logEntry({ event: "prompt", session: session.id, text: prompt });
      session.history.push({
        sessionUpdate: "user_message_chunk",
        messageId: `${turn}_user`,
        content: { type: "text", text: prompt },
      });
      if (prompt.includes("background")) {
        send(peer, session, [
          text(`${turn}_a`, "Starting a background command."),
          {
            sessionUpdate: "tool_call",
            toolCallId: `${turn}_task`,
            title: "bash",
            kind: "execute",
            status: "pending",
            rawInput: {},
          },
          {
            sessionUpdate: "tool_call_update",
            toolCallId: `${turn}_task`,
            status: "completed",
            rawOutput: { metadata: { status: "running", truncated: false, shellID: `shl_${turn}` } },
          },
          text(`${turn}_b`, "I started it."),
        ]);
        session.wake = "queued";
        session.growing = prompt.includes("growing");
      } else send(peer, session, [text(`${turn}_a`, `answer: ${prompt}`)]);
      touch(session);
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      const session = sessions.get(params.sessionId ?? "");
      logEntry({ event: "cancel", session: params.sessionId ?? "", running: session?.wake === "running" });
      if (session?.wake !== "running") return;
      session.history.push({ sessionUpdate: "tool_call_update", toolCallId: "tool_wake", status: "failed" });
      session.wake = "ended";
      session.inbox = [];
      touch(session);
    },
  },
);
