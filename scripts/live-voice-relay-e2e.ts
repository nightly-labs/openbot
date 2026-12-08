import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { LiveVoice, type LiveVoiceRelayed } from "../src/backend/agent/live-voice";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";

const agent = {
  id: "voice-test-agent",
  name: "Voice test",
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "low",
  threadId: "voice-test-chat",
  workspacePath: "",
  preview: "",
  updatedAt: null,
  avatarSeed: "voice-test",
  avatarHue: null,
  avatarUrl: null,
} satisfies AgentSummary;

interface ClientEvents {
  notification: [AppServerNotification];
  request: [AppServerRequest];
  exit: [Error];
  diagnostic: [string, DiagnosticOrigin?];
  response: [RequestId];
}

class VoiceServer extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "codex";
  running = false;

  start() {
    this.running = true;
  }

  stop() {
    return Effect.sync(() => {
      this.running = false;
    });
  }

  notify() {}

  request<T>(method: string, _params: unknown, decode: ResponseDecoder<T>) {
    return Effect.sync(() => {
      if (method === "thread/start") return decode({ thread: { id: "voice" } });
      if (method === "thread/realtime/start") {
        this.emit("notification", { method: "thread/realtime/sdp", params: { threadId: "voice", sdp: "answer" } });
      }
      return decode({});
    });
  }

  respond(id: RequestId) {
    this.emit("response", id);
  }

  respondError(_id: RequestId) {
    assert.fail("The live voice request failed.");
  }

  transcript(text: string, final = true) {
    this.emit("notification", {
      method: final ? "thread/realtime/transcript/done" : "thread/realtime/transcript/delta",
      params: { threadId: "voice", role: "user", ...(final ? { text } : { delta: text }) },
    });
  }

  async ask(id: RequestId, request: string) {
    const response = once(this, "response", { signal: AbortSignal.timeout(5_000) });
    this.emit("request", {
      method: "item/tool/call",
      id,
      params: { threadId: "voice", namespace: "openbot", tool: "ask_agent", arguments: { request } },
    });
    assert.deepEqual(await response, [id]);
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

try {
  await Effect.runPromise(voice.start({ agentId: agent.id, sdp: "offer" }, null));

  const spoken = "Check my calendar for tomorrow, but leave the evening free.";
  server.transcript("Check my calendar", false);
  const first = server.ask(1, "Check my calendar for tomorrow.");
  server.transcript(spoken);
  await first;
  assert.equal(delivered.at(-1)?.shown, spoken);
  assert.equal(delivered.at(-1)?.request, spoken, "The agent must receive the complete request.");

  await server.ask(2, "Check my calendar for tomorrow.");
  assert.equal(delivered.length, 1, "A repeated tool call must reuse the first answer.");

  const fresh = "Actually, just check Friday.";
  server.transcript(fresh);
  await server.ask(3, "Check my calendar for tomorrow.");
  assert.equal(delivered.at(-1)?.request, fresh, "New speech must take priority over a stale tool call.");

  await server.ask(4, "What time is it?");
  assert.equal(delivered.at(-1)?.request, "What time is it?", "Use the tool request if there is no transcript.");

  server.transcript("Check the", false);
  await server.ask(5, "Check the train schedule.");
  assert.equal(
    delivered.at(-1)?.request,
    "Check the train schedule.",
    "An unfinished transcript must not cut off the request.",
  );

  const directory = ".openbot-build/live-voice-relay-e2e";
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "report.json"), JSON.stringify({ delivered }, null, 2));
} finally {
  await Effect.runPromise(voice.dispose());
}
