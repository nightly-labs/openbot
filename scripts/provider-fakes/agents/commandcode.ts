// The `commandcode acp` agent of `commandcode-acp-e2e.ts`. It acts as Command Code CLI 1.93.6 does in the
// cases that the provider uses. The shapes come from a probe of the real CLI on 2026-11-30:
// - One folder for each process. The first `session/new` (or `session/load`, `session/resume`) sets the
//   folder; any other folder gets error `-32602` with the CLI's text: "This cmd acp process serves <a>;
//   start another for <b>".
// - The `session/new` reply carries `configOptions` with a `model` select, as the real CLI does. The real
//   list has about 120 models; this fake lists three, one with a slash in its id as the real list has.
// - A prompt with the text `wait` runs until `session/cancel`. Each other prompt answers at once.
// - `session/load` and `session/resume` restore any session id. The real CLI keeps its sessions on disk, so
//   a new process can load one; this fake keeps no state and answers the same way.
// `FAKE_TITLE` names the agent in each answer.
import { type AcpParams, type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [
  { value: "deepseek/deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash (latest)" },
  { value: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
  { value: "moonshotai/Kimi-K3", name: "Kimi K3" },
];
const title = process.env.FAKE_TITLE ?? "Command Code";
/** The folder that this process serves, set by its first session. */
let folder: string | null = null;
let count = 0;
const models = new Map<string, string>();
/** The `wait` prompt of each session that waits for its cancel. */
const waiting = new Map<string, () => void>();

function setup(sessionId: string) {
  const current = models.get(sessionId) ?? MODELS[0]?.value ?? "";
  models.set(sessionId, current);
  return {
    sessionId,
    configOptions: [
      {
        id: "model",
        name: "Model",
        category: "model",
        type: "select",
        currentValue: current,
        options: MODELS.map((model) => ({ value: model.value, name: model.name })),
      },
    ],
    models: {
      availableModels: MODELS.map((model) => ({ modelId: model.value, name: model.name })),
      currentModelId: current,
    },
  };
}

/** `null` when this process serves the folder, else the CLI's refusal. */
function folderError(cwd: string | undefined): { code: number; message: string } | null {
  const target = cwd ?? "";
  if (folder === null) folder = target;
  if (target === folder) return null;
  return {
    code: -32602,
    message: `This cmd acp process serves ${folder}; start another for ${target}`,
  };
}

function promptText(params: AcpParams): string {
  return (params.prompt ?? []).map((block) => block.text ?? "").join("");
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "Command Code", version: "1.93.6" },
        agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
        authMethods: [
          {
            id: "command-code-cli",
            name: "Command Code CLI login",
            description: "Sign in once with `cmd login` in a terminal; this session reuses that account.",
          },
        ],
      }),
    "session/new": (request, peer) => {
      const refused = folderError(request.params.cwd);
      if (refused) return peer.fail(request, refused);
      count += 1;
      peer.reply(request, setup(`cc-${process.pid}-${count}`));
    },
    "session/load": (request, peer) => restore(request, peer),
    "session/resume": (request, peer) => restore(request, peer),
    "session/set_config_option": (request, peer) => {
      const { sessionId = "", configId, value = "" } = request.params;
      if (configId === "model") models.set(sessionId, value);
      peer.reply(request, { configOptions: setup(sessionId).configOptions });
    },
    "session/set_model": (request, peer) => {
      const { sessionId = "", modelId = "" } = request.params;
      models.set(sessionId, modelId);
      peer.reply(request, {});
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const text = promptText(request.params);
      logEntry({ event: "prompt", sessionId, model: models.get(sessionId) ?? null, text, pid: process.pid });
      if (text.trim() === "wait") {
        waiting.set(sessionId, () => peer.reply(request, { stopReason: "cancelled" }));
        return;
      }
      peer.say(sessionId, `${title} heard: ${text}`);
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onRequest: (request: AcpRequest) =>
      logEntry({
        event: "request",
        method: request.method,
        pid: process.pid,
        cwd: request.params.cwd ?? null,
        sessionId: request.params.sessionId ?? null,
      }),
    onNotification: (method, params) => {
      if (method !== "session/cancel") return;
      const sessionId = params.sessionId ?? "";
      logEntry({ event: "cancel", sessionId, pid: process.pid });
      waiting.get(sessionId)?.();
      waiting.delete(sessionId);
    },
  },
);

function restore(request: AcpRequest, peer: AcpPeer): void {
  const refused = folderError(request.params.cwd);
  if (refused) {
    peer.fail(request, refused);
    return;
  }
  peer.reply(request, setup(request.params.sessionId ?? ""));
}
