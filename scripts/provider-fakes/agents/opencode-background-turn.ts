import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { type AcpHandler, type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";
const RELEASE = process.env.FAKE_RELEASE ?? "";
const CHILD_MS = Number(process.env.FAKE_CHILD_MS ?? 5_000);
const HANG_LOAD = process.env.FAKE_HANG_LOAD === "1";
const HANG_RESUME = process.env.FAKE_HANG_RESUME === "1";
const HOLD_NEW = process.env.FAKE_HOLD_NEW ?? "";
const STUCK_OWN_RUN = process.env.FAKE_STUCK_OWN_RUN === "1";
const CHILD_METHOD = "opencode/session/child_update";
const NL = "\n";

interface Session {
  id: string;
  cwd: string;
  history: SessionUpdate[];
  updatedAt: number;
  pending: 0 | 1 | 2 | 3 | 4;
  prompts: number;
  followsChildren: boolean;
  tagged: boolean;
  loaded: boolean;
  held: { request: AcpRequest; peer: AcpPeer } | null;
}

const sessions = new Map<string, Session>();
let clock = Date.parse("2026-10-27T12:00:00.000Z");

function touch(session: Session): void {
  clock += 1_000;
  session.updatedAt = clock;
}

function text(messageId: string, value: string) {
  return {
    sessionUpdate: "agent_message_chunk",
    messageId,
    content: { type: "text", text: value },
  } satisfies SessionUpdate;
}

const ANSWER = ["", "The background task", "The background task finished: DONE."] as const;
const TAGGED_ANSWER = [
  "<think>The",
  "<think>The task",
  "<think>The task is done.</think>The background task finished: DONE.",
] as const;

function tool(toolCallId: string, status: "in_progress" | "completed", rawOutput?: unknown): SessionUpdate[] {
  return [
    { sessionUpdate: "tool_call", toolCallId, title: "bash", kind: "execute", status: "pending", rawInput: {} },
    { sessionUpdate: "tool_call_update", toolCallId, status, ...(rawOutput === undefined ? {} : { rawOutput }) },
  ];
}

function childStatus(session: Session, childSessionId: string, status: "created" | "completed"): void {
  if (!session.followsChildren) return;
  const params = {
    rootSessionId: session.id,
    childSessionId,
    parentSessionId: session.id,
    depth: 1,
    title: "Index the repository",
    type: "status",
    status,
  };
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", method: CHILD_METHOD, params })}${NL}`);
}

function send(peer: AcpPeer, session: Session, updates: SessionUpdate[]): void {
  for (const update of updates) {
    session.history.push(update);
    peer.update(session.id, update);
  }
}

function advance(session: Session): void {
  if (session.tagged && session.pending >= 3 && !session.loaded) return;
  session.loaded = false;
  if (session.pending === 1) {
    session.history.push(
      {
        sessionUpdate: "agent_thought_chunk",
        messageId: "msg_bg_1:reasoning:0",
        content: { type: "text", text: "The subagent is done." },
      },
      text("msg_bg_1", "Checking its file."),
      ...tool("tool_bg_check", "in_progress"),
    );
    session.pending = 2;
    touch(session);
    logEntry({ event: "background-started", session: session.id });
    return;
  }
  if (session.pending === 2 && RELEASE && existsSync(join(RELEASE, session.id))) {
    session.history.push(
      { sessionUpdate: "tool_call_update", toolCallId: "tool_bg_check", status: "completed" },
      text("msg_bg_2", (session.tagged ? TAGGED_ANSWER : ANSWER)[0]),
    );
    session.pending = 3;
    touch(session);
    return;
  }
  if (session.pending === 3 || session.pending === 4) {
    const answer = session.history.findLast(
      (update) => update.sessionUpdate === "agent_message_chunk" && update.messageId === "msg_bg_2",
    );
    if (answer?.sessionUpdate === "agent_message_chunk")
      answer.content = {
        type: "text",
        text: (session.tagged ? TAGGED_ANSWER : ANSWER)[session.pending === 3 ? 1 : 2],
      };
    touch(session);
    if (session.pending === 4) logEntry({ event: "background-ended", session: session.id });
    session.pending = session.pending === 3 ? 4 : 0;
  }
}

function stopOwnRun(session: Session, peer: AcpPeer): void {
  if (session.pending !== 2) return;
  send(peer, session, [{ sessionUpdate: "tool_call_update", toolCallId: "tool_bg_check", status: "failed" }]);
  session.pending = 0;
  touch(session);
  logEntry({ event: "own-run-stopped", session: session.id });
  const held = session.held;
  session.held = null;
  held?.peer.reply(held.request, { stopReason: "cancelled" });
}

let count = 0;
const handlers: Readonly<Record<string, AcpHandler>> = {
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: {
        loadSession: true,
        sessionCapabilities: { close: {}, list: {}, resume: {} },
      },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    if (HOLD_NEW && existsSync(HOLD_NEW) && (request.params.cwd ?? "").startsWith(readFileSync(HOLD_NEW, "utf8"))) {
      logEntry({ event: "new-held", cwd: request.params.cwd ?? "" });
      setInterval(() => peer.update("ses_other", text("other", "")), 100);
      return;
    }
    count += 1;
    const session: Session = {
      id: `ses_${process.pid}_${count}`,
      cwd: request.params.cwd ?? "",
      history: [],
      updatedAt: 0,
      pending: 0,
      prompts: 0,
      followsChildren: true,
      tagged: false,
      loaded: false,
      held: null,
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
      .sort((left, right) => right.updatedAt - left.updatedAt)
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
    if (HANG_LOAD) {
      logEntry({ event: "load-held", session: session.id });
      return;
    }
    logEntry({ event: "load", session: session.id });
    session.loaded = true;
    session.followsChildren = false;
    for (const update of session.history) peer.update(session.id, update);
    peer.reply(request, {});
  },
  "session/close": (request, peer) => {
    const session = sessions.get(request.params.sessionId ?? "");
    logEntry({ event: "close", session: request.params.sessionId ?? "" });
    if (STUCK_OWN_RUN && session) stopOwnRun(session, peer);
    peer.reply(request, {});
  },
  "session/resume": (request, peer) => {
    logEntry({ event: HANG_RESUME ? "resume-held" : "resume", session: request.params.sessionId ?? "" });
    if (!HANG_RESUME) peer.reply(request, {});
  },
  "session/prompt": (request, peer) => {
    const session = sessions.get(request.params.sessionId ?? "");
    if (!session) {
      peer.fail(request, { code: -32002, message: "Resource not found" });
      return;
    }
    if (STUCK_OWN_RUN && session.pending === 2) {
      session.held = { request, peer };
      logEntry({ event: "prompt-held", session: session.id });
      return;
    }
    session.prompts += 1;
    logEntry({ event: "prompt", session: session.id });
    const turn = `msg_${session.prompts}`;
    const prompt = request.params.prompt?.map((part) => part.text ?? "").join("") ?? "";
    session.tagged = prompt.includes("tagged");
    session.history.push({
      sessionUpdate: "user_message_chunk",
      messageId: `${turn}_user`,
      content: { type: "text", text: prompt },
    });
    if (prompt.includes("steps")) {
      send(peer, session, [
        text(`${turn}_a`, "I will check the file."),
        ...tool(`${turn}_tool`, "completed"),
        text(`${turn}_b`, "The file is fine."),
        text(`${turn}_c`, ""),
        text(`${turn}_c`, "Nothing to change."),
      ]);
    } else if (prompt.includes("child")) {
      const childId = `ses_child_${turn}`;
      const rawInput = {
        description: "Index the repository",
        prompt: "Index every file.",
        agent: "explore",
        background: true,
      };
      send(peer, session, [
        text(`${turn}_a`, "Starting a subagent."),
        {
          sessionUpdate: "tool_call",
          toolCallId: `${turn}_subagent`,
          title: "subagent",
          kind: "other",
          status: "pending",
          rawInput,
        },
      ]);
      childStatus(session, childId, "created");
      send(peer, session, [
        {
          sessionUpdate: "tool_call_update",
          toolCallId: `${turn}_subagent`,
          status: "completed",
          rawOutput: { output: "Started.", metadata: { status: "running", sessionID: childId } },
        },
        text(`${turn}_b`, "I started it."),
      ]);
      setTimeout(() => {
        childStatus(session, childId, "completed");
        logEntry({ event: "child-ended", session: session.id, sent: session.followsChildren });
        session.pending = 1;
      }, CHILD_MS);
    } else if (prompt.includes("image")) {
      send(peer, session, [
        text(`${turn}_a`, "Making the image."),
        {
          sessionUpdate: "tool_call",
          toolCallId: `${turn}_image`,
          title: "generate_image",
          kind: "other",
          status: "pending",
          rawInput: { prompt: "A red kite" },
        },
        {
          sessionUpdate: "tool_call_update",
          toolCallId: `${turn}_image`,
          status: "completed",
          rawOutput: { metadata: { path: "kite.png", model: "openai/gpt-image-1", jobID: `image_${turn}` } },
        },
        text(`${turn}_b`, "The image is on its way."),
      ]);
      session.pending = 1;
    } else if (prompt.includes("background")) {
      const metadata = prompt.includes("shell")
        ? { status: "running", truncated: false, shellID: `shl_${turn}` }
        : { sessionID: `ses_child_${turn}`, status: "running" };
      send(peer, session, [
        text(`${turn}_a`, "Starting a background task."),
        ...tool(`${turn}_task`, "completed", { metadata }),
        text(`${turn}_b`, "I started it."),
      ]);
      session.pending = 1;
    } else {
      send(peer, session, [text(`${turn}_a`, "pong")]);
    }
    touch(session);
    peer.reply(request, { stopReason: "end_turn" });
  },
};

serveFakeAcpAgent(handlers, {
  onNotification: (method, params) => {
    if (method !== "session/cancel") return;
    const session = sessions.get(params.sessionId ?? "");
    logEntry({ event: "cancel", session: params.sessionId ?? "", held: Boolean(session?.held) });
    if (STUCK_OWN_RUN && session?.held) stopOwnRun(session, session.held.peer);
  },
});
