import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentSummary, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { LiveVoice, type LiveVoiceRelayed } from "../src/backend/agent/live-voice";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import {
  type AppServerNotification,
  type AppServerRequest,
  getString,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";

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
  speech: [string];
}

class VoiceServer extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "codex";
  running = false;
  readonly spoken: string[] = [];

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
      if (method === "thread/start") return decode({ thread: { id: "voice" } });
      if (method === "thread/realtime/start") {
        this.emit("notification", { method: "thread/realtime/sdp", params: { threadId: "voice", sdp: "answer" } });
      }
      if (method === "thread/realtime/appendSpeech") {
        const text = getString(params, "text");
        assert.ok(text);
        this.spoken.push(text);
        this.emit("speech", text);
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
const progressText = "I am checking the train schedule.";
let progressCase = false;
let replyReady = true;
let snapshot: ConversationSnapshot | undefined;
const voice: LiveVoice = new LiveVoice({
  agent: () => agent,
  relay: () => Effect.succeed({ client: server, model: agent.model, effort: agent.reasoningEffort }),
  send: (_agentId, relayed) =>
    Effect.sync(() => {
      if (progressCase) {
        const progress: ConversationMessage = {
          id: "msg_1",
          turnId: "progress-turn",
          author: "assistant",
          itemType: "commentary",
          status: "completed",
          text: progressText,
          createdAt: new Date().toISOString(),
        };
        snapshot = {
          agentId: agent.id,
          threadId: agent.threadId,
          activeTurnId: "progress-turn",
          revision: 1,
          messages: [{ ...progress, id: "msg_2", turnId: "other-turn", text: "Unrelated work." }, progress],
        };
        voice.observe({ type: "conversation", snapshot });
      }
      delivered.push(relayed);
      return String(delivered.length);
    }),
  reply: () => (replyReady ? { success: true, text: "Done." } : null),
  turn: () => (progressCase ? "progress-turn" : null),
  snapshot: () => snapshot,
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

  progressCase = true;
  replyReady = false;
  const spokenUpdate = once(server, "speech", { signal: AbortSignal.timeout(5_000) });
  server.transcript("Find the updated train schedule.");
  const finalReply = server.ask(6, "Find the updated train schedule.");
  await Promise.race([spokenUpdate, finalReply]);
  assert.deepEqual(
    server.spoken,
    [progressText],
    "Say the active turn's progress even when it arrives during delivery.",
  );
  assert.ok(snapshot);
  voice.observe({ type: "conversation", snapshot });
  replyReady = true;
  voice.observe({
    type: "turn-completed",
    agentId: agent.id,
    threadId: agent.threadId,
    turnId: "progress-turn",
    status: "completed",
  });
  await finalReply;
  assert.deepEqual(server.spoken, [progressText], "Say each progress update only once.");

  const directory = ".openbot-build/live-voice-relay-e2e";
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "report.json"), JSON.stringify({ delivered, spoken: server.spoken }, null, 2));
} finally {
  await Effect.runPromise(voice.dispose());
}
