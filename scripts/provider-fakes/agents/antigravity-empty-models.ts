import { appendFileSync } from "node:fs";
import { serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("1.5.18\n");
  process.exit(0);
}

const MODELS = ["gemini-4-carbon", "gemini-4-argon"];
const emptySessions = Number(process.env.FAKE_ANTIGRAVITY_EMPTY_SESSIONS ?? "0");
const sessionLog = process.env.FAKE_ANTIGRAVITY_SESSION_LOG ?? "";

let count = 0;
const sessionModels = new Map<string, readonly string[]>();
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.18" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    if (sessionLog) appendFileSync(sessionLog, "session/new\n");
    const ids = count <= emptySessions ? [] : MODELS;
    const sessionId = `agy-${process.pid}-${count}`;
    sessionModels.set(sessionId, ids);
    peer.reply(request, {
      sessionId,
      models: { availableModels: ids.map((modelId) => ({ modelId, name: modelId })), currentModelId: ids[0] ?? "" },
    });
  },
  "session/set_model": (request, peer) => {
    const modelId = String(request.params.modelId ?? "");
    if (sessionLog) appendFileSync(sessionLog, `session/set_model ${modelId}\n`);
    if (sessionModels.get(String(request.params.sessionId))?.includes(modelId)) return peer.reply(request, {});
    peer.fail(request, { code: -32602, message: `Unknown model ID: ${modelId}` });
  },
  "session/prompt": (request, peer) => peer.reply(request, { stopReason: "end_turn" }),
});
