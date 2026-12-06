import { Effect, Option, Schema } from "effect";
import type { ObjectRestorePoint, ObjectRestoreState } from "./object-restore-point";
import type { WorkerBindings } from "./types";

const RESTORE_WINDOW_MS = 30 * 24 * 60 * 60_000;

const TruthObjectRestoreRequest = Schema.Struct({
  object: Schema.Literals(["account-live", "host-state"]),
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)),
  action: Schema.Literals(["inspect", "restore"]),
  at: Schema.optional(Schema.String),
  bookmark: Schema.optional(Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200))),
});

export type TruthObjectRestoreRequest = typeof TruthObjectRestoreRequest.Type;

export const decodeTruthObjectRestoreRequest = Schema.decodeUnknownOption(TruthObjectRestoreRequest);

export class TruthObjectRestoreError extends Schema.TaggedError<TruthObjectRestoreError>()("TruthObjectRestoreError", {
  code: Schema.Literals(["invalid_time", "object_unavailable", "object_call_failed"]),
}) {}

interface RestorableObject {
  restorePoint(at: number | null): Promise<ObjectRestorePoint>;
  restoreTo(bookmark: string): Promise<string>;
  restart(): void;
}

type TruthObjectRestoreResult =
  | { readonly action: "inspect"; readonly bookmark: string; readonly state: ObjectRestoreState }
  | {
      readonly action: "restore";
      readonly target: string;
      readonly undo: string;
      readonly before: ObjectRestoreState;
      readonly after: ObjectRestoreState;
    };

export function truthObjectRestoreOn(bindings: Pick<WorkerBindings, "TRUTH_OBJECT_RESTORE">): boolean {
  return bindings.TRUTH_OBJECT_RESTORE?.trim() === "on";
}

function restoreTime(at: string | undefined, now: number): Option.Option<number | null> {
  if (at === undefined) return Option.some(null);
  const time = Date.parse(at);
  if (!Number.isFinite(time) || time > now || time < now - RESTORE_WINDOW_MS) return Option.none();
  return Option.some(time);
}

function objectStub(
  bindings: Pick<WorkerBindings, "ACCOUNT_LIVE" | "HOST_STATE">,
  request: TruthObjectRestoreRequest,
): RestorableObject | null {
  const namespace = request.object === "account-live" ? bindings.ACCOUNT_LIVE : bindings.HOST_STATE;
  if (!namespace) return null;
  return namespace.get(namespace.idFromName(request.name));
}

function objectCall<A>(call: () => Promise<A>) {
  return Effect.tryPromise({
    try: call,
    catch: () => new TruthObjectRestoreError({ code: "object_call_failed" }),
  });
}

const pointAtTime = Effect.fn("TruthObjectRestore.pointAtTime")(function* (object: RestorableObject, at: number) {
  const point = yield* objectCall(() => object.restorePoint(at)).pipe(Effect.option);
  if (Option.isSome(point)) return point.value;
  yield* objectCall(() => object.restorePoint(null));
  return yield* new TruthObjectRestoreError({ code: "invalid_time" });
});

function restorePoint(object: RestorableObject, at: number | null) {
  return at === null ? objectCall(() => object.restorePoint(null)) : pointAtTime(object, at);
}

export const truthObjectRestore = Effect.fn("TruthObjectRestore.run")(function* (
  bindings: Pick<WorkerBindings, "ACCOUNT_LIVE" | "HOST_STATE">,
  request: TruthObjectRestoreRequest,
  now: number,
) {
  const at = restoreTime(request.at, now);
  if (Option.isNone(at)) return yield* new TruthObjectRestoreError({ code: "invalid_time" });
  const stub = () => objectStub(bindings, request);
  const first = stub();
  if (!first) return yield* new TruthObjectRestoreError({ code: "object_unavailable" });
  if (request.action === "inspect") {
    const point = yield* restorePoint(first, at.value);
    return { action: "inspect", bookmark: point.bookmark, state: point.state } satisfies TruthObjectRestoreResult;
  }
  const target = request.bookmark ?? (at.value === null ? null : (yield* pointAtTime(first, at.value)).bookmark);
  if (target === null) return yield* new TruthObjectRestoreError({ code: "invalid_time" });
  const before = yield* objectCall(() => first.restorePoint(null));
  const undo = yield* objectCall(() => first.restoreTo(target));
  yield* Effect.ignore(objectCall(async () => first.restart()));
  const restarted = stub();
  if (!restarted) return yield* new TruthObjectRestoreError({ code: "object_unavailable" });
  const after = yield* objectCall(() => restarted.restorePoint(null));
  return {
    action: "restore",
    target,
    undo,
    before: before.state,
    after: after.state,
  } satisfies TruthObjectRestoreResult;
});
