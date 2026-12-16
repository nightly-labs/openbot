import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2.1.4\n");
  process.exit(0);
}

const MODEL = "suggest/fake";
const MODELS = { availableModels: [{ modelId: MODEL, name: "Suggest Fake" }], currentModelId: MODEL };
let sessions = 0;
let advertised = false;

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
}

function suggest(peer: AcpPeer, sessionId: string, prompt: string): void {
  if (!advertised) return;
  const marker = /\b([A-Z]+-\d+)\b/u.exec(prompt)?.[1] ?? "unknown";
  const text = { type: "text", text: `Next after ${marker}` };
  const suggestions = prompt.includes("MIXED")
    ? [
        {
          prompt: [
            { type: "image", mimeType: "image/png", data: "AAAA" },
            { type: "text", text: "Not text only" },
          ],
        },
        { prompt: [text] },
      ]
    : [{ prompt: [text] }];
  logEntry({ event: "suggest", sessionId, marker });
  peer.notify("session/update", { sessionId, update: { sessionUpdate: "prompt_suggestions_update", suggestions } });
}

serveFakeAcpAgent({
  initialize: (request, peer) => {
    advertised = request.params.clientCapabilities?.session?.promptSuggestions !== undefined;
    logEntry({ event: "initialize", pid: process.pid, promptSuggestions: advertised });
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "OpenCode", version: "2.1.4" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    });
  },
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `suggest-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const prompt = promptText(request);
    logEntry({ event: "prompt", sessionId, marker: /\b([A-Z]+-\d+)\b/u.exec(prompt)?.[1] ?? "other" });
    peer.say(sessionId, "Done.");
    if (prompt.includes("EARLY")) suggest(peer, sessionId, prompt);
    peer.reply(request, { stopReason: "end_turn", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
    if (!prompt.includes("EARLY")) setTimeout(() => suggest(peer, sessionId, prompt), 20);
  },
});
