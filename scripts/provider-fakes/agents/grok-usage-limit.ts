import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("grok 1.0.92\n");
  process.exit(0);
}

const MODELS = [{ modelId: "grok-4.7", name: "Grok 4.7" }];
const FAILURES: Readonly<Record<string, string>> = {
  "LIMIT-NOW": "Grok 4.7 usage limit reached. Try again later.",
  "BALANCE-NOW": "Your credit balance is too low to use Grok 4.7.",
};
let count = 0;

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "grok", version: "1.0.92" },
      agentCapabilities: { loadSession: true },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, {
      sessionId: `grok-${process.pid}-${count}`,
      models: { availableModels: MODELS, currentModelId: "grok-4.7" },
    });
  },
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId ?? "";
    const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
    const failure = Object.entries(FAILURES).find(([marker]) => text.includes(marker))?.[1];
    logEntry({ event: "prompt", sessionId, failure: failure ?? null });
    if (failure) {
      peer.fail(request, { code: -32603, message: "Internal error", data: failure });
      return;
    }
    peer.say(sessionId, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
