import { type AcpError, logEntry, serveFakeAcpAgent } from "../acp-agent";

const LOAD_ERRORS: Readonly<Partial<Record<string, (sessionId: string) => AcpError>>> = {
  unsupported: (sessionId) => ({
    code: -32603,
    message: "Internal error",
    data: { details: `Unsupported ACP session: ${sessionId}` },
  }),
  "unsupported-other": () => ({
    code: -32603,
    message: "Internal error",
    data: { details: "Unsupported ACP session: another-session" },
  }),
  "not-found": (sessionId) => ({ code: -32002, message: "Resource not found", data: { uri: sessionId } }),
  "session-not-found": (sessionId) => ({ code: -32002, message: "Resource not found", data: { sessionId } }),
  "session-not-found-other": () => ({
    code: -32002,
    message: "Resource not found",
    data: { sessionId: "another-session" },
  }),
  internal: () => ({ code: -32603, message: "Internal error", data: { details: "database is locked" } }),
  "damaged-store": () => ({
    code: -32603,
    message: "Internal error",
    data: {
      details: "create_acp_agent: Failed to load the resumed session's node headers: database disk image is malformed",
    },
  }),
  "unreadable-store": () => ({
    code: -31002,
    message:
      "Invalid Unified session store: 1 validation error for RuntimeStateV3\ncore_plugins.1.capabilities.skills.0.name\n  Value error, skill name must be an Agent Skill name or a Runtime-qualified namespace:name alias [type=value_error, input_value='vibe-security:code-review-changes', input_type=str]",
  }),
  "other-31002": () => ({ code: -31002, message: "Invalid API key. Please check your API key and try again." }),
  "invalid-id": (sessionId) => ({
    code: -32603,
    message: "Internal error",
    data: { details: invalidSessionIdentifier(sessionId) },
  }),
  "invalid-id-other": () => ({
    code: -32603,
    message: "Internal error",
    data: { details: invalidSessionIdentifier("another-session") },
  }),
  "unknown-id": (sessionId) => ({ code: -32602, message: `Session not found: ${sessionId}` }),
  "unknown-id-other": () => ({ code: -32602, message: "Session not found: another-session" }),
  "history-only": () => HISTORY_ONLY,
};

const HISTORY_ONLY: AcpError = {
  code: -32603,
  message: "Internal error: Execution could not be confirmed stopped. This session is history-only.",
};

const PROMPT_ERRORS: Readonly<Partial<Record<string, AcpError>>> = {
  "history-only": HISTORY_ONLY,
  internal: { code: -32603, message: "Internal error", data: { details: "database is locked" } },
};

function invalidSessionIdentifier(sessionId: string): string {
  return `Invalid session identifier "${sessionId}".\n  Searched for sessions in /workspace/.chats.\n  Use --list-sessions to see available sessions.`;
}

const mode = process.env.FAKE_LOAD_ERROR ?? "";
const promptError = PROMPT_ERRORS[process.env.FAKE_PROMPT_ERROR ?? ""];
let sessions = 0;
serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "fake", version: "1.0.0" },
        agentCapabilities: { loadSession: true },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      peer.reply(request, { sessionId: `s-${process.pid}-${sessions}` });
    },
    "session/load": (request, peer) => {
      const error = LOAD_ERRORS[mode];
      if (error) peer.fail(request, error(request.params.sessionId ?? ""));
      else peer.reply(request, {});
    },
    "session/prompt": (request, peer) => {
      if (promptError) peer.fail(request, promptError);
      else peer.reply(request, { stopReason: "end_turn" });
    },
  },
  { onRequest: (request) => logEntry({ method: request.method, sessionId: request.params.sessionId ?? null }) },
);
