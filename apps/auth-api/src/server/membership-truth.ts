import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";
import { Effect, Option, Schema } from "effect";
import type { HostState } from "./host-state-object";
import type { HostTruthMembersAnswer, HostTruthMembershipAnswer } from "./host-truth-object";
import { primaryD1 } from "./observed-d1";
import { locationTruthAnswerCache, type TruthAnswerCache } from "./truth-answer-cache";
import {
  sendTruthCounts,
  TRUTH_COUNTER_SINK_FLUSH_MS,
  type TruthCounterBindings,
  truthCounterSink,
} from "./truth-counters";

type MembershipTruthMode = "compare" | "read";

interface MembershipTruthBindings extends TruthCounterBindings {
  readonly DB: D1Database;
  readonly HOST_STATE?: DurableObjectNamespace<HostState> | undefined;
  readonly MEMBERSHIP_TRUTH_MODE?: string | undefined;
}

type ActiveMembership = { readonly membership_id: string; readonly role: RemoteMemberRole };

type MembershipTruthAnswer =
  | { readonly state: "valid"; readonly membership: ActiveMembership | null }
  | { readonly state: "unavailable" };

type MembersAnswer =
  | { readonly state: "valid"; readonly userIds: readonly string[]; readonly bookmark: string | null }
  | { readonly state: "unavailable" };

export interface MembershipTruth {
  readonly mode: MembershipTruthMode;
  readonly compare: (hostId: string, userId: string, expected: ActiveMembership | null, now: number) => void;
  readonly read: (
    hostId: string,
    userId: string,
    now: number,
    fallback: "cache" | "none",
  ) => Effect.Effect<MembershipTruthAnswer>;
  readonly members: (hostId: string, now: number) => Effect.Effect<MembersAnswer>;
}

interface MembershipTruthOptions {
  readonly repair: (hostId: string, now: number) => Effect.Effect<void>;
  readonly schedule: ((work: Effect.Effect<void>) => void) | null;
  readonly cache?: TruthAnswerCache;
}

type ObjectReply<Answer = HostTruthMembershipAnswer> = Answer | { readonly state: "slow" | "failed" };

type CompareKind =
  | "unsynced"
  | "stale"
  | "slow"
  | "failed"
  | "missing"
  | "missing.lag"
  | "missing.new"
  | "same"
  | "extra"
  | "extra.lag"
  | "extra.new"
  | "diff.id"
  | "diff.role";

interface PrimaryMembership {
  readonly membership_id: string;
  readonly role: RemoteMemberRole;
  readonly status: string;
  readonly updated_at: number;
}

const MEMBERSHIP_ANSWER_MAX_AGE_MS = 60_000;
const NEW_ROW_MS = 60_000;
const OBJECT_CALL_LIMIT = "2 seconds";
const COUNT_FLUSH_MS = 300_000;

const UNAVAILABLE: MembershipTruthAnswer = { state: "unavailable" };

const decodeCached = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      state: Schema.Literal("valid"),
      membership: Schema.NullOr(
        Schema.Struct({ membership_id: Schema.String, role: Schema.Literals(["owner", "admin", "member"]) }),
      ),
    }),
  ),
);

const sharedCache = locationTruthAnswerCache();

const pendingCounts: { readonly counts: Map<string, number>; flushedAt: number | null } = {
  counts: new Map<string, number>(),
  flushedAt: null,
};

function membershipTruthMode(value: string | undefined): MembershipTruthMode | null {
  const mode = value?.trim();
  return mode === "compare" || mode === "read" ? mode : null;
}

function flushCounts(bindings: TruthCounterBindings, database: D1Database, now: number): Effect.Effect<void> {
  if (pendingCounts.counts.size === 0) return Effect.void;
  const counts = Object.fromEntries(pendingCounts.counts);
  pendingCounts.counts.clear();
  pendingCounts.flushedAt = now;
  return sendTruthCounts(bindings, database, "host", now, counts).pipe(
    Effect.flatMap((counted) =>
      counted ? Effect.void : Effect.sync(() => console.error("Membership truth counters could not be written.")),
    ),
  );
}

function countLater(
  bindings: TruthCounterBindings,
  database: D1Database,
  now: number,
  kind: string,
): Effect.Effect<void> {
  pendingCounts.flushedAt ??= now;
  pendingCounts.counts.set(kind, (pendingCounts.counts.get(kind) ?? 0) + 1);
  const flushMs = truthCounterSink(bindings) ? TRUTH_COUNTER_SINK_FLUSH_MS : COUNT_FLUSH_MS;
  return now - pendingCounts.flushedAt >= flushMs ? flushCounts(bindings, database, now) : Effect.void;
}

export function flushMembershipTruthCounts(
  bindings: Pick<MembershipTruthBindings, "DB" | "TRUTH_COUNTERS" | "TRUTH_COUNTER_SINK">,
  now: number,
): Effect.Effect<void> {
  return flushCounts(bindings, bindings.DB, now);
}

function objectCall<Answer>(call: () => Promise<Answer>): Effect.Effect<ObjectReply<Answer>> {
  return Effect.tryPromise(call).pipe(
    Effect.timeoutOrElse({
      duration: OBJECT_CALL_LIMIT,
      orElse: () => Effect.succeed<ObjectReply<Answer>>({ state: "slow" }),
    }),
    Effect.catch(() => Effect.succeed<ObjectReply<Answer>>({ state: "failed" })),
  );
}

function compareKind(reply: ObjectReply, expected: ActiveMembership | null): CompareKind {
  if (reply.state !== "valid" && reply.state !== "deleted") return reply.state;
  const found = reply.state === "valid" ? reply.membership : null;
  if (!found) return expected ? "missing" : "same";
  if (!expected) return "extra";
  if (found.membership_id !== expected.membership_id) return "diff.id";
  return found.role === expected.role ? "same" : "diff.role";
}

function primaryMembership(
  database: D1Database,
  hostId: string,
  userId: string,
): Effect.Effect<PrimaryMembership | null | undefined> {
  return Effect.tryPromise(() =>
    primaryD1(database)
      .prepare(
        "SELECT membership_id, role, status, updated_at FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1",
      )
      .bind(hostId, userId)
      .first<PrimaryMembership>(),
  ).pipe(Effect.orElseSucceed(() => undefined));
}

function extraKind(reply: ObjectReply, row: PrimaryMembership | null | undefined, now: number): CompareKind {
  if (!row) return "extra";
  if (row.status === "active") {
    const kind = compareKind(reply, { membership_id: row.membership_id, role: row.role });
    return kind === "same" ? "extra.lag" : kind;
  }
  return now - row.updated_at < NEW_ROW_MS ? "extra.new" : "extra";
}

function missingKind(reply: ObjectReply, row: PrimaryMembership | null | undefined, now: number): CompareKind {
  if (row === undefined) return "missing";
  if (row?.status !== "active") return "missing.lag";
  if (compareKind(reply, { membership_id: row.membership_id, role: row.role }) !== "missing") return "missing.lag";
  return now - row.updated_at < NEW_ROW_MS ? "missing.new" : "missing";
}

export function membershipTruth(
  bindings: MembershipTruthBindings,
  options: MembershipTruthOptions,
): MembershipTruth | null {
  const mode = membershipTruthMode(bindings.MEMBERSHIP_TRUTH_MODE);
  const namespace = bindings.HOST_STATE;
  if (!mode || !namespace) return null;
  const cache = options.cache ?? sharedCache;
  const askObject = (hostId: string, userId: string) =>
    objectCall(async () => await namespace.get(namespace.idFromName(hostId)).readTruthMembership(userId));
  const askMembers = (hostId: string) =>
    objectCall<HostTruthMembersAnswer>(
      async () => await namespace.get(namespace.idFromName(hostId)).readTruthMembers(),
    );
  const later = (work: Effect.Effect<void>): Effect.Effect<void> => {
    if (!options.schedule) return work;
    options.schedule(work);
    return Effect.void;
  };
  const count = (kind: string, now: number) => later(countLater(bindings, bindings.DB, now, `membership.${kind}`));

  const compare = (hostId: string, userId: string, expected: ActiveMembership | null, now: number) => {
    options.schedule?.(
      askObject(hostId, userId).pipe(
        Effect.flatMap((reply) => {
          const kind = compareKind(reply, expected);
          if (kind !== "extra" && kind !== "missing") return Effect.succeed(kind);
          return primaryMembership(bindings.DB, hostId, userId).pipe(
            Effect.map((row) => (kind === "extra" ? extraKind(reply, row, now) : missingKind(reply, row, now))),
          );
        }),
        Effect.flatMap((kind) => count(`compare.${kind}`, now)),
      ),
    );
  };

  const read = Effect.fn("MembershipTruth.read")(function* (
    hostId: string,
    userId: string,
    now: number,
    fallback: "cache" | "none",
  ): Effect.fn.Return<MembershipTruthAnswer> {
    const key = `membership:${hostId}:${userId}`;
    const first = yield* askObject(hostId, userId);
    const reply =
      first.state === "unsynced" || first.state === "stale"
        ? yield* options.repair(hostId, now).pipe(Effect.andThen(askObject(hostId, userId)))
        : first;
    if (reply.state === "valid" || reply.state === "deleted") {
      const answer: MembershipTruthAnswer = {
        state: "valid",
        membership: reply.state === "valid" ? reply.membership : null,
      };
      yield* later(cache.put(key, JSON.stringify(answer), now));
      yield* count("read.object", now);
      return answer;
    }
    const cached = fallback === "cache" ? yield* cache.get(key, now, MEMBERSHIP_ANSWER_MAX_AGE_MS) : null;
    const found = cached === null ? null : Option.getOrNull(decodeCached(cached));
    yield* count(found ? "read.cache" : "read.unavailable", now);
    return found ?? UNAVAILABLE;
  });

  const members = Effect.fn("MembershipTruth.members")(function* (
    hostId: string,
    now: number,
  ): Effect.fn.Return<MembersAnswer> {
    const first = yield* askMembers(hostId);
    const reply =
      first.state === "unsynced" || first.state === "stale"
        ? yield* options.repair(hostId, now).pipe(Effect.andThen(askMembers(hostId)))
        : first;
    if (reply.state === "valid") {
      yield* count("members.object", now);
      return { state: "valid", userIds: reply.user_ids, bookmark: reply.bookmark };
    }
    if (reply.state === "deleted") {
      yield* count("members.object", now);
      return { state: "valid", userIds: [], bookmark: null };
    }
    yield* count("members.unavailable", now);
    return { state: "unavailable" };
  });

  return { mode, compare, read, members };
}
