import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { LiveVoice, type LiveVoiceRelayed } from "../src/backend/agent/live-voice";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import {
  type AppServerNotification,
  type AppServerRequest,
  getArray,
  getRecord,
  getString,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/live-voice-context-request-e2e");
const THREAD = "voice";

const agent = {
  id: "voice-context-agent",
  name: "Voice context",
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "low",
  threadId: "voice-context-chat",
  workspacePath: "",
  preview: "",
  updatedAt: null,
  avatarSeed: "voice-context",
  avatarHue: null,
  avatarUrl: null,
} satisfies AgentSummary;

const RELAY_CONTEXT_COPY =
  "# AGENTS.md instructions for /Users/example\n\n<INSTRUCTIONS>\nAlways answer in short sentences.\n" +
  "</INSTRUCTIONS>\n<environment_context>\n  <cwd>/var/folders/openbot-profile-x</cwd>\n  <shell>zsh</sh";

interface ClientEvents {
  notification: [AppServerNotification];
  request: [AppServerRequest];
  exit: [Error];
  diagnostic: [string, DiagnosticOrigin?];
  response: [RequestId, unknown];
}

class VoiceServer extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "codex";
  running = false;
  threadConfig: ReturnType<typeof getRecord> | null = null;

  start() {
    this.running = true;
  }

  stop() {
    return Effect.sync(() => {
      this.running = false;
    });
  }

  notify() {}

  request<T>(method: string, params: unknown, decode: ResponseDecoder<T>) {
    return Effect.sync(() => {
      if (method === "thread/start") {
        this.threadConfig = getRecord(params, "config");
        return decode({ thread: { id: THREAD } });
      }
      if (method === "thread/realtime/start")
        this.emit("notification", { method: "thread/realtime/sdp", params: { threadId: THREAD, sdp: "answer" } });
      return decode({});
    });
  }

  respond(id: RequestId, result: unknown) {
    this.emit("response", id, result);
  }

  respondError(_id: RequestId) {
    assert.fail("The live voice request failed.");
  }

  userSays(text: string) {
    this.emit("notification", {
      method: "thread/realtime/transcript/done",
      params: { threadId: THREAD, role: "user", text },
    });
  }

  async ask(id: RequestId, request: string): Promise<string> {
    const response = once(this, "response", { signal: AbortSignal.timeout(5_000) });
    this.emit("request", {
      method: "item/tool/call",
      id,
      params: { threadId: THREAD, namespace: "openbot", tool: "ask_agent", arguments: { request } },
    });
    const [answeredId, result] = await response;
    assert.equal(answeredId, id);
    return getArray(result, "contentItems")
      .map((item) => getString(item, "text") ?? "")
      .join("");
  }
}

const server = new VoiceServer();
const delivered: LiveVoiceRelayed[] = [];
const voice = new LiveVoice({
  agent: () => agent,
  relay: () => Effect.succeed({ client: server, model: agent.model, effort: agent.reasoningEffort }),
  send: (_agentId, relayed) =>
    Effect.sync(() => {
      delivered.push(relayed);
      return String(delivered.length);
    }),
  reply: () => ({ success: true, text: "Done." }),
  turn: () => null,
  busy: () => false,
  answer: () => null,
  summarize: () => Effect.succeed("Summary."),
  emit: () => undefined,
  redact: (text) => text,
  otherAccounts: () => false,
});

await Effect.runPromise(voice.start({ agentId: agent.id, sdp: "offer" }, null));
assert.equal(server.threadConfig?.include_environment_context, false);

const silentAnswer = await server.ask(1, RELAY_CONTEXT_COPY);
assert.equal(silentAnswer, "The request is empty.");
assert.equal(delivered.length, 0);

server.userSays("What is the weather in Lisbon tomorrow?");
const spokenAnswer = await server.ask(2, RELAY_CONTEXT_COPY);
assert.equal(spokenAnswer, "Done.");
assert.equal(delivered.length, 1);
assert.equal(delivered[0]?.request, "What is the weather in Lisbon tomorrow?");
assert.equal(delivered[0]?.shown, "What is the weather in Lisbon tomorrow?");

server.userSays("Book a table for two.");
const wrapped = `${RELAY_CONTEXT_COPY}ell>\n</environment_context>\n<realtime_delegation>\n  <input>Book a table for two.</input>\n</realtime_delegation>`;
await server.ask(3, wrapped);
assert.equal(delivered.length, 2);
assert.equal(delivered[1]?.request, "Book a table for two.");

server.userSays("Send the report to Anna.");
await server.ask(4, "Send the report to Anna.");
assert.equal(delivered.length, 3);
assert.equal(delivered[2]?.request, "Send the report to Anna.");

server.userSays("Call Marta at five.");
await server.ask(5, "<permissions instructions>\nFilesystem sandboxing is read-only.\n</permissions instr");
assert.equal(delivered.length, 4);
assert.equal(delivered[3]?.request, "Call Marta at five.");

await Effect.runPromise(voice.dispose());

await mkdir(OUT, { recursive: true });
const report = {
  threadConfigIncludeEnvironmentContext: server.threadConfig?.include_environment_context,
  contextWithoutSpeech: { answer: silentAnswer, delivered: 0 },
  delivered: delivered.map(({ shown, request }) => ({ shown, request })),
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`Live voice context request e2e passed: ${join(OUT, "report.json")}\n`);
