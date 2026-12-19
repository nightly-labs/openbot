import { type Duration, Effect, Option, Schema } from "effect";
import type { HostState } from "./host-state-object";
import type {
  HostTruthAnswer,
  HostTruthEnded,
  HostTruthEndInput,
  HostTruthHost,
  HostTruthHostSessionsAnswer,
  HostTruthSessionAnswer,
  HostTruthStarted,
  HostTruthStartInput,
} from "./host-truth-object";
import { hostTruthSource } from "./host-truth-outbox";
import { CheckingLiveCredential, LIVE_CREDENTIAL_READ_LIMIT } from "./live-credential";
import { locationTruthAnswerCache, type TruthAnswerCache } from "./truth-answer-cache";

const HOST_TRUTH_ANSWER_MAX_AGE_MS = 60_000;
export const HOST_TRUTH_UNAVAILABLE_RETRY_S = 5;

const OBJECT_CALL_LIMIT = "2 seconds";
const JOINED_READ_UNSUPPORTED_MS = 60_000;
const MISSING_RPC_METHOD = "The RPC receiver does not implement the method";

export interface HostTruthSourceBindings {
  readonly HOST_STATE?: DurableObjectNamespace<HostState> | undefined;
  readonly HOST_TRUTH_SOURCE?: string | undefined;
  readonly HOST_TRUTH_MODE?: string | undefined;
  readonly TICKET_TRUTH_MODE?: string | undefined;
}

type Unavailable = { readonly state: "unavailable" };
type ObjectReply<A> = A | { readonly state: "slow" | "failed" };
type JoinedReply =
  | { readonly state: "joined"; readonly answer: HostTruthHostSessionsAnswer }
  | { readonly state: "slow" | "failed" | "unsupported" };

type Valid<A> = Extract<A, { state: "valid" }>;

export type SourceHost =
  | { readonly state: "valid"; readonly host: HostTruthHost; readonly recalled: boolean }
  | { readonly state: "deleted" }
  | Unavailable;
export type SourceSession =
  | Valid<HostTruthSessionAnswer>
  | { readonly state: "deleted" | "missing" | "closed" | "inactive" }
  | Unavailable;
type SourceStarted = Valid<HostTruthStarted> | { readonly state: "deleted" | "inactive" | "forbidden" } | Unavailable;
type SourceEnded =
  | Extract<HostTruthEnded, { state: "ended" }>
  | { readonly state: "deleted" | "missing" | "foreign" | "forbidden" | "protected" }
  | Unavailable;

interface SourceHostSessions {
  readonly host: SourceHost;
  readonly sessions: ReadonlyMap<string, SourceSession>;
}

export interface HostTruthSourceStore {
  readonly host: (hostId: string, now: number) => Effect.Effect<SourceHost>;
  readonly session: (hostId: string, sessionId: string, now: number) => Effect.Effect<SourceSession>;
  readonly hostSessions: (
    hostId: string,
    sessionIds: readonly string[],
    now: number,
    trusted?: (host: SourceHost) => boolean,
  ) => Effect.Effect<SourceHostSessions | null>;
  readonly start: (input: HostTruthStartInput) => Effect.Effect<SourceStarted>;
  readonly end: (input: HostTruthEndInput) => Effect.Effect<SourceEnded>;
  readonly copy: (hostId: string) => Effect.Effect<void>;
}

export interface HostTruthSourceOptions {
  readonly repair: (hostId: string, now: number) => Effect.Effect<void>;
  readonly schedule: ((work: Effect.Effect<void>) => void) | null;
  readonly cache?: TruthAnswerCache;
}

const Role = Schema.Literals(["owner", "admin", "member"]);
const NullableText = Schema.NullOr(Schema.String);
const CachedHost = Schema.Union([
  Schema.Struct({
    state: Schema.Literal("valid"),
    host: Schema.Struct({
      owner_user_id: Schema.String,
      auth_epoch: Schema.Number,
      machine_token_hash: NullableText,
      device_public_key: NullableText,
      signal_home: NullableText,
    }),
  }),
  Schema.Struct({ state: Schema.Literal("deleted") }),
]);
const CachedSession = Schema.Union([
  Schema.Struct({
    state: Schema.Literal("valid"),
    bookmark: NullableText,
    session: Schema.Struct({
      session_id: Schema.String,
      user_id: Schema.String,
      membership_id: Schema.String,
      auth_session_hash: NullableText,
      expires_at: Schema.Number,
      role: Role,
      auth_epoch: Schema.Number,
      signal_home: NullableText,
    }),
  }),
  Schema.Struct({ state: Schema.Literals(["deleted", "missing", "closed", "inactive"]) }),
]);
const decodeHost = Schema.decodeUnknownOption(Schema.fromJsonString(CachedHost));
const decodeSession = Schema.decodeUnknownOption(Schema.fromJsonString(CachedSession));

const sharedCache = locationTruthAnswerCache();

function objectCall<A>(
  call: () => Promise<A>,
  limit: Duration.Input = OBJECT_CALL_LIMIT,
): Effect.Effect<ObjectReply<A>> {
  return Effect.tryPromise(call).pipe(
    Effect.timeoutOrElse({
      duration: limit,
      orElse: () => Effect.succeed<ObjectReply<A>>({ state: "slow" }),
    }),
    Effect.catch(() => Effect.succeed<ObjectReply<A>>({ state: "failed" })),
  );
}

function missingRpcMethod(error: unknown): boolean {
  return error instanceof TypeError && error.message.startsWith(MISSING_RPC_METHOD);
}

function joinedCall(call: () => Promise<HostTruthHostSessionsAnswer>): Effect.Effect<JoinedReply> {
  return Effect.tryPromise({ try: call, catch: (error) => error }).pipe(
    Effect.map((answer): JoinedReply => ({ state: "joined", answer })),
    Effect.timeoutOrElse({
      duration: OBJECT_CALL_LIMIT,
      orElse: () => Effect.succeed<JoinedReply>({ state: "slow" }),
    }),
    Effect.catch((error) => Effect.succeed<JoinedReply>({ state: missingRpcMethod(error) ? "unsupported" : "failed" })),
  );
}

function joinedNeedsRepair(reply: JoinedReply): boolean {
  if (reply.state !== "joined") return false;
  return needsRepair(reply.answer.host.state) || reply.answer.sessions.some((session) => needsRepair(session.state));
}

const joinedReadUnsupported = new WeakMap<DurableObjectNamespace<HostState>, number>();

const UNAVAILABLE: Unavailable = { state: "unavailable" };

function needsRepair(state: string): boolean {
  return state === "unsynced" || state === "stale";
}

function hostTruthSourceOn(bindings: HostTruthSourceBindings): boolean {
  return (
    hostTruthSource(bindings) !== "d1" &&
    bindings.HOST_TRUTH_MODE?.trim() === "read" &&
    bindings.TICKET_TRUTH_MODE?.trim() === "read" &&
    bindings.HOST_STATE !== undefined
  );
}

export function hostTruthSourceStore(
  bindings: HostTruthSourceBindings,
  options: HostTruthSourceOptions,
): HostTruthSourceStore | null {
  const namespace = bindings.HOST_STATE;
  if (!namespace || !hostTruthSourceOn(bindings)) return null;
  const cache = options.cache ?? sharedCache;
  const stub = (hostId: string) => namespace.get(namespace.idFromName(hostId));
  const keep = (key: string, value: unknown, now: number): Effect.Effect<void> => {
    const stored = cache.put(key, JSON.stringify(value), now);
    if (!options.schedule) return stored;
    options.schedule(stored);
    return Effect.void;
  };

  const ask = Effect.fn("HostTruthSource.ask")(function* <A extends { readonly state: string }>(
    hostId: string,
    now: number,
    call: () => Promise<A>,
    firstLimit: Duration.Input = OBJECT_CALL_LIMIT,
  ) {
    const first = yield* objectCall(call, firstLimit);
    if (!needsRepair(first.state)) return first;
    yield* options.repair(hostId, now);
    return yield* objectCall(call);
  });

  const settleHost = Effect.fn("HostTruthSource.settleHost")(function* (
    hostId: string,
    reply: ObjectReply<HostTruthAnswer>,
    now: number,
  ): Effect.fn.Return<SourceHost> {
    const key = `host:${hostId}`;
    const state = reply.state;
    if (reply.state === "valid") {
      yield* keep(key, { state: "valid", host: reply.host }, now);
      return { state: "valid", host: reply.host, recalled: false };
    }
    if (state === "deleted") {
      yield* keep(key, { state }, now);
      return { state };
    }
    const live = yield* CheckingLiveCredential;
    const cached = yield* cache.get(key, live ? Date.now() : now, HOST_TRUTH_ANSWER_MAX_AGE_MS);
    const found = cached === null ? null : Option.getOrNull(decodeHost(cached));
    if (found?.state === "valid") return { ...found, recalled: true };
    return live ? UNAVAILABLE : (found ?? UNAVAILABLE);
  });

  const host = Effect.fn("HostTruthSource.host")(function* (hostId: string, now: number): Effect.fn.Return<SourceHost> {
    const limit = (yield* CheckingLiveCredential) ? LIVE_CREDENTIAL_READ_LIMIT : OBJECT_CALL_LIMIT;
    const reply = yield* ask<HostTruthAnswer>(hostId, now, async () => await stub(hostId).readTruth(), limit);
    return yield* settleHost(hostId, reply, now);
  });

  const settleSession = Effect.fn("HostTruthSource.settleSession")(function* (
    hostId: string,
    sessionId: string,
    reply: ObjectReply<HostTruthSessionAnswer>,
    now: number,
  ): Effect.fn.Return<SourceSession> {
    const key = `session:${hostId}:${sessionId}`;
    const state = reply.state;
    const answer: SourceSession | null =
      reply.state === "valid"
        ? reply
        : state === "deleted" || state === "missing" || state === "closed" || state === "inactive"
          ? { state }
          : null;
    if (answer) {
      yield* keep(key, answer, now);
      return answer;
    }
    const cached = yield* cache.get(key, now, HOST_TRUTH_ANSWER_MAX_AGE_MS);
    const found: SourceSession | null = cached === null ? null : Option.getOrNull(decodeSession(cached));
    if (found?.state === "valid" && found.session.expires_at <= now) return { state: "closed" };
    return found ?? UNAVAILABLE;
  });

  const session = Effect.fn("HostTruthSource.session")(function* (
    hostId: string,
    sessionId: string,
    now: number,
  ): Effect.fn.Return<SourceSession> {
    const reply = yield* ask<HostTruthSessionAnswer>(
      hostId,
      now,
      async () => await stub(hostId).readTruthSession(sessionId, now),
    );
    return yield* settleSession(hostId, sessionId, reply, now);
  });

  const askJoined = Effect.fn("HostTruthSource.askJoined")(function* (
    hostId: string,
    sessionIds: readonly string[],
    now: number,
  ) {
    const call = async () => await stub(hostId).readTruthHostSessions(sessionIds, now);
    const first = yield* joinedCall(call);
    if (!joinedNeedsRepair(first)) return first;
    yield* options.repair(hostId, now);
    return yield* joinedCall(call);
  });

  const hostSessions = Effect.fn("HostTruthSource.hostSessions")(function* (
    hostId: string,
    sessionIds: readonly string[],
    now: number,
    trusted?: (host: SourceHost) => boolean,
  ): Effect.fn.Return<SourceHostSessions | null> {
    const unsupportedUntil = joinedReadUnsupported.get(namespace);
    if (unsupportedUntil !== undefined && now < unsupportedUntil) return null;
    const uniqueIds = [...new Set(sessionIds)];
    const reply = yield* askJoined(hostId, uniqueIds, now);
    if (reply.state === "unsupported") {
      joinedReadUnsupported.set(namespace, now + JOINED_READ_UNSUPPORTED_MS);
      return null;
    }
    const joined = reply.state === "joined" ? reply.answer : null;
    const missed: ObjectReply<never> = { state: reply.state === "slow" ? "slow" : "failed" };
    const hostAnswer = yield* settleHost(hostId, joined?.host ?? missed, now);
    const sessions = new Map<string, SourceSession>();
    if (trusted && !trusted(hostAnswer)) return { host: hostAnswer, sessions };
    for (const [index, sessionId] of uniqueIds.entries()) {
      sessions.set(sessionId, yield* settleSession(hostId, sessionId, joined?.sessions[index] ?? missed, now));
    }
    return { host: hostAnswer, sessions };
  });

  const start = Effect.fn("HostTruthSource.start")(function* (
    input: HostTruthStartInput,
  ): Effect.fn.Return<SourceStarted> {
    const reply = yield* ask<HostTruthStarted>(
      input.host_id,
      input.now,
      async () => await stub(input.host_id).startTruthSession(input),
    );
    const state = reply.state;
    if (reply.state === "valid") return reply;
    if (state === "deleted" || state === "inactive" || state === "forbidden") return { state };
    return UNAVAILABLE;
  });

  const end = Effect.fn("HostTruthSource.end")(function* (input: HostTruthEndInput): Effect.fn.Return<SourceEnded> {
    const reply = yield* ask<HostTruthEnded>(
      input.host_id,
      input.now,
      async () => await stub(input.host_id).endTruthSession(input),
    );
    const state = reply.state;
    const answer: SourceEnded | null =
      reply.state === "ended"
        ? reply
        : state === "deleted" ||
            state === "missing" ||
            state === "foreign" ||
            state === "forbidden" ||
            state === "protected"
          ? { state }
          : null;
    if (!answer) return UNAVAILABLE;
    if (answer.state === "ended" || answer.state === "missing") {
      yield* keep(`session:${input.host_id}:${input.session_id}`, { state: "closed" }, input.now);
    }
    return answer;
  });

  const copy = Effect.fn("HostTruthSource.copy")(function* (hostId: string) {
    yield* objectCall(async () => await stub(hostId).flushTruth());
  });

  return { host, session, hostSessions, start, end, copy };
}
