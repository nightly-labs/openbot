import { Deferred, Effect } from "effect";
import { type ClientTimer, clientRuntime } from "./client-runtime";
import { runTeamEffect } from "./effect-boundary";
import { REMOTE_ACCOUNT_CHECK_INTERVAL_MS } from "./remote-directory";

const ACCOUNT_RETRY_INTERVAL_MS = 60_000;
const ACCOUNT_RETRY_MAX_INTERVAL_MS = REMOTE_ACCOUNT_CHECK_INTERVAL_MS;

function accountRefreshRetryDelayMs(failures: number): number {
  const base = Math.min(ACCOUNT_RETRY_MAX_INTERVAL_MS, ACCOUNT_RETRY_INTERVAL_MS * 2 ** Math.max(0, failures));
  return Math.round(base * (0.5 + Math.random() * 0.5));
}

export function createRemoteAccountRefresh<E>(
  load: () => Effect.Effect<void, E>,
  now = Date.now,
  intervalMs: () => number = () => REMOTE_ACCOUNT_CHECK_INTERVAL_MS,
) {
  let active = false;
  let disposed = false;
  let pending: Deferred.Deferred<void, E> | null = null;
  let dueAt: number | null = Number.NEGATIVE_INFINITY;
  let checkedAt = Number.NEGATIVE_INFINITY;
  let revision = 0;
  let consecutiveFailures = 0;
  let timer: ClientTimer | null = null;

  function cancelTimer() {
    if (timer !== null) clientRuntime.clearTimeout(timer);
    timer = null;
  }

  function due(): number {
    return dueAt ?? checkedAt + intervalMs();
  }

  function schedule() {
    cancelTimer();
    if (!active || disposed || pending) return;
    timer = clientRuntime.setTimeout(
      () => void runTeamEffect(refresh()).catch(() => undefined),
      Math.max(0, due() - now()),
    );
  }

  const refresh = Effect.fn("RemoteAccountRefresh.refresh")(function* (force = false) {
    if (disposed) return;
    if (pending) return yield* Deferred.await(pending);
    if (!active || (!force && now() < due())) return;
    cancelTimer();
    const startedRevision = revision;
    const operation = Deferred.makeUnsafe<void, E>();
    pending = operation;
    return yield* Effect.gen(function* () {
      yield* Effect.callback<void>((resume) => {
        queueMicrotask(() => resume(Effect.void));
      });
      if (!active || disposed) return;
      yield* load().pipe(
        Effect.tapError(() =>
          Effect.sync(() => {
            dueAt = now() + accountRefreshRetryDelayMs(consecutiveFailures);
            consecutiveFailures += 1;
          }),
        ),
      );
      consecutiveFailures = 0;
      checkedAt = now();
      dueAt = revision === startedRevision ? null : checkedAt;
    }).pipe(
      Effect.onExit((exit) =>
        Effect.gen(function* () {
          yield* Deferred.done(operation, exit);
          pending = null;
          schedule();
        }),
      ),
    );
  });

  return {
    refresh,
    invalidate() {
      revision += 1;
      dueAt = Number.NEGATIVE_INFINITY;
      schedule();
    },
    intervalChanged() {
      schedule();
    },
    setActive(value: boolean) {
      if (active === value || disposed) return;
      active = value;
      cancelTimer();
      if (active) {
        void runTeamEffect(refresh()).catch(() => undefined);
        schedule();
      }
    },
    dispose() {
      disposed = true;
      cancelTimer();
    },
  };
}
