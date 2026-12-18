import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { serveFakeAcpAgent } from "../acp-agent";

const home = process.env.KIMI_TEST_HOME;
if (!home) throw new Error("Missing Kimi test folder.");
const logs = join(home, "logs");
const log = join(logs, "kimi.log");
const version = process.env.KIMI_TEST_VERSION ?? "1.52.0";
const codeClient = version.startsWith("2.");
const sessions = join(home, "sessions", "wd_test_123456789abc");

function recordCodeTurn(session: string, words: string[], status: number) {
  const main = join(sessions, words.includes("OTHER") ? `session_${randomUUID()}` : session, "agents", "main");
  mkdirSync(main, { recursive: true });
  const time = Date.now() - (words.includes("STALE") ? 60_000 : 0);
  const event = { agentId: "main", reason: "failed", time };
  const api = {
    name: words.includes("UNKNOWN") ? "OtherError" : status === 429 ? "APIProviderRateLimitError" : "APIStatusError",
    details: { statusCode: status },
    message: "private-error-body",
  };
  const error = status === 413 ? { code: "compaction.failed", cause: api } : api;
  const ended = { ...event, type: "turn.ended", turnId: 0, error };
  const completed = { ...event, type: "prompt.completed", reason: words.includes("SUCCESS") ? "completed" : "failed" };
  const lines = [JSON.stringify(ended), JSON.stringify(completed)];
  if (words.includes("NEXT")) lines.push(JSON.stringify({ type: "turn.prompt", time }));
  if (words.includes("INVALID")) lines.push("{");
  appendFileSync(join(main, "wire.jsonl"), `${lines.join("\n")}\n`);
}

function timestamp(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 23).replace("T", " ");
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "kimi", version },
      agentCapabilities: { loadSession: true },
    }),
  "session/new": (request, peer) =>
    peer.reply(request, {
      sessionId: codeClient ? `session_${randomUUID()}` : randomUUID(),
      models: { availableModels: [{ modelId: "local", name: "Local" }], currentModelId: "local" },
    }),
  "session/prompt": (request, peer) => {
    const id = request.params.sessionId;
    if (!id) throw new Error("Missing session.");
    const words = request.params.prompt?.flatMap((part) => part.text?.split(/\s+/u) ?? []) ?? [];
    const code = words.find((word) => /^[45]\d\d$/u.test(word));
    if (codeClient && !words.includes("LEGACY")) {
      if (code && !words.includes("MISSING")) recordCodeTurn(id, words, Number(code));
      if (words.includes("ANSWER")) peer.say(id, "Done.");
      if (code && !words.includes("ANSWER") && !words.includes("EMPTY")) {
        const auth = code === "403" || code === "401";
        peer.fail(request, {
          code: auth ? -32000 : -32603,
          message: auth ? "Authentication required" : "Internal error",
        });
      } else peer.reply(request, { stopReason: "end_turn" });
      return;
    }
    const stamp = timestamp(new Date(Date.now() - (words.includes("STALE") ? 60_000 : 0)));
    const prompt = (session: string) =>
      `${stamp} | INFO     | kimi_cli.acp.server:prompt:403 |  - Received prompt request for session: ${session}\n`;
    const failure = (session: string, code: string) =>
      `${stamp} | ERROR    | kimi_cli.soul.kimisoul:_agent_loop:1049 | ${session} - Agent step 1 failed: APIStatusError: Error code: ${code} - private-error-body\n`;
    if (!words.includes("MISSING")) {
      mkdirSync(logs, { recursive: true });
      let entry = words.includes("ORPHAN") ? "" : prompt(id);
      if (words.includes("LONG")) entry += `${"x".repeat(132_000)}\n`;
      if (code) entry += failure(id, code);
      if (words.includes("NEXT")) entry += prompt(id);
      if (words.includes("OTHER")) {
        const second = randomUUID();
        entry += prompt(second) + failure(second, "429");
      }
      appendFileSync(log, entry);
    }
    if (words.includes("ANSWER")) peer.say(id, "Done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
