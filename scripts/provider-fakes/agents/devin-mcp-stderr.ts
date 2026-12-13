import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("devin 3000.17.16 (fake)\n");
  process.exit(0);
}

const MODELS = {
  availableModels: [{ modelId: "swe-fake", name: "SWE Fake" }],
  currentModelId: "swe-fake",
};
const stderrLines: string[] = JSON.parse(process.env.FAKE_STDERR_LINES ?? "[]");
let sessions = 0;

function writeStderrLines(step: string): void {
  for (const line of stderrLines) process.stderr.write(`${line}\n`);
  logEntry({ event: "stderr-written", step, count: stderrLines.length });
}

serveFakeAcpAgent({
  initialize: (request, peer) => {
    writeStderrLines("initialize");
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "affogato", title: "Devin Agent", version: "0.0.0-dev" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, close: {} } },
      authMethods: [{ id: "devin-browser", name: "Log in with browser" }],
    });
  },
  "session/new": (request, peer) => {
    sessions += 1;
    writeStderrLines("session/new");
    peer.reply(request, { sessionId: `devin-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/load": (request, peer) => peer.reply(request, { models: MODELS }),
  "session/prompt": (request, peer) => {
    peer.say(request.params.sessionId, "The engram tools work.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
