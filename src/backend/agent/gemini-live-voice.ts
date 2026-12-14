import { randomUUID } from "node:crypto";
import {
  type AgentEvent,
  type AgentSummary,
  GEMINI_LIVE_PROVIDER_NAME,
  type GeminiLiveAsk,
  type GeminiLiveEvent,
  type GeminiLiveLine,
  type GeminiLiveSession,
} from "@openbot/contracts/ipc";
import { speechTextFromMarkdown } from "@openbot/contracts/speech-text";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option, Result, Schema } from "effect";
import { readLimitedBody } from "../limited-body";
import type { LiveVoiceOwner, LiveVoiceRelayed, LiveVoiceReply } from "./live-voice";
import { openBotVoicePersonality } from "./openbot-personality";

const GEMINI_LIVE_MODEL = "gemini-4-live";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com";
const TOKEN_TIMEOUT_MS = 20_000;
const TOKEN_BODY_LIMIT = 64 * 1024;
const SESSION_TOKEN_MS = 30 * 60_000;
const NEW_SESSION_TOKEN_MS = 60_000;
const REASON_LIMIT = 160;
const VOICE_NAME_LIMIT = 80;
const HEARD_LINE_LIMIT = 20;
const ANSWER_LIMIT = 100_000;
const ASK_TOOL = "ask_agent";
const RELAY_VERBATIM_BYTES = 600;
const LONG_ANSWER_MARK = "[long answer]";
const ANSWERED_MARK = "[already answered]";
const EMPTY_REQUEST = "The request is empty.";
const SUMMARY_RULES =
  "its most important facts in 150 words or fewer, in the language of the answer. " +
  "Use only facts from the answer, and never add or change one. " +
  "Use plain sentences without links, lists, formatting or code. " +
  "End with one sentence that says that the full answer is in the chat. ";
const RELAY_INSTRUCTIONS =
  "You relay requests. For every user request, call ask_agent exactly once with the user's complete request " +
  "in the user's own words, as you heard them. Do not shorten or summarize it, and add no question of your own. " +
  "Never answer on your own. After the call, say nothing until its result comes, unless the user speaks again. " +
  "The result is the agent's answer, and you say it aloud. " +
  `If the first line of the result is ${LONG_ANSWER_MARK}, the answer is too long for the voice: say ` +
  SUMMARY_RULES +
  "If the result has no such first line, say the complete result word for word and nothing else: " +
  "do not shorten it, and do not change its form. " +
  `Only when the result is ${ANSWERED_MARK}, the agent already answered this request: ` +
  "say nothing, and wait until the user speaks again.";

const logger = createOpenBotLogger("gemini-live-voice");

class GeminiLiveVoiceFailed extends Schema.TaggedError<GeminiLiveVoiceFailed>()("GeminiLiveVoiceFailed", {
  cause: Schema.Defect(),
}) {}

const failure = (text: string) => new GeminiLiveVoiceFailed({ cause: new Error(text) });

const decodeToken = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Struct({ name: Schema.String })));
const decodeGoogleError = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      error: Schema.Struct({
        message: Schema.optionalKey(Schema.String),
        status: Schema.optionalKey(Schema.String),
      }),
    }),
  ),
);

export type GeminiLiveFetch = (input: string, init: RequestInit) => Promise<Response>;

export interface GeminiLiveVoiceHooks {
  agent(agentId: string): AgentSummary;
  apiKey(): string | null;
  send(
    agentId: string,
    relayed: LiveVoiceRelayed,
    sender: LiveVoiceOwner["sender"],
  ): Effect.Effect<string, { readonly cause: unknown }>;
  reply(agentId: string, deliveryId: string): LiveVoiceReply | null;
  emit(event: GeminiLiveEvent, memberId: string | null): void;
  redact(text: string): string;
  fetch?: GeminiLiveFetch;
  apiUrl?: string;
}

interface GeminiSession {
  readonly id: string;
  readonly agentId: string;
  readonly owner: LiveVoiceOwner | null;
  readonly calls: Set<string>;
  lastAsk: { readonly words: string; readonly deliveryId: string; readonly awaitingTranscript: boolean } | null;
  readonly skippedHeard: GeminiLiveLine[];
}

interface PendingAsk {
  readonly session: GeminiSession;
  readonly callIds: string[];
  deliveryId: string | null;
  readonly words: string;
}

const requestWords = (text: string) =>
  text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function geminiLiveSetup(agentName: string) {
  return {
    model: `models/${GEMINI_LIVE_MODEL}`,
    generationConfig: { responseModalities: ["AUDIO"] },
    systemInstruction: { parts: [{ text: `${RELAY_INSTRUCTIONS}\n\n${openBotVoicePersonality(agentName)}` }] },
    tools: [
      {
        functionDeclarations: [
          {
            name: ASK_TOOL,
            description: "Pass the user's spoken request to the agent. The result is the agent's answer.",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: { request: { type: "STRING", description: "The user's request, verbatim." } },
              required: ["request"],
            },
          },
        ],
      },
    ],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    sessionResumption: {},
    contextWindowCompression: { slidingWindow: {} },
  };
}

export class GeminiLiveVoice {
  readonly #hooks: GeminiLiveVoiceHooks;
  readonly #sessions = new Map<string, GeminiSession>();
  readonly #asks = new Set<PendingAsk>();
  readonly #starts = new Map<string | null, number>();

  constructor(hooks: GeminiLiveVoiceHooks) {
    this.#hooks = hooks;
  }

  available(): boolean {
    return this.#hooks.apiKey() !== null;
  }

  readonly start = Effect.fn("GeminiLiveVoice.start")(function* (
    this: GeminiLiveVoice,
    agentId: string,
    owner: LiveVoiceOwner | null = null,
  ) {
    const agent = yield* Effect.try({
      try: () => this.#hooks.agent(agentId),
      catch: (cause) => new GeminiLiveVoiceFailed({ cause }),
    });
    const key = this.#hooks.apiKey();
    if (!key)
      return yield* failure(
        owner
          ? sourceText("error.voice.geminiLive.serverKeyRequired")
          : sourceText("error.voice.cloud.keyRequired", { provider: GEMINI_LIVE_PROVIDER_NAME }),
      );
    const memberId = owner?.memberId ?? null;
    for (const session of [...this.#sessions.values()])
      if ((session.owner?.memberId ?? null) === memberId) this.#end(session, null);
    const start = (this.#starts.get(memberId) ?? 0) + 1;
    this.#starts.set(memberId, start);
    const name = this.#hooks
      .redact(agent.name.replace(/["\s]+/g, " ").trim())
      .slice(0, VOICE_NAME_LIMIT)
      .trim();
    const setup = geminiLiveSetup(name);
    const token = yield* this.#token(key, setup, owner !== null);
    if (start !== this.#starts.get(memberId)) return yield* failure(sourceText("error.voice.live.disconnected"));
    const session: GeminiSession = {
      id: randomUUID(),
      agentId: agent.id,
      owner,
      calls: new Set(),
      lastAsk: null,
      skippedHeard: [],
    };
    this.#sessions.set(session.id, session);
    return { sessionId: session.id, token, setup: JSON.stringify({ setup }) } satisfies GeminiLiveSession;
  });

  readonly ask = Effect.fn("GeminiLiveVoice.ask")(function* (
    this: GeminiLiveVoice,
    input: GeminiLiveAsk,
    memberId: string | null = null,
  ) {
    const session = this.#sessions.get(input.sessionId);
    if (!session || (session.owner?.memberId ?? null) !== memberId)
      return yield* failure(sourceText("error.voice.live.disconnected"));
    if (session.calls.has(input.callId)) return;
    session.calls.add(input.callId);
    const request = input.request.trim();
    if (!request) {
      this.#answer(session, [input.callId], { success: false, text: EMPTY_REQUEST });
      return;
    }
    const words = requestWords(request);
    const same = [...this.#asks].find((ask) => ask.session === session && ask.words === words);
    if (same) {
      same.callIds.push(input.callId);
      return;
    }
    const newHeard = heardLines(input.heard);
    const last = session.lastAsk;
    const firstUser = newHeard.findIndex((line) => line.role === "user");
    if (last?.awaitingTranscript && firstUser >= 0) {
      if (requestWords(newHeard[firstUser]?.text ?? "") === last.words) newHeard.splice(firstUser, 1);
      session.lastAsk = { ...last, awaitingTranscript: false };
    }
    if (
      last?.words === words &&
      !newHeard.some((line) => line.role === "user") &&
      this.#hooks.reply(session.agentId, last.deliveryId)?.success !== false
    ) {
      session.skippedHeard.push(...newHeard);
      session.skippedHeard.splice(0, session.skippedHeard.length - HEARD_LINE_LIMIT);
      this.#sendResult(session, [input.callId], true, ANSWERED_MARK);
      return;
    }
    const skipped = session.skippedHeard.splice(0);
    const heard = [...skipped, ...newHeard].slice(-HEARD_LINE_LIMIT);
    const pending: PendingAsk = { session, callIds: [input.callId], deliveryId: null, words };
    this.#asks.add(pending);
    const said = heard.flatMap((line) => (line.role === "user" ? [line.text] : [])).join("\n");
    const sent = yield* this.#hooks
      .send(session.agentId, { shown: said || request, request, heard }, session.owner?.sender)
      .pipe(Effect.result);
    if (!this.#asks.has(pending)) return;
    if (Result.isFailure(sent)) {
      this.#asks.delete(pending);
      session.skippedHeard.unshift(...skipped);
      session.skippedHeard.splice(0, session.skippedHeard.length - HEARD_LINE_LIMIT);
      const cause = sent.failure.cause;
      this.#answer(session, pending.callIds, {
        success: false,
        text: cause instanceof Error ? cause.message : String(cause),
      });
      return;
    }
    pending.deliveryId = sent.success;
    session.lastAsk = { words, deliveryId: sent.success, awaitingTranscript: !said };
    this.#settle();
  });

  stop(sessionId: string, memberId: string | null = null): Effect.Effect<void> {
    return Effect.sync(() => {
      const session = this.#sessions.get(sessionId);
      if (session && (session.owner?.memberId ?? null) === memberId) this.#end(session, null);
    });
  }

  observe(event: AgentEvent): void {
    if (this.#asks.size === 0) return;
    if (event.type === "queue-changed" || event.type === "turn-completed") this.#settle();
  }

  dispose(): void {
    for (const session of [...this.#sessions.values()]) this.#end(session, null);
  }

  #settle(): void {
    for (const ask of [...this.#asks]) {
      if (ask.deliveryId === null) continue;
      const reply = this.#hooks.reply(ask.session.agentId, ask.deliveryId);
      if (!reply) continue;
      this.#asks.delete(ask);
      this.#answer(ask.session, ask.callIds, reply);
    }
  }

  #answer(session: GeminiSession, callIds: readonly string[], reply: LiveVoiceReply): void {
    const text = toolText({ ...reply, text: this.#hooks.redact(reply.text) }).slice(0, ANSWER_LIMIT);
    this.#sendResult(session, callIds, reply.success, text);
  }

  #sendResult(session: GeminiSession, callIds: readonly string[], success: boolean, text: string): void {
    if (!this.#sessions.has(session.id)) return;
    for (const callId of callIds)
      this.#hooks.emit(
        { type: "answer", sessionId: session.id, callId, success, text },
        session.owner?.memberId ?? null,
      );
  }

  #end(session: GeminiSession, error: string | null): void {
    if (!this.#sessions.delete(session.id)) return;
    for (const ask of this.#asks) if (ask.session === session) this.#asks.delete(ask);
    this.#hooks.emit({ type: "ended", sessionId: session.id, error }, session.owner?.memberId ?? null);
  }

  #token(
    key: string,
    setup: ReturnType<typeof geminiLiveSetup>,
    serverKey: boolean,
  ): Effect.Effect<string, GeminiLiveVoiceFailed> {
    const fetcher = this.#hooks.fetch ?? fetch;
    const url = `${this.#hooks.apiUrl ?? GEMINI_API_URL}/v1beta/auth_tokens`;
    const now = Date.now();
    const body = JSON.stringify({
      uses: 1,
      expireTime: new Date(now + SESSION_TOKEN_MS).toISOString(),
      newSessionExpireTime: new Date(now + NEW_SESSION_TOKEN_MS).toISOString(),
      bidiGenerateContentSetup: setup,
    });
    const unreadable = () => failure(sourceText("error.voice.geminiLive.badAnswer"));
    return Effect.acquireUseRelease(
      Effect.sync(() => new AbortController()),
      (controller) =>
        Effect.gen({ self: this }, function* () {
          const response = yield* Effect.tryPromise({
            try: () =>
              fetcher(url, {
                method: "POST",
                headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
                body,
                redirect: "manual",
                signal: controller.signal,
              }),
            catch: () => failure(sourceText("error.voice.speech.providerUnreachable", { provider: "Google" })),
          });
          const text = (yield* readLimitedBody(response, TOKEN_BODY_LIMIT, unreadable)).toString("utf8");
          if (!response.ok) return yield* this.#refusal(response.status, text, key, serverKey);
          return yield* Option.match(decodeToken(text), {
            onNone: () => Effect.fail(unreadable()),
            onSome: ({ name }) => (name ? Effect.succeed(name) : Effect.fail(unreadable())),
          });
        }).pipe(
          Effect.timeoutOrElse({
            duration: TOKEN_TIMEOUT_MS,
            orElse: () =>
              Effect.fail(failure(sourceText("error.voice.speech.providerUnreachable", { provider: "Google" }))),
          }),
        ),
      (controller) => Effect.sync(() => controller.abort()),
    );
  }

  #refusal(status: number, body: string, key: string, serverKey: boolean): Effect.Effect<never, GeminiLiveVoiceFailed> {
    const detail = Option.getOrUndefined(decodeGoogleError(body))?.error;
    const message = this.#hooks.redact((detail?.message ?? "").replaceAll(key, "…")).trim();
    logger.warn(`Google refused a Gemini live voice token with HTTP ${status}.`, {
      status: detail?.status ?? null,
      reason: message.slice(0, 1_000),
    });
    const provider = GEMINI_LIVE_PROVIDER_NAME;
    if (status === 401 || (status === 400 && /\bapi key\b/i.test(message)))
      return Effect.fail(
        failure(
          serverKey
            ? sourceText("error.voice.geminiLive.serverKeyRejected")
            : sourceText("error.voice.cloud.keyRejected", { provider }),
        ),
      );
    if (status === 429)
      return Effect.fail(
        failure(
          sourceText(/\bquota\b/i.test(message) ? "error.voice.cloud.quotaExceeded" : "error.voice.cloud.rateLimited", {
            provider,
          }),
        ),
      );
    if (status === 404) return Effect.fail(failure(sourceText("error.voice.geminiLive.unavailable")));
    const reason = Array.from(message || `HTTP ${status}`)
      .slice(0, REASON_LIMIT)
      .join("");
    return Effect.fail(failure(sourceText("error.voice.geminiLive.failed", { reason })));
  }
}

function heardLines(lines: readonly GeminiLiveLine[]): GeminiLiveLine[] {
  return lines
    .map((line) => ({ role: line.role, text: line.text.trim() }))
    .filter((line) => line.text)
    .slice(-HEARD_LINE_LIMIT);
}

function toolText(reply: LiveVoiceReply): string {
  if (reply.success && Buffer.byteLength(reply.text) > RELAY_VERBATIM_BYTES)
    return `${LONG_ANSWER_MARK}\n${reply.text}`;
  return (reply.success && speechTextFromMarkdown(reply.text)) || reply.text;
}
