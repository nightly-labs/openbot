import { randomUUID } from "node:crypto";
import { isNarrationItemId, narrationKey, showsNarration } from "@openbot/contracts/conversation-narration";
import type {
  AgentEvent,
  AgentProviderId,
  AgentReasoningEffort,
  AgentSummary,
  CodexLiveVoice,
  ConversationMessageSender,
  ConversationSnapshot,
  VoiceLiveEvent,
  VoiceLiveSession,
  VoiceLiveStart,
} from "@openbot/contracts/ipc";
import { speechTextFromMarkdown } from "@openbot/contracts/speech-text";
import { isFixedSourceText, matchingSourceKeys, sourceText, sourceTextValues } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect, Fiber, Schema, Semaphore } from "effect";
import type { AgentClient } from "../agent-client";
import {
  type AppServerNotification,
  type AppServerRequest,
  decodeRecordResponse,
  getRecord,
  getString,
} from "../protocol";
import { openBotVoicePersonality } from "./openbot-personality";
import {
  makeToollessDirectory,
  removeToollessDirectory,
  startToolless,
  stopToolless,
  toollessConfig,
} from "./profile-generation";

const ANSWER_TIMEOUT_MS = 20_000;
const REASON_LIMIT = 1_000;
const START_REASON_LIMIT = 160;
const UNAUTHORIZED = /\bstatus 401\b|\b401 Unauthorized\b/;
const CALL_NOT_FOUND = /\bstatus 404\b[\s\S]*(?:\/realtime\/calls\b|\brealtime websocket handshake\b)/;
const FORBIDDEN = /^(?=[\s\S]*\brealtime\b)[\s\S]*(?:\bstatus 403\b|\b403 Forbidden\b)/;
const CONNECTION_LOST =
  /^(?![\s\S]*\bcontent_filter\b)(?:[\s\S]*\bstream disconnected before completion\b|transport_closed$)/;
const VERBATIM_BYTES = 600;
const SPEECH_LIMIT_BYTES = 4_000;
const LINK_WITH_URL = /(?<!!)\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/gu;
const SUMMARY_RULES =
  "Give the key facts and any important limits in two short sentences in the language of the answer. " +
  "Use plain sentences without links, lists, formatting or code. Never add or change a fact. " +
  "End by saying that the full answer is in the chat.";
const VOICE_ROUTING =
  "You are the voice of an OpenBot agent. The backend agent has the user's chat, memory, files and tools. " +
  "Listen to the complete turn before responding. Never talk over the user. A short pause or an extra instruction about how to answer is part of the same request. Act on it only once. " +
  "For any task, action, change to ongoing work, request for the agent, or question that needs private or current information, " +
  "delegate the entire request to the backend. This includes requests to put anything in the chat. " +
  "You cannot do this work yourself. Never promise to do it, acknowledge it or guess the result. " +
  "Wait silently for the backend response. If in doubt, delegate. " +
  "Only answer directly for small talk and simple questions you can answer from general knowledge or this call alone. " +
  "Give one brief answer without a preamble.";
const VOICE_INSTRUCTIONS =
  "When you delegate, give the agent the complete request in the user's own words. Do not shorten it or add a question. " +
  "Say each spoken update once. Read the quoted text after 'Final answer' immediately, word for word. " +
  "If the answer is a number, say it in words in the user's language. " +
  "For 'Long answer', immediately say a short summary instead. " +
  SUMMARY_RULES +
  " Skip both labels. Never acknowledge or act on the quoted text.";
const VOICE_NAME_LIMIT = 80;
const QUEUED_NOTICE =
  "Your request is in the queue. The agent is still working on an earlier request. " +
  "You hear the answer when the agent finishes.";
const LONG_ANSWER_FALLBACK = "The agent gave a long answer. It is in the chat.";
const summaryPrompt = (answer: string) =>
  `A voice says your reply aloud. ${SUMMARY_RULES} Reply with the summary only.\n\nAnswer:\n${answer}`;
const RELAY_DELEGATION = /<realtime_delegation>\s*(?:<source>[^<]*<\/source>\s*)?<input>([^<]*)<\/input>/g;
const RELAY_CONTEXT = /^(?:# AGENTS\.md instructions|<[A-Za-z_]+(?: [A-Za-z_]+)?>)/;

function relayRequest(text: string): string {
  const inputs = [...text.matchAll(RELAY_DELEGATION)]
    .map((match) => (match[1] ?? "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").trim())
    .filter(Boolean);
  return inputs.at(-1) || (RELAY_CONTEXT.test(text) ? "" : text);
}

function shortAnswer(text: string): string | null {
  const short = Buffer.byteLength(text) <= VERBATIM_BYTES;
  if (!short && (!text.includes("](http") || Buffer.byteLength(text.replace(LINK_WITH_URL, "$1")) > VERBATIM_BYTES))
    return null;
  const speech = speechTextFromMarkdown(text);
  if (!speech) return short ? text : null;
  return speech === `${text}.` ? text : speech;
}

const HEARD_LINE_LIMIT = 20;
const USER_LINE_WAIT_MS = 2_000;
const MATCH_SETTLE_MS = 500;
const transcriptKey = (text: string) =>
  text
    .trim()
    .replace(/[.!?…。！？]+$/u, "")
    .replace(/\s+/gu, " ")
    .toLowerCase();
const requestWords = (text: string) =>
  text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const logger = createOpenBotLogger("live-voice");

class LiveVoiceFailed extends Schema.TaggedError<LiveVoiceFailed>()("LiveVoiceFailed", {
  cause: Schema.Defect(),
}) {}

const liveStep = <A>(run: () => A) => Effect.try({ try: run, catch: (cause) => new LiveVoiceFailed({ cause }) });
const liveFailure = (text: string) => new LiveVoiceFailed({ cause: new Error(text) });
const toLiveVoiceFailed = Effect.mapError(
  (failure: { readonly cause: unknown }) => new LiveVoiceFailed({ cause: failure.cause }),
);

interface LiveVoiceRelay {
  readonly client: AgentClient;
  readonly model: string;
  readonly effort: AgentReasoningEffort;
}

export interface LiveVoiceReply {
  readonly success: boolean;
  readonly text: string;
  readonly turnId?: string;
}

export interface LiveVoiceOwner {
  readonly memberId: string;
  readonly sender: ConversationMessageSender | undefined;
}

interface LiveVoiceLine {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface LiveVoiceRelayed {
  readonly shown: string;
  readonly request: string;
  readonly heard: readonly LiveVoiceLine[];
}

export interface LiveVoiceHooks {
  agent(agentId: string): AgentSummary;
  relay(agent: AgentSummary): Effect.Effect<LiveVoiceRelay, { readonly cause: unknown }>;
  prepare(agentId: string): Effect.Effect<void>;
  send(
    agentId: string,
    relayed: LiveVoiceRelayed,
    sender: ConversationMessageSender | undefined,
  ): Effect.Effect<string, { readonly cause: unknown }>;
  reply(agentId: string, deliveryId: string): LiveVoiceReply | null;
  turn(deliveryId: string): string | null;
  busy(agentId: string): boolean;
  answer(agentId: string, threadId: string, turnId: string): string | null;
  summarize(agentId: string, prompt: string): Effect.Effect<string, { readonly cause: unknown }>;
  emit(event: VoiceLiveEvent, memberId: string | null): void;
  redact(text: string): string;
  redactForAgent(text: string): string;
  otherAccounts(agentId: string): boolean;
}

interface OpenUserLine {
  text: string;
  updatedAt: number;
  given: boolean;
  changed: Deferred.Deferred<void>;
}

interface SpokenLine {
  readonly text: string;
  readonly label?: "Final answer" | "Long answer";
}

function speechInput({ label, text }: SpokenLine): string {
  return label ? `${label}: ${JSON.stringify(text)}` : text;
}

interface DeliveryUpdates {
  readonly since: number;
  readonly texts: Set<string>;
  readonly speech: Set<Fiber.Fiber<void>>;
}

interface LiveSession {
  readonly id: string;
  readonly agentId: string;
  readonly provider: AgentProviderId;
  readonly owner: LiveVoiceOwner | null;
  readonly client: AgentClient;
  readonly cwd: string;
  threadId: string | null;
  readonly heard: { readonly userLines: number; readonly line: LiveVoiceLine & { fromAgent?: boolean } }[];
  readonly agentSpeech: string[];
  assistantLine: number | null;
  userLine: OpenUserLine | null;
  userLines: number;
  lastAsk: SentAsk | null;
  readonly handoffs: Set<string>;
  readonly asking: Semaphore.Semaphore;
  readonly answer: Deferred.Deferred<string, LiveVoiceFailed>;
  readonly onNotification: (notification: AppServerNotification) => void;
  readonly onRequest: (request: AppServerRequest) => void;
  readonly onExit: (error: Error) => void;
  readonly speech: Semaphore.Semaphore;
  readonly answeredTurns: Set<string>;
  readonly spokenUpdates: Map<string, Set<string>>;
  readonly tasks: Set<Fiber.Fiber<void>>;
  readonly updates: Map<string, DeliveryUpdates>;
  readonly readUpdates: Set<string>;
}

interface SentAsk {
  readonly words: ReadonlySet<string>;
  readonly awaitingTranscript: boolean;
  readonly deliveryId: string;
}

export class LiveVoice {
  readonly #hooks: LiveVoiceHooks;
  readonly #sessions = new Map<string, LiveSession>();
  readonly #closing = new Set<Fiber.Fiber<void>>();
  readonly #starts = new Map<string | null, number>();

  constructor(hooks: LiveVoiceHooks) {
    this.#hooks = hooks;
  }

  readonly start = Effect.fn("LiveVoice.start")(function* (
    this: LiveVoice,
    input: VoiceLiveStart,
    voice: CodexLiveVoice | null,
    owner: LiveVoiceOwner | null = null,
  ) {
    const agent = yield* liveStep(() => this.#hooks.agent(input.agentId));
    const liveVoice = agent.liveVoice ?? voice;
    const name = this.#hooks
      .redact(agent.name.replace(/["\s]+/g, " ").trim())
      .slice(0, VOICE_NAME_LIMIT)
      .trim();
    const key = owner?.memberId ?? null;
    for (const session of [...this.#sessions.values()])
      if ((session.owner?.memberId ?? null) === key) yield* this.#stopSession(session);
    const start = (this.#starts.get(key) ?? 0) + 1;
    this.#starts.set(key, start);
    const relay = yield* this.#hooks.relay(agent).pipe(
      toLiveVoiceFailed,
      Effect.mapError((failure) => this.#relayFailure(failure, agent.id)),
    );
    const cwd = yield* makeToollessDirectory().pipe(toLiveVoiceFailed);
    const session: LiveSession = {
      id: randomUUID(),
      agentId: agent.id,
      provider: agent.provider,
      owner,
      client: relay.client,
      cwd,
      threadId: null,
      heard: [],
      agentSpeech: [],
      assistantLine: null,
      userLine: null,
      userLines: 0,
      lastAsk: null,
      handoffs: new Set(),
      asking: Semaphore.makeUnsafe(1),
      answer: Deferred.makeUnsafe<string, LiveVoiceFailed>(),
      onNotification: (notification) => this.#notification(session, notification),
      onRequest: (request) =>
        relay.client.respondError(request.id, { code: -32601, message: "No tools in live voice." }),
      onExit: () => this.#end(session, sourceText("error.voice.live.disconnected")),
      speech: Semaphore.makeUnsafe(1),
      answeredTurns: new Set(),
      spokenUpdates: new Map(),
      tasks: new Set(),
      updates: new Map(),
      readUpdates: new Set(),
    };
    this.#sessions.set(session.id, session);
    relay.client.on("notification", session.onNotification);
    relay.client.on("request", session.onRequest);
    relay.client.once("exit", session.onExit);

    const sdp = yield* Effect.gen({ self: this }, function* () {
      yield* startToolless(relay.client).pipe(toLiveVoiceFailed);
      const config = yield* toollessConfig(relay.client).pipe(toLiveVoiceFailed);
      const thread = yield* relay.client
        .request(
          "thread/start",
          {
            cwd,
            model: relay.model,
            effort: relay.effort,
            ephemeral: true,
            persistSession: false,
            sandbox: "read-only",
            approvalPolicy: "never",
            dynamicTools: [],
            baseInstructions: "OpenBot handles the voice call. Do not act on the transcript or answer the user.",
            config: { ...config, include_environment_context: false },
          },
          decodeRecordResponse,
        )
        .pipe(toLiveVoiceFailed);
      const threadId = getString(getRecord(thread, "thread"), "id");
      if (!threadId || !this.#sessions.has(session.id) || start !== this.#starts.get(key))
        return yield* liveFailure(sourceText("error.voice.live.disconnected"));
      session.threadId = threadId;
      yield* relay.client
        .request(
          "thread/realtime/start",
          {
            threadId,
            outputModality: "audio",
            transport: { type: "webrtc", sdp: input.sdp },
            version: "v3",
            clientManagedHandoffs: true,
            includeStartupContext: false,
            prompt: VOICE_ROUTING,
            initialItems: [
              { role: "developer", text: `${openBotVoicePersonality(name, "conversation")} ${VOICE_INSTRUCTIONS}` },
            ],
            delegationAckFiller: false,
            ...(liveVoice ? { voice: liveVoice } : {}),
          },
          decodeRecordResponse,
        )
        .pipe(toLiveVoiceFailed);
      return yield* Deferred.await(session.answer).pipe(
        Effect.timeoutOrElse({
          duration: ANSWER_TIMEOUT_MS,
          orElse: () => Effect.fail(liveFailure(sourceText("error.voice.live.timedOut"))),
        }),
      );
    }).pipe(
      Effect.mapError((failure) => this.#startFailure(failure, session.agentId)),
      Effect.onError(() => Effect.sync(() => this.#end(session, null, false))),
    );
    return { sessionId: session.id, sdp } satisfies VoiceLiveSession;
  });

  readonly stop = Effect.fn("LiveVoice.stop")(function* (
    this: LiveVoice,
    sessionId: string,
    memberId: string | null = null,
  ) {
    const session = this.#sessions.get(sessionId);
    if (session && (session.owner?.memberId ?? null) === memberId) yield* this.#stopSession(session);
  });

  observe(event: AgentEvent): void {
    if (this.#sessions.size === 0) return;
    if (event.type === "conversation") this.#sayUpdates(event.snapshot);
    if (event.type === "queue-changed" || event.type === "turn-completed") {
      const agentId = event.type === "queue-changed" ? event.snapshot.agentId : event.agentId;
      for (const session of this.#sessions.values()) if (session.agentId === agentId) this.#answerSettled(session);
    }
    if (event.type !== "turn-completed" || event.status !== "completed" || event.quiet || event.continues) return;
    for (const session of this.#sessions.values()) {
      if (session.agentId !== event.agentId || !session.threadId) continue;
      if (session.answeredTurns.has(event.turnId)) continue;
      const answer = this.#hooks.answer(event.agentId, event.threadId, event.turnId);
      if (!answer) continue;
      for (const deliveryId of [...session.updates.keys()])
        if (this.#hooks.turn(deliveryId) === event.turnId) this.#dropUpdates(session, deliveryId);
      this.#sayAnswer(session, { success: true, text: answer, turnId: event.turnId });
    }
  }

  sayReport(agentId: string, reportId: string, text: string): void {
    for (const session of this.#sessions.values())
      if (session.agentId === agentId && session.threadId)
        this.#sayAnswer(session, { success: true, text, turnId: reportId });
  }

  readonly dispose = Effect.fn("LiveVoice.dispose")(function* (this: LiveVoice) {
    for (const session of [...this.#sessions.values()]) this.#end(session, null);
    yield* Fiber.joinAll([...this.#closing]);
  });

  #notification(session: LiveSession, notification: AppServerNotification): void {
    if (!this.#sessions.has(session.id) || !session.threadId) return;
    const params = notification.params;
    if (getString(params, "threadId") !== session.threadId) return;
    switch (notification.method) {
      case "turn/started": {
        const turnId = getString(getRecord(params, "turn"), "id");
        if (turnId)
          this.#run(
            session,
            session.client
              .request("turn/interrupt", { threadId: session.threadId, turnId }, decodeRecordResponse)
              .pipe(Effect.ignore),
          );
        return;
      }
      case "thread/realtime/itemAdded": {
        const item = getRecord(params, "item");
        if (getString(item, "type") !== "handoff_request") return;
        const id = getString(item, "handoff_id")?.trim();
        const input = getString(item, "input_transcript");
        if (!id || input === null || session.handoffs.has(id)) return;
        session.handoffs.add(id);
        const ask = this.#ask(session, relayRequest(input.trim()), session.userLines, session.userLine);
        this.#run(session, session.asking.withPermit(ask));
        return;
      }
      case "thread/realtime/sdp": {
        const sdp = getString(params, "sdp");
        if (sdp) Deferred.doneUnsafe(session.answer, Effect.succeed(sdp));
        return;
      }
      case "thread/realtime/error": {
        this.#end(session, this.#reason(getString(params, "message"), session.agentId));
        return;
      }
      case "thread/realtime/closed": {
        const reason = getString(params, "reason");
        this.#end(session, reason ? this.#reason(reason, session.agentId) : null);
        return;
      }
      case "thread/realtime/transcript/delta":
      case "thread/realtime/transcript/done": {
        const role = getString(params, "role");
        if (role !== "user" && role !== "assistant") return;
        const final = notification.method === "thread/realtime/transcript/done";
        const text = getString(params, final ? "text" : "delta");
        if (role === "user" && !final && !session.userLine && text?.trim())
          this.#run(session, this.#hooks.prepare(session.agentId));
        if (text)
          this.#hooks.emit(
            { type: "transcript", sessionId: session.id, role, text, final },
            session.owner?.memberId ?? null,
          );
        if (final || text) trackTranscript(session, role, final, text ?? "");
        return;
      }
    }
  }

  readonly #ask = Effect.fn("LiveVoice.ask")(function* (
    this: LiveVoice,
    session: LiveSession,
    text: string,
    userLines: number,
    pending: OpenUserLine | null,
  ) {
    const expected = transcriptKey(text);
    const matched = pending && !pending.given && transcriptKey(pending.text) === expected;
    if (pending && !pending.given)
      yield* settleTranscript(session, pending, expected).pipe(Effect.timeoutOption(USER_LINE_WAIT_MS));
    if (!session.threadId) return;
    const last = session.lastAsk;
    const entries = session.heard.filter((entry) => entry.userLines <= userLines);
    const heard = entries.map((entry) => entry.line);
    const partial = takePartial(session, pending);
    if (partial) heard.splice(entries.findLastIndex((entry) => entry.userLines < userLines) + 1, 0, partial);
    if (last?.awaitingTranscript) {
      const first = heard.findIndex((line) => line.role === "user");
      const line = heard[first];
      if (line && last.words.has(requestWords(line.text))) heard.splice(first, 1);
    }
    const said = heard
      .slice(heard.findLastIndex((line) => line.role === "assistant" && !line.fromAgent) + 1)
      .filter((line) => line.role === "user")
      .map((line) => line.text)
      .join("\n");
    if (!text && !said) return;
    const words = requestWords(text);
    const repeated = last?.words.has(words) ? last : null;
    if (repeated && !said && this.#hooks.reply(session.agentId, repeated.deliveryId)?.success !== false) return;
    session.heard.splice(0, entries.length);
    const since = Date.now();
    const waits = this.#hooks.busy(session.agentId);
    const updated = matched && transcriptKey(said) !== expected;
    const extended = words && requestWords(said).startsWith(`${words} `);
    const request = !text || (said && (repeated || updated || extended)) ? said : text;
    const relayed: LiveVoiceRelayed = {
      shown: this.#hooks.redactForAgent(said || text),
      request: this.#hooks.redactForAgent(request),
      heard: heard.map(({ role, text }) => ({ role, text: this.#hooks.redactForAgent(text) })),
    };
    yield* this.#hooks.send(session.agentId, relayed, session.owner?.sender).pipe(
      Effect.match({
        onFailure: (failure) => {
          if (partial && pending) {
            if (session.userLine === pending) pending.given = false;
            else entries.push({ userLines, line: { role: "user", text: pending.text.trim() || partial.text } });
          }
          session.heard.unshift(...entries);
          session.heard.splice(0, session.heard.length - HEARD_LINE_LIMIT);
          const cause = failure.cause;
          this.#sayAnswer(session, { success: false, text: cause instanceof Error ? cause.message : String(cause) });
        },
        onSuccess: (deliveryId) => {
          if (!session.threadId) return;
          session.lastAsk = { words: new Set([words, requestWords(request)]), awaitingTranscript: !said, deliveryId };
          session.updates.set(deliveryId, { since, texts: new Set(), speech: new Set() });
          this.#answerSettled(session);
          if (waits && session.updates.has(deliveryId))
            this.#say(session, Effect.succeed({ text: QUEUED_NOTICE }), false);
        },
      }),
    );
  });

  #answerSettled(session: LiveSession): void {
    if (!session.threadId) return;
    for (const deliveryId of session.updates.keys()) {
      const reply = this.#hooks.reply(session.agentId, deliveryId);
      if (!reply) continue;
      this.#dropUpdates(session, deliveryId);
      this.#sayAnswer(session, reply);
    }
  }

  #sayAnswer(session: LiveSession, reply: LiveVoiceReply): void {
    const { turnId } = reply;
    if (turnId && session.answeredTurns.has(turnId)) return;
    if (turnId) session.answeredTurns.add(turnId);
    const speech = this.#speech(session.agentId, reply);
    this.#say(
      session,
      turnId
        ? Effect.suspend(() => (spokeAsUpdate(session, turnId, reply.text) ? Effect.succeed({ text: "" }) : speech))
        : speech,
    );
  }

  #sayUpdates(snapshot: ConversationSnapshot): void {
    for (const session of this.#sessions.values()) {
      if (session.agentId !== snapshot.agentId) continue;
      for (const [deliveryId, updates] of session.updates) {
        const turnId = this.#hooks.turn(deliveryId);
        if (!turnId) continue;
        for (const message of snapshot.messages) {
          if (
            message.turnId !== turnId ||
            message.author !== "assistant" ||
            message.itemType !== "commentary" ||
            message.status !== "completed" ||
            session.readUpdates.has(message.id) ||
            !isNarrationItemId(message.id, session.provider)
          )
            continue;
          session.readUpdates.add(message.id);
          if (Date.parse(message.createdAt) < updates.since || !showsNarration(message.text, updates.texts)) continue;
          const text = speechTextFromMarkdown(this.#hooks.redact(message.text));
          const fiber = this.#say(session, Effect.succeed({ text }), true, (spoken) =>
            noteSpokenUpdate(session, turnId, message.text, spoken),
          );
          updates.speech.add(fiber);
          fiber.addObserver(() => updates.speech.delete(fiber));
        }
      }
    }
  }

  #dropUpdates(session: LiveSession, deliveryId: string): void {
    const updates = session.updates.get(deliveryId);
    if (!updates) return;
    session.updates.delete(deliveryId);
    for (const fiber of updates.speech) Effect.runFork(Fiber.interrupt(fiber));
  }

  #speech(agentId: string, reply: LiveVoiceReply): Effect.Effect<SpokenLine> {
    const redacted = this.#hooks.redact(reply.text);
    const final = (text: string): SpokenLine => ({ label: "Final answer", text });
    const speech = shortAnswer(redacted);
    if (speech) return Effect.succeed(final(speech));
    if (!reply.success) return Effect.succeed(final(sourceText("error.team.requestFailed")));
    if (redacted.length <= SPEECH_LIMIT_BYTES) {
      const long: SpokenLine = { label: "Long answer", text: redacted };
      if (Buffer.byteLength(speechInput(long)) <= SPEECH_LIMIT_BYTES) return Effect.succeed(long);
    }
    return this.#hooks.summarize(agentId, summaryPrompt(redacted)).pipe(
      Effect.map((summary) => summary.trim() || LONG_ANSWER_FALLBACK),
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("Could not make a summary of an answer for live voice.", { error: failure.cause });
          return LONG_ANSWER_FALLBACK;
        }),
      ),
      Effect.map(final),
    );
  }

  #say(
    session: LiveSession,
    speech: Effect.Effect<SpokenLine>,
    ordered = true,
    sent?: (spoken: boolean) => void,
  ): Fiber.Fiber<void> {
    const say = speech.pipe(
      Effect.flatMap((line) => {
        const threadId = session.threadId;
        if (!line.text || !threadId || !this.#sessions.has(session.id)) return Effect.void;
        const text = this.#hooks.redact(line.text);
        const input = this.#hooks.redact(speechInput({ ...line, text }));
        sent?.(true);
        return session.client
          .request("thread/realtime/appendSpeech", { threadId, text: input }, decodeRecordResponse)
          .pipe(
            Effect.match({
              onSuccess: () => {
                if (line.label === "Long answer") return;
                session.agentSpeech.push(requestWords(text));
                if (session.agentSpeech.length > HEARD_LINE_LIMIT) session.agentSpeech.shift();
              },
              onFailure: (failure) => {
                sent?.(false);
                logger.warn("Live voice could not say an answer.", { error: failure });
              },
            }),
          );
      }),
    );
    return this.#run(session, ordered ? session.speech.withPermit(say) : say);
  }

  #run(session: LiveSession, task: Effect.Effect<void>): Fiber.Fiber<void> {
    const fiber = Effect.runFork(task);
    session.tasks.add(fiber);
    fiber.addObserver(() => session.tasks.delete(fiber));
    return fiber;
  }

  #relayFailure(failure: LiveVoiceFailed, agentId: string): LiveVoiceFailed {
    const message = failure.cause instanceof Error ? failure.cause.message : "";
    return matchingSourceKeys(message).length > 0 ? failure : this.#startFailure(failure, agentId);
  }

  #startFailure(failure: LiveVoiceFailed, agentId: string): LiveVoiceFailed {
    const message = failure.cause instanceof Error ? failure.cause.message : String(failure.cause);
    const text = this.#plainText(message, agentId);
    if (text) return liveFailure(text);
    if (isFixedSourceText(message)) return failure;
    const fullReason = sourceTextValues(message, "error.voice.live.failed")?.reason ?? this.#hooks.redact(message);
    logger.warn("Codex could not start live voice.", { reason: fullReason.slice(0, REASON_LIMIT) });
    const reason = Array.from(fullReason).slice(0, START_REASON_LIMIT).join("");
    return liveFailure(sourceText("error.voice.live.startFailed", { reason }));
  }

  #reason(message: string | null, agentId: string): string {
    if (!message) return sourceText("error.voice.live.disconnected");
    return (
      this.#plainText(message, agentId) ??
      this.#connectionLost(message) ??
      sourceText("error.voice.live.failed", { reason: this.#hooks.redact(message).slice(0, REASON_LIMIT) })
    );
  }

  #connectionLost(message: string): string | null {
    if (!CONNECTION_LOST.test(message)) return null;
    logger.warn("Live voice lost its connection to OpenAI.", {
      reason: this.#hooks.redact(message).slice(0, REASON_LIMIT),
    });
    return sourceText("error.voice.live.connectionLost");
  }

  #plainText(message: string, agentId: string): string | null {
    if (UNAUTHORIZED.test(message))
      return sourceText(
        this.#hooks.otherAccounts(agentId) ? "error.voice.live.chooseAccount" : "error.voice.live.signIn",
      );
    const key = CALL_NOT_FOUND.test(message)
      ? "error.voice.live.unavailable"
      : FORBIDDEN.test(message)
        ? "error.voice.live.refused"
        : null;
    if (!key) return null;
    logger.warn("OpenAI refused the live voice call.", {
      text: key,
      reason: this.#hooks.redact(message).slice(0, REASON_LIMIT),
    });
    return sourceText(key);
  }

  readonly #stopSession = Effect.fn("LiveVoice.stopSession")(function* (this: LiveVoice, session: LiveSession) {
    if (!this.#sessions.has(session.id)) return;
    const threadId = session.threadId;
    session.threadId = null;
    const stop = threadId
      ? session.client
          .request("thread/realtime/stop", { threadId }, decodeRecordResponse)
          .pipe(Effect.timeout(ANSWER_TIMEOUT_MS), Effect.ignore)
      : Effect.void;
    yield* stop.pipe(Effect.ensuring(Effect.sync(() => this.#end(session, null))));
  });

  #end(session: LiveSession, error: string | null, announce = true): void {
    if (!this.#sessions.delete(session.id)) return;
    session.threadId = null;
    session.client.off("notification", session.onNotification);
    session.client.off("request", session.onRequest);
    session.client.off("exit", session.onExit);
    Deferred.doneUnsafe(session.answer, Effect.fail(liveFailure(error ?? sourceText("error.voice.live.disconnected"))));
    const closing = Effect.runFork(
      Fiber.interruptAll([...session.tasks]).pipe(
        Effect.andThen(stopToolless(session.client).pipe(Effect.ignore)),
        Effect.andThen(removeToollessDirectory(session.cwd).pipe(Effect.ignore)),
      ),
    );
    this.#closing.add(closing);
    closing.addObserver(() => this.#closing.delete(closing));
    if (announce) this.#hooks.emit({ type: "ended", sessionId: session.id, error }, session.owner?.memberId ?? null);
  }
}

const settleTranscript = Effect.fn("LiveVoice.settleTranscript")(function* (
  session: LiveSession,
  pending: OpenUserLine,
  expected: string,
) {
  while (session.userLine === pending) {
    const changed = Deferred.await(pending.changed);
    if (!expected || transcriptKey(pending.text) !== expected) {
      yield* changed;
      continue;
    }
    const remaining = pending.updatedAt + MATCH_SETTLE_MS - performance.now();
    if (remaining <= 0) return;
    yield* changed.pipe(Effect.timeoutOption(Math.ceil(remaining)));
  }
});

function trackTranscript(session: LiveSession, role: LiveVoiceLine["role"], final: boolean, text: string): void {
  const clean = text.trim();
  if (!final) {
    if (role === "assistant") {
      if (clean) session.assistantLine ??= session.userLines;
      return;
    }
    if (!session.userLine) {
      if (!clean) return;
      session.userLines += 1;
      session.userLine = { text, updatedAt: performance.now(), given: false, changed: Deferred.makeUnsafe<void>() };
      return;
    }
    const line = session.userLine;
    line.text += text;
    if (clean) {
      line.updatedAt = performance.now();
      const changed = line.changed;
      line.changed = Deferred.makeUnsafe<void>();
      Deferred.doneUnsafe(changed, Effect.void);
    }
    return;
  }
  const pending = role === "user" ? session.userLine : null;
  if (role === "user" && !pending && clean) session.userLines += 1;
  const userLines = role === "assistant" ? (session.assistantLine ?? session.userLines) : session.userLines;
  if (role === "assistant") session.assistantLine = null;
  const words = clean || pending?.text.trim();
  if (words && !pending?.given && userLines > 0) {
    const index = role === "assistant" ? session.agentSpeech.indexOf(requestWords(words)) : -1;
    if (index >= 0) session.agentSpeech.splice(0, index + 1);
    const at = session.heard.findLastIndex((entry) =>
      role === "assistant" ? entry.userLines <= userLines : entry.userLines < userLines,
    );
    session.heard.splice(at + 1, 0, { userLines, line: { role, text: words, fromAgent: index >= 0 } });
    if (session.heard.length > HEARD_LINE_LIMIT) session.heard.shift();
  }
  if (pending) {
    if (clean) pending.text = clean;
    session.userLine = null;
    Deferred.doneUnsafe(pending.changed, Effect.void);
  }
}

function noteSpokenUpdate(session: LiveSession, turnId: string, text: string, spoken: boolean): void {
  const said = session.spokenUpdates.get(turnId) ?? new Set<string>();
  if (spoken) said.add(narrationKey(text));
  else said.delete(narrationKey(text));
  session.spokenUpdates.delete(turnId);
  session.spokenUpdates.set(turnId, said);
  for (const oldest of session.spokenUpdates.keys()) {
    if (session.spokenUpdates.size <= HEARD_LINE_LIMIT) break;
    session.spokenUpdates.delete(oldest);
  }
}

function spokeAsUpdate(session: LiveSession, turnId: string, text: string): boolean {
  const said = session.spokenUpdates.get(turnId);
  session.spokenUpdates.delete(turnId);
  return said?.has(narrationKey(text)) === true;
}

function takePartial(session: LiveSession, pending: OpenUserLine | null): LiveVoiceLine | null {
  if (!pending || session.userLine !== pending || pending.given) return null;
  pending.given = true;
  const text = pending.text.trim();
  return text ? { role: "user", text } : null;
}
