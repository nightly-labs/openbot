import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("1.5.26\n");
  process.exit(0);
}

const AUTH_METHODS = [
  { id: "oauth-personal", name: "Log in with Google" },
  { id: "oauth-business", name: "Log in with Gemini Enterprise" },
  { id: "gemini-api-key", name: "Gemini API key" },
  {
    id: "agent-platform",
    name: "Gemini Enterprise Agent Platform",
    description: "Use Gemini Enterprise Agent Platform (formerly Vertex AI) with Application Default Credentials",
  },
];

const MODELS_BY_METHOD: Readonly<Record<string, readonly string[]>> = {
  "agent-platform": ["gemini-4-carbon-medium", "gemini-4-neon-high"],
  "gemini-api-key": ["gemini-4-argon-high"],
};

let signedInWith: string | null = null;
let sessions = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.26" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: AUTH_METHODS,
    }),
  authenticate: (request, peer) => {
    const methodId = request.params.methodId ?? "";
    logEntry({
      method: request.method,
      methodId,
      project: process.env.GOOGLE_CLOUD_PROJECT ?? null,
      location: process.env.GOOGLE_CLOUD_LOCATION ?? null,
      geminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
    if (methodId === "agent-platform" && !(process.env.GOOGLE_CLOUD_PROJECT && process.env.GOOGLE_CLOUD_LOCATION)) {
      peer.fail(request, {
        code: -32602,
        message:
          "A project and location from GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION or from settings.json gcp.project and gcp.location (with Application Default Credentials) must be set for Agent Platform authentication.",
      });
      return;
    }
    if (methodId === "gemini-api-key" && !process.env.GEMINI_API_KEY) {
      peer.fail(request, { code: -32602, message: "GEMINI_API_KEY is not set." });
      return;
    }
    signedInWith = methodId;
    peer.reply(request, {});
  },
  "session/new": (request, peer) => {
    const models = signedInWith ? MODELS_BY_METHOD[signedInWith] : undefined;
    logEntry({ method: request.method, signedInWith });
    if (!models) {
      peer.fail(request, { code: -32000, message: "Authentication required" });
      return;
    }
    sessions += 1;
    peer.reply(request, {
      sessionId: `agy-${process.pid}-${sessions}`,
      models: { availableModels: models.map((modelId) => ({ modelId, name: modelId })), currentModelId: models[0] },
    });
  },
  "session/prompt": (request, peer) => peer.reply(request, { stopReason: "end_turn" }),
});
