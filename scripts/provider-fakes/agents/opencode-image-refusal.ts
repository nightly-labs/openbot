import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "local/ernie-5.5";
const REFUSAL =
  process.env.FAKE_REFUSAL ?? "ERNIE 5.5 is a text-only model and does not support image, audio, or video input.";
const RETRY_GAP_MS = 200;
const RETRIES = 6;

const held = new Map<string, { request: AcpRequest; peer: AcpPeer; timers: NodeJS.Timeout[] }>();
let count = 0;

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
    "session/new": (request, peer) => {
      count += 1;
      peer.reply(request, {
        sessionId: `s-${process.pid}-${count}`,
        models: { availableModels: [{ modelId: MODEL, name: "ERNIE 5.5" }], currentModelId: MODEL },
      });
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const timers: NodeJS.Timeout[] = [];
      for (let attempt = 2; attempt <= RETRIES + 1; attempt += 1)
        timers.push(
          setTimeout(
            () => {
              logEntry({ event: "retry", sessionId, attempt });
              peer.update(sessionId, {
                sessionUpdate: "session_info_update",
                _meta: { "opencode/retry": { attempt, error: { type: "provider.internal", message: REFUSAL } } },
              });
            },
            RETRY_GAP_MS * (attempt - 1),
          ),
        );
      timers.push(
        setTimeout(
          () => {
            held.delete(sessionId);
            logEntry({ event: "gave-up", sessionId });
            peer.fail(request, {
              code: -32603,
              message: `Internal error: ${REFUSAL}`,
              data: { errorName: "provider.internal" },
            });
          },
          RETRY_GAP_MS * (RETRIES + 1),
        ),
      );
      held.set(sessionId, { request, peer, timers });
    },
  },
  {
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      const sessionId = params.sessionId ?? "";
      logEntry({ event: "cancel", sessionId });
      const prompt = held.get(sessionId);
      if (!prompt) return;
      held.delete(sessionId);
      for (const timer of prompt.timers) clearTimeout(timer);
      prompt.peer.reply(prompt.request, { stopReason: "cancelled" });
    },
  },
);
