import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { AgentSummary, GeminiLiveAsk, GeminiLiveEvent, GeminiLiveSession } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { plugin } from "bun";
import { Effect } from "effect";
import { GeminiLiveVoice } from "../src/backend/agent/gemini-live-voice";

const OUT = resolve(import.meta.dirname, "../.openbot-build/gemini-live-transcript-settle-e2e");
const GEMINI_LIVE_STORE = resolve(
  import.meta.dirname,
  "../src/renderer/src/features/conversation/stores/gemini-live-conversation-store.ts",
);

plugin({
  name: "gemini-live-transcript-settle-shared-ui",
  setup(build) {
    build.module("@openbot/ui", () => ({
      loader: "object",
      exports: { toast: { error: () => undefined, dismiss: () => undefined } },
    }));
  },
});

const agent = {
  id: "gemini-voice-agent",
  name: "Ada",
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "low",
  threadId: "gemini-voice-chat",
  workspacePath: "",
  preview: "",
  updatedAt: null,
  avatarSeed: "gemini-voice",
  avatarHue: null,
  avatarUrl: null,
} satisfies AgentSummary;

const checks: { name: string; passed: boolean }[] = [];
function check(name: string, passed: boolean, detail?: unknown): void {
  checks.push({ name, passed });
  process.stdout.write(`${passed ? "PASS" : "FAIL"} ${name}\n`);
  if (!passed) assert.fail(`${name}: ${JSON.stringify(detail)}`);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const field = (value: Json | undefined, ...path: string[]): Json | undefined =>
  path.reduce<Json | undefined>((at, key) => (isObject(at) ? at[key] : undefined), value);

const tokenBodies: Json[] = [];
function geminiVoice(refuseTurnEnd: boolean): GeminiLiveVoice {
  return new GeminiLiveVoice({
    agent: () => agent,
    apiKey: () => "gemini-test-key",
    send: () => Effect.succeed("delivery"),
    reply: () => null,
    emit: () => undefined,
    redact: (text) => text,
    fetch: async (_input, init) => {
      const body: Json = JSON.parse(String(init.body));
      tokenBodies.push(body);
      const tuned = field(body, "bidiGenerateContentSetup", "realtimeInputConfig") !== undefined;
      if (refuseTurnEnd && tuned)
        return Response.json(
          {
            error: {
              code: 400,
              message:
                "Invalid JSON payload received. Unknown name \"realtimeInputConfig\" at 'bidi_generate_content_setup'.",
              status: "INVALID_ARGUMENT",
            },
          },
          { status: 400 },
        );
      return Response.json({ name: `auth_tokens/token-${tokenBodies.length}` });
    },
  });
}

const tuned = await Effect.runPromise(geminiVoice(false).start(agent.id));
const tunedSetup: Json = JSON.parse(tuned.setup);
const turnEnd = field(tunedSetup, "setup", "realtimeInputConfig", "automaticActivityDetection");
check(
  "the locked Gemini setup waits longer through a pause before it ends the user's turn",
  field(turnEnd, "endOfSpeechSensitivity") === "END_SENSITIVITY_LOW" &&
    field(turnEnd, "silenceDurationMs") === 1_500 &&
    field(turnEnd, "startOfSpeechSensitivity") === undefined &&
    JSON.stringify(field(tokenBodies[0], "bidiGenerateContentSetup")) === JSON.stringify(field(tunedSetup, "setup")),
  turnEnd,
);

tokenBodies.length = 0;
const refusingVoice = geminiVoice(true);
const fallback = await Effect.runPromise(refusingVoice.start(agent.id));
check(
  "a Google refusal of the turn-end setting starts the call with Google's default instead of failing",
  tokenBodies.length === 2 &&
    field(tokenBodies[1], "bidiGenerateContentSetup", "realtimeInputConfig") === undefined &&
    field(JSON.parse(fallback.setup), "setup", "realtimeInputConfig") === undefined &&
    fallback.token === "auth_tokens/token-2",
  tokenBodies.length,
);
await Effect.runPromise(refusingVoice.start(agent.id));
check(
  "after one refusal the next call asks Google only once",
  tokenBodies.length === 3 && field(tokenBodies[2], "bidiGenerateContentSetup", "realtimeInputConfig") === undefined,
  tokenBodies.length,
);

let now = 0;
let nextTimer = 1;
const timers = new Map<number, { at: number; run: () => void }>();
function advance(ms: number): void {
  const end = now + ms;
  for (;;) {
    const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
    if (!due) break;
    timers.delete(due[0]);
    now = due[1].at;
    due[1].run();
  }
  now = end;
}
Object.defineProperty(performance, "now", { value: () => now, configurable: true });
Object.assign(globalThis, {
  setTimeout: (run: () => void, ms = 0) => {
    const id = nextTimer++;
    timers.set(id, { at: now + ms, run });
    return id;
  },
  clearTimeout: (id: number | undefined) => {
    if (id !== undefined) timers.delete(id);
  },
  setInterval: () => nextTimer++,
  clearInterval: () => undefined,
});

class AudioNodeStub {
  readonly gain = { value: 1 };
  connect(): void {}
  disconnect(): void {}
  addEventListener(): void {}
  getFloatTimeDomainData(): void {}
}
class AudioContextStub {
  readonly currentTime = 0;
  readonly sampleRate = 48_000;
  readonly destination = new AudioNodeStub();
  createAnalyser = () => new AudioNodeStub();
  createGain = () => new AudioNodeStub();
  createMediaStreamSource = () => new AudioNodeStub();
  createScriptProcessor = () => new AudioNodeStub();
  close = async () => undefined;
}
const track = { enabled: true, stop: () => undefined };
Object.defineProperty(globalThis, "navigator", {
  value: {
    mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }) },
  },
  configurable: true,
});

let socketOpened: (socket: SocketStub) => void = () => undefined;
class SocketStub {
  static readonly OPEN = 1;
  readyState = 0;
  binaryType = "blob";
  readonly sent: string[] = [];
  readonly #listeners = new Map<string, ((event: { data?: string; code?: number; reason?: string }) => void)[]>();
  constructor() {
    queueMicrotask(() => socketOpened(this));
  }
  addEventListener(type: string, listener: (event: { data?: string }) => void): void {
    this.#listeners.set(type, [...(this.#listeners.get(type) ?? []), listener]);
  }
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.readyState = 3;
  }
  emit(type: string, event: { data?: string } = {}): void {
    for (const listener of this.#listeners.get(type) ?? []) listener(event);
  }
  open(): void {
    this.readyState = SocketStub.OPEN;
    this.emit("open");
  }
  receive(message: Json): void {
    this.emit("message", { data: JSON.stringify(message) });
  }
}
Object.assign(globalThis, { AudioContext: AudioContextStub, WebSocket: SocketStub });

const { createRoot } = await import("solid-js");

const asks: GeminiLiveAsk[] = [];
const stops: string[] = [];
const session: GeminiLiveSession = { sessionId: "gemini-session", token: tuned.token, setup: tuned.setup };
const port = {
  startGeminiLive: async () => session,
  askGeminiLive: async (input: GeminiLiveAsk) => {
    asks.push(input);
  },
  stopGeminiLive: async ({ sessionId }: { sessionId: string }) => {
    stops.push(sessionId);
  },
  onGeminiLiveEvent: (_listener: (event: GeminiLiveEvent) => void) => () => undefined,
};

let disposeConversation: () => void = () => undefined;
interface GeminiLiveStoreModule {
  createGeminiLiveConversation(deps: { agentId: string; serverId: string; port: typeof port }): unknown;
}
function isGeminiLiveStoreModule(value: unknown): value is GeminiLiveStoreModule {
  return isDynamicRecord(value) && typeof value.createGeminiLiveConversation === "function";
}
function geminiLiveStoreModule(value: unknown): GeminiLiveStoreModule {
  assert.ok(isGeminiLiveStoreModule(value), "The Gemini live store has no expected exports.");
  return value;
}
const { createGeminiLiveConversation } = geminiLiveStoreModule(await import(pathToFileURL(GEMINI_LIVE_STORE).href));

const socket = await new Promise<SocketStub>((resolveSocket) => {
  socketOpened = resolveSocket;
  createRoot((dispose) => {
    createGeminiLiveConversation({ agentId: agent.id, serverId: "local", port });
    disposeConversation = dispose;
  });
});
socket.open();
socket.receive({ setupComplete: {} });
check(
  "the call sends the turn-end setting to Google",
  field(JSON.parse(socket.sent[0] ?? "null"), "setup", "realtimeInputConfig", "automaticActivityDetection") !==
    undefined,
  socket.sent[0],
);

const heardUser = (ask: GeminiLiveAsk | undefined) =>
  ask?.heard
    .filter((line) => line.role === "user")
    .map((line) => line.text)
    .join(" ");
const toolCall = (id: string, request: string): Json => ({
  toolCall: { functionCalls: [{ id, name: "ask_agent", args: { request } }] },
});
const transcript = (text: string): Json => ({ serverContent: { inputTranscription: { text } } });

socket.receive(transcript("ช่วยเช็ค "));
socket.receive(toolCall("call-1", "check the build"));
socket.receive(transcript("build status แล้วบอกฉันเป็นภาษาไทย"));
check("a tool call waits for the transcript before it sends the request", asks.length === 0, asks);
advance(699);
check("the request waits until the transcript is quiet", asks.length === 0, asks);
advance(1);
check(
  "the transcript that arrives after the tool call stays in the same request",
  asks.length === 1 && asks[0]?.callId === "call-1" && heardUser(asks[0]) === "ช่วยเช็ค build status แล้วบอกฉันเป็นภาษาไทย",
  asks,
);

socket.receive(toolCall("call-2", "keep talking"));
for (let spoken = 0; spoken < 6; spoken += 1) {
  advance(300);
  socket.receive(transcript(`word${spoken} `));
}
advance(199);
check("a long transcript still waits less than 2 s", asks.length === 1, asks.length);
advance(1);
check("the request goes 2 s after the tool call when the transcript does not stop", asks.length === 2, asks.length);

socket.receive(toolCall("call-3", "first question"));
socket.receive(transcript("first question"));
socket.receive(toolCall("call-4", "second question"));
socket.receive(transcript("second question"));
advance(700);
check(
  "each tool call keeps its own transcript",
  asks.length === 4 &&
    asks[2]?.callId === "call-3" &&
    heardUser(asks[2])?.endsWith("first question") === true &&
    asks[3]?.callId === "call-4" &&
    heardUser(asks[3]) === "second question",
  asks.slice(2),
);

const turnComplete: Json = { serverContent: { turnComplete: true } };
socket.receive(transcript("check the "));
socket.receive(toolCall("call-5", "check the build"));
socket.receive({ serverContent: { inputTranscription: { text: "build" }, turnComplete: true } });
check(
  "the end of Gemini's turn sends the waiting request with the transcript that came before it",
  asks.length === 5 && asks[4]?.callId === "call-5" && heardUser(asks[4]) === "check the build",
  asks.slice(4),
);

socket.receive(transcript("deploy it"));
socket.receive(toolCall("call-6", "deploy it"));
socket.receive(turnComplete);
socket.receive(transcript("and then run the tests"));
check(
  "words that the user says after Gemini's turn ends do not join the earlier request",
  asks.length === 6 && asks[5]?.callId === "call-6" && heardUser(asks[5]) === "deploy it",
  asks.slice(5),
);
socket.receive(toolCall("call-7", "run the tests"));
socket.receive({ serverContent: { interrupted: true, inputTranscription: { text: "no, stop" } } });
check(
  "new speech that interrupts Gemini sends the waiting request first",
  asks.length === 7 && asks[6]?.callId === "call-7" && heardUser(asks[6]) === "and then run the tests",
  asks.slice(6),
);
advance(2_000);

socket.receive(toolCall("call-8", "never sent"));
socket.receive(transcript("words before the call ends"));
disposeConversation();
advance(5_000);
check(
  "ending the call drops the waiting request",
  asks.length === 7 && stops.includes(session.sessionId) && timers.size === 0,
  { asks: asks.length, stops, timers: timers.size },
);

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks, asks }, null, 2)}\n`);
process.stdout.write(
  `Gemini live transcript settle E2E passed: ${checks.length} checks. Report: ${join(OUT, "report.json")}\n`,
);
