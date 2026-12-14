import { randomUUID } from "node:crypto";
import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = {
  availableModels: [{ modelId: "swe-fake", name: "SWE Fake" }],
  currentModelId: "swe-fake",
};
let sessions = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

function promptUsage(text: string) {
  const match = /tokens=(\d+),(\d+),(\d+)/u.exec(text);
  if (!match) return undefined;
  const input = Number(match[1]);
  const cached = Number(match[2]);
  const output = Number(match[3]);
  return { inputTokens: input, cachedReadTokens: cached, outputTokens: output, totalTokens: input + output };
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "affogato", title: "Devin Agent", version: "0.0.0-dev" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, close: {} } },
      authMethods: [{ id: "devin-browser", name: "Log in with browser" }],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `devin-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/load": (request, peer) => peer.reply(request, { models: MODELS }),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = promptText(request);
    logEntry({ event: "prompt", sessionId, text });
    peer.say(sessionId, "ok");
    const usage = promptUsage(text);
    peer.reply(request, {
      stopReason: "end_turn",
      ...(usage ? { usage } : {}),
      _meta: { "cognition.ai/userMessageId": randomUUID() },
    });
  },
});
