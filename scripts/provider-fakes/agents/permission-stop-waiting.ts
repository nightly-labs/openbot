import { existsSync } from "node:fs";
import { join } from "node:path";
import { type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "fake", name: "Fake" }], currentModelId: "fake" };
const OPTIONS = [
  { optionId: "allow_once", kind: "allow_once", name: "Allow once" },
  { optionId: "allow_always", kind: "allow_always", name: "Allow always" },
  { optionId: "deny", kind: "reject_once", name: "Deny" },
];
let sessions = 0;
let checks = 0;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? [])
    .map((block) => block.text ?? "")
    .join("")
    .replace(/^[\s\S]*<\/openbot-developer-instructions>/u, "")
    .trim();
}

async function waitForFlag(name: string): Promise<void> {
  const flag = join(process.env.FAKE_FLAGS ?? "", name);
  while (!existsSync(flag)) await new Promise((settle) => setTimeout(settle, 20));
}

function outcomeOf(reply: unknown): string {
  if (typeof reply !== "object" || reply === null) return "none";
  if ("error" in reply) return "error";
  const outcome = "outcome" in reply ? reply.outcome : null;
  if (typeof outcome !== "object" || outcome === null) return "none";
  return "optionId" in outcome && typeof outcome.optionId === "string" ? outcome.optionId : "cancelled";
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "hermes-agent", version: "0.23.3" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `hermes-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/prompt": async (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const mode = promptText(request);
    if (!["answer", "give up", "cancel", "cancel at once"].includes(mode)) {
      peer.say(sessionId, "ok");
      peer.reply(request, { stopReason: "end_turn" });
      return;
    }
    checks += 1;
    const toolCallId = `perm-check-${checks}`;
    const requestId = `permission-${checks}`;
    const answer = peer.ask(
      "session/request_permission",
      {
        sessionId,
        toolCall: {
          toolCallId,
          title: `delete temp folder: rm -rf scratch-${checks}`,
          kind: "execute",
          status: "pending",
          rawInput: { command: `rm -rf scratch-${checks}`, description: "delete temp folder" },
        },
        options: OPTIONS,
      },
      requestId,
    );
    logEntry({ event: "asked", text: mode, sessionId });
    if (mode !== "answer") {
      if (mode !== "cancel at once") await waitForFlag(mode);
      if (mode === "give up")
        peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "failed" });
      else peer.notify("$/cancel_request", { requestId });
      logEntry({ event: "stopped-waiting", text: mode });
    }
    const outcome = outcomeOf(await answer);
    logEntry({ event: "outcome", text: mode, outcome });
    if (mode === "answer")
      peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
    peer.say(sessionId, `${mode}: ${outcome}`);
    peer.reply(request, { stopReason: "end_turn" });
  },
});
