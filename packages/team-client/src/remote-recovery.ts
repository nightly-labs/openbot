import type { ConversationSnapshot } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { SIDEBAR_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-folders-v1";
import { type SourceMessages, sourceText } from "@openbot/i18n/source";
import { errorReference } from "@openbot/user-errors/reference";
import { Effect, Result, Schema, Semaphore } from "effect";
import { HOST_PRESENCE_OFFLINE_RETRY_MS } from "./account-live-presence";
import { type ClientTimer, clientRuntime } from "./client-runtime";
import { runTeamEffect } from "./effect-boundary";
import { REMOTE_REQUEST_MAX_WAIT_MILLISECONDS } from "./remote-path-watch";

class RemoteRecoveryError extends Schema.TaggedError<RemoteRecoveryError>()("RemoteRecoveryError", {
  message: Schema.String,
  reference: Schema.optional(Schema.NullOr(Schema.String)),
}) {}

const recoveryCall = <A>(operation: () => Promise<A>) =>
  Effect.tryPromise({
    try: operation,
    catch: (error) =>
      new RemoteRecoveryError({
        message: error instanceof Error ? error.message : sourceText("error.remote.operationFailed"),
        reference: errorReference(error),
      }),
  });

export const REMOTE_RETRY_DELAYS_MS = [500, 1_200, 2_700, 4_800] as const;
export const REMOTE_RETRY_LIMIT = REMOTE_RETRY_DELAYS_MS.length + 1;
export const REMOTE_RETRY_COOLDOWN_MS = 15_000;
export const REMOTE_RETRY_COOLDOWN_MAX_MS = 5 * 60_000;
export const REMOTE_WAKE_PROBE_TIMEOUT_MS = 3_000;
const REMOTE_RETRY_JITTER = 0.2;
const REMOTE_LIVE_DROP_RETRY_MIN_MS = 50;
const REMOTE_LIVE_DROP_RETRY_SPREAD_MS = 100;
const REMOTE_HEALTHY_CONNECTION_MS = 30_000;

function liveDropRetryDelay(): number {
  return REMOTE_LIVE_DROP_RETRY_MIN_MS + Math.round(Math.random() * REMOTE_LIVE_DROP_RETRY_SPREAD_MS);
}

function remoteCooldown(cooldowns: number): number {
  return Math.min(REMOTE_RETRY_COOLDOWN_MS * 2 ** cooldowns, REMOTE_RETRY_COOLDOWN_MAX_MS);
}

function withJitter(delay: number, random: () => number = Math.random): number {
  return Math.round(delay * (1 + REMOTE_RETRY_JITTER * random()));
}

export function remoteCooldownDelay(cooldowns: number, random: () => number = Math.random): number {
  return withJitter(remoteCooldown(cooldowns), random);
}

function remoteRetryDelay(attempt: number, cooldowns = 0): number {
  return withJitter(REMOTE_RETRY_DELAYS_MS[Math.max(0, attempt - 1)] ?? remoteCooldown(cooldowns));
}

const HOST_AWAY_REFERENCE = "signal/host_unavailable";

function hostAwayRetryDelay(failures: number): number {
  return withJitter(remoteCooldown(failures - 1));
}

export interface RemoteRecoveryStatus {
  phase: "connecting" | "waiting" | "cooldown" | "online" | "suspended";
  attempt: number;
  remainingSeconds: number;
}

export type RemoteConnectionStage = "preferences" | "connection" | "compatibility" | "agents" | "reads";

const CONNECTION_STAGES = {
  preferences: "status.remote.stagePreferences",
  connection: "status.remote.stageConnection",
  compatibility: "status.remote.stageCompatibility",
  agents: "status.remote.stageAgents",
  reads: "status.remote.stageReads",
} as const satisfies Record<RemoteConnectionStage, keyof SourceMessages>;

const SAFE_CONNECTION_ERRORS = new Set(
  (
    [
      "error.remote.appInBackground",
      "error.remote.connectionReplaced",
      "error.remote.connectionDropped",
      "error.remote.selectedServerOffline",
      "error.remote.serverDisconnected",
      "error.remote.desktopOffline",
      "error.remote.desktopDidNotConnect",
      "error.remote.desktopRestoreNeeded",
      "error.remote.hostSessionActive",
      "error.remote.tooManyConnections",
      "error.remote.serverRequestFailed",
      "error.remote.sessionNotActive",
      "error.remote.accountSessionEnded",
      "error.remote.hostOffline",
      "error.remote.sessionEnded",
      "error.remote.ticketInvalidOrExpired",
      "error.remote.desktopIdentityNotVerified",
      "error.remote.dataBeforeAuth",
      "error.remote.eventStreamGap",
      "error.remote.malformedEvent",
      "error.remote.signalInvalidMessage",
      "error.remote.preferencesUnreadable",
      "error.remote.desktopRequestTimeout",
      "error.remote.sessionInvalid",
      "error.remote.ticketInvalid",
      "error.remote.channelNotOpen",
      "error.remote.signalOffline",
      "error.remote.mobileUpdateRequired",
      "error.team.hostUpdateRequired",
      "error.remote.hostBusy",
      "error.remote.signalPermissionDenied",
      "error.remote.signalProtocolError",
      "error.remote.signalRefused",
      "error.remote.signalClosed",
      "error.remote.relayUnavailable",
      "error.remote.iceFailed",
      "error.remote.hostPrivateNetwork",
      "error.remote.connectionServiceUnreachable",
      "error.remote.deviceConnectionServiceUnreachable",
      "error.remote.serverAnswerTimeout",
      "error.remote.signInConnectionClosed",
      "error.remote.iceDisconnected",
      "error.remote.directoryUnreachable",
      "error.remote.directoryTimeout",
      "error.remote.inviteAlreadyUsed",
      "error.remote.inviteNotFound",
      "error.remote.memberLimitReached",
      "error.remote.licenseUsersFull",
      "error.remote.hostNotRegistered",
      "error.remote.membershipEnded",
      "error.remote.accountSessionInactive",
      "error.remote.hostOtherAccount",
      "error.remote.remoteNotConfigured",
      "error.remote.hostKeyMissing",
      "error.remote.connectionNotStarted",
    ] as const satisfies readonly (keyof SourceMessages)[]
  ).map((key) => sourceText(key)),
);

const NUMBER_MARK = "\u0000";
function numberTemplate(text: string): RegExp {
  const [before = "", after = ""] = text.split(NUMBER_MARK);
  const literal = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`^${literal(before)}\\d{1,6}${literal(after)}$`, "u");
}

const SAFE_NUMBER_CONNECTION_ERRORS = [
  numberTemplate(sourceText("error.remote.signalRateLimited", { seconds: NUMBER_MARK })),
  numberTemplate(sourceText("error.remote.hostRefused", { status: NUMBER_MARK })),
  numberTemplate(sourceText("error.remote.requestFailedStatus", { status: NUMBER_MARK })),
];

export function isSafeConnectionError(message: string): boolean {
  return SAFE_CONNECTION_ERRORS.has(message) || SAFE_NUMBER_CONNECTION_ERRORS.some((pattern) => pattern.test(message));
}

export interface RemoteConnectionFailure {
  message: string;
  reference: string | null;
}

export function remoteConnectionFailureDetails(stage: RemoteConnectionStage, error: unknown): RemoteConnectionFailure {
  const reason =
    error instanceof Error && isSafeConnectionError(error.message)
      ? error.message
      : sourceText("error.remote.connectionStepFailed");
  return { message: sourceText(CONNECTION_STAGES[stage], { reason }), reference: errorReference(error) };
}

export function remoteRecoveryMessage(status: RemoteRecoveryStatus, failure?: string | null): string | null {
  if (status.phase === "online") return null;
  const detail = failure || null;
  if (status.phase === "suspended") {
    return detail
      ? sourceText("status.remote.suspendedDetail", { detail })
      : sourceText("error.remote.mobileUpdateRequired");
  }
  if (status.phase === "cooldown") {
    const minutes = Math.floor(status.remainingSeconds / 60);
    const seconds = String(status.remainingSeconds % 60).padStart(2, "0");
    const params = { limit: REMOTE_RETRY_LIMIT, minutes, seconds };
    return detail
      ? sourceText("status.remote.cooldownDetail", { ...params, detail })
      : sourceText("status.remote.cooldown", params);
  }
  const count = status.remainingSeconds;
  if (status.phase === "waiting" && status.attempt === 0) {
    return detail
      ? sourceText("status.remote.connectionLostDetail", { count, detail })
      : sourceText("status.remote.connectionLost", { count });
  }
  if (status.phase === "waiting") {
    return detail
      ? sourceText("status.remote.attemptFailedDetail", { count, detail })
      : sourceText("status.remote.attemptFailed", { count });
  }
  return detail
    ? sourceText("status.remote.reconnectingDetail", { attempt: status.attempt, count: REMOTE_RETRY_LIMIT, detail })
    : sourceText("status.remote.reconnecting", { attempt: status.attempt, count: REMOTE_RETRY_LIMIT });
}

export function createRemoteConnectionRecovery(
  connect: (check: boolean) => Promise<void>,
  onError: (error: unknown) => void,
  onStatus: (status: RemoteRecoveryStatus) => void = () => {},
  startingRetryDelay: () => number | null = () => null,
) {
  let active = false;
  let disposed = false;
  let running = false;
  let online = false;
  let suspended = false;
  let retryRequested = false;
  let refreshRequested = false;
  let interrupted = false;
  let checking = false;
  let checkOnReturn = false;
  let attempt = 0;
  let cooldowns = 0;
  let hostAwayFailures = 0;
  let liveDropRetries = 0;
  let onlineAt = 0;
  let presenceOffline = false;
  let lastAttemptAt = 0;
  let retryAt: number | null = null;
  let retryDelay: number | null = null;
  let timer: ClientTimer | null = null;

  function cancelTimer() {
    if (timer !== null) clientRuntime.clearTimeout(timer);
    timer = null;
  }

  function startRun() {
    void runTeamEffect(run());
  }

  function retryHostAwaySoon() {
    if (disposed || suspended || running || retryAt === null) return;
    retryAt = Math.min(retryAt, Math.max(Date.now(), lastAttemptAt + REMOTE_RETRY_COOLDOWN_MS));
    cancelTimer();
    scheduleRetry();
  }

  function refresh() {
    if (disposed) return;
    presenceOffline = false;
    checkOnReturn = false;
    suspended = false;
    retryAt = null;
    attempt = 0;
    cooldowns = 0;
    hostAwayFailures = 0;
    cancelTimer();
    if (running || !active) refreshRequested = true;
    else startRun();
  }

  function scheduleRetry(start: () => void = startRun) {
    if (disposed || suspended) return;
    const startingDelay = startingRetryDelay();
    retryAt ??= Date.now() + (startingDelay ?? retryDelay ?? remoteRetryDelay(attempt, cooldowns));
    if (startingDelay !== null) retryAt = Math.min(retryAt, Date.now() + startingDelay);
    else if (presenceOffline) retryAt = Math.max(retryAt, lastAttemptAt + HOST_PRESENCE_OFFLINE_RETRY_MS);
    retryDelay = null;
    if (!active) return;
    const remaining = Math.max(0, retryAt - Date.now());
    if (remaining === 0 && !running) {
      retryAt = null;
      if (attempt >= REMOTE_RETRY_LIMIT) {
        attempt = 0;
        cooldowns += 1;
      }
      start();
      return;
    }
    onStatus({
      phase: attempt >= REMOTE_RETRY_LIMIT ? "cooldown" : "waiting",
      attempt,
      remainingSeconds: Math.ceil(remaining / 1000),
    });
    if (timer !== null || remaining === 0) return;
    timer = clientRuntime.setTimeout(
      () => {
        timer = null;
        scheduleRetry();
      },
      Math.min(1000, remaining),
    );
  }

  const run = Effect.fn("RemoteRecovery.run")(function* () {
    let again: boolean;
    do {
      again = yield* attemptOnce();
    } while (again);
  });

  const attemptOnce = Effect.fn("RemoteRecovery.attempt")(function* () {
    if (!active || disposed || running || suspended) return false;
    let again = false;
    cancelTimer();
    running = true;
    const checkingConnection = online;
    checking = checkingConnection;
    const check = checkOnReturn && checkingConnection;
    checkOnReturn = false;
    retryRequested = false;
    refreshRequested = false;
    interrupted = false;
    attempt += 1;
    lastAttemptAt = Date.now();
    retryDelay = remoteRetryDelay(attempt, cooldowns);
    if (!online) onStatus({ phase: "connecting", attempt, remainingSeconds: Math.ceil(retryDelay / 1000) });
    yield* Effect.gen(function* () {
      const result = yield* recoveryCall(() => connect(check)).pipe(Effect.result);
      if (Result.isFailure(result)) {
        const error = result.failure;
        if (error instanceof Error && error.message === sourceText("error.remote.appInBackground")) {
          interrupted = true;
          retryRequested = false;
          retryAt = null;
          return;
        }
        hostAwayFailures = errorReference(error) === HOST_AWAY_REFERENCE ? hostAwayFailures + 1 : 0;
        if (hostAwayFailures > 0) retryDelay = hostAwayRetryDelay(hostAwayFailures);
        if (active) {
          online = false;
          if (!disposed) onError(error);
        }
        retryRequested = true;
        if (checkingConnection) {
          attempt = 0;
          cooldowns = 0;
          retryAt = Date.now();
        }
        scheduleRetry();
      }
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          running = false;
          if (!disposed && !suspended && active) {
            if (refreshRequested) {
              retryAt = null;
              again = true;
            } else if (retryRequested)
              scheduleRetry(() => {
                again = true;
              });
            else if (interrupted) again = true;
            else {
              online = true;
              onlineAt = Date.now();
              presenceOffline = false;
              attempt = 0;
              cooldowns = 0;
              hostAwayFailures = 0;
              retryAt = null;
              onStatus({ phase: "online", attempt: 0, remainingSeconds: 0 });
            }
          }
        }),
      ),
    );
    return again;
  });

  return {
    setActive(value: boolean) {
      if (active === value || disposed) return;
      active = value;
      cancelTimer();
      if (!active && running) {
        interrupted = true;
      }
      if (active) {
        suspended = false;
        presenceOffline = false;
        if (running) return;
        else if (retryAt !== null) scheduleRetry();
        else {
          checkOnReturn = online && !refreshRequested;
          startRun();
        }
      }
    },
    offline(error?: unknown) {
      if (disposed) return;
      if (online && Date.now() - onlineAt >= REMOTE_HEALTHY_CONNECTION_MS) liveDropRetries = 0;
      online = false;
      checkOnReturn = false;
      if (error !== undefined) onError(error);
      retryRequested = true;
      if (retryAt === null && (!running || checking)) {
        if (running) attempt = 0;
        retryAt =
          Date.now() + (liveDropRetries === 0 ? liveDropRetryDelay() : remoteRetryDelay(liveDropRetries, cooldowns));
        liveDropRetries += 1;
      }
      scheduleRetry();
    },
    networkRestored() {
      presenceOffline = false;
      if (disposed || suspended || online || running || retryAt === null) return;
      retryAt = null;
      attempt = 0;
      cooldowns = 0;
      cancelTimer();
      if (active) startRun();
    },
    suspend(error?: unknown) {
      if (disposed) return;
      online = false;
      suspended = true;
      retryRequested = false;
      retryAt = null;
      cancelTimer();
      if (error !== undefined) onError(error);
      onStatus({ phase: "suspended", attempt: 0, remainingSeconds: 0 });
    },
    refresh,
    resume() {
      presenceOffline = false;
      if (hostAwayFailures > 0) retryHostAwaySoon();
      else refresh();
    },
    resetBackoff() {
      if (disposed || suspended) return;
      presenceOffline = false;
      if (hostAwayFailures > 0) {
        retryHostAwaySoon();
        return;
      }
      attempt = 0;
      cooldowns = 0;
      retryDelay = null;
      if (retryAt === null) return;
      if (running) {
        retryAt = Math.min(retryAt, Date.now() + remoteRetryDelay(0));
        return;
      }
      retryAt = null;
      cancelTimer();
      if (active) startRun();
    },
    hostOffline(): boolean {
      if (disposed || suspended || online) return false;
      presenceOffline = true;
      if (!running && retryAt !== null) {
        cancelTimer();
        scheduleRetry();
      }
      return true;
    },
    hostOnline() {
      presenceOffline = false;
      if (disposed || suspended || online) return;
      refresh();
    },
    hostPresenceCleared() {
      if (!presenceOffline) return;
      presenceOffline = false;
      if (disposed || suspended || running || retryAt === null) return;
      retryAt = null;
      cancelTimer();
      scheduleRetry();
    },
    dispose() {
      disposed = true;
      cancelTimer();
    },
  };
}

export function createRemoteReadRefresh() {
  const requests = new Map<string, number>();
  const cursors = new Map<string, number>();
  return {
    invalidate(serverId: string): () => boolean {
      const cursor = (cursors.get(serverId) ?? 0) + 1;
      cursors.set(serverId, cursor);
      return () => cursors.get(serverId) === cursor;
    },
    refresh<T, E>(
      serverId: string,
      load: () => Effect.Effect<T, E>,
      apply: (value: T) => void,
      isCurrent: () => boolean,
    ): Effect.Effect<void, E> {
      return Effect.gen(function* () {
        const request = (requests.get(serverId) ?? 0) + 1;
        requests.set(serverId, request);
        const cursor = cursors.get(serverId);
        const value = yield* load();
        if (requests.get(serverId) === request && cursors.get(serverId) === cursor && isCurrent()) apply(value);
      });
    },
  };
}

export function mergeRemoteUnreadIds(current: string[], reads: Record<string, { unreadCount: number }>): string[] {
  const next = [
    ...current.filter((id) => !(id in reads)),
    ...Object.entries(reads)
      .filter(([, state]) => state.unreadCount > 0)
      .map(([id]) => id),
  ];
  return next.length === current.length && next.every((id, index) => id === current[index]) ? current : next;
}

export const resyncRemoteConversations = Effect.fn("RemoteRecovery.resyncConversations")(function* <E>(input: {
  agentIds: string[];
  cached: Record<string, ConversationSnapshot>;
  load: (agentId: string) => Effect.Effect<ConversationSnapshot, E>;
  apply: (snapshot: ConversationSnapshot) => void;
  isCurrent: () => boolean;
}) {
  for (const agentId of input.agentIds) {
    if (!input.isCurrent()) return;
    if (!input.cached[agentId]) continue;
    const snapshot = yield* input.load(agentId);
    if (!input.isCurrent()) return;
    input.apply(snapshot);
  }
});

const REMOTE_ANSWER_IDLE_MAX_MILLISECONDS = 60_000;

export function createLegacyDownloadQueue() {
  const slots = new Map<string, { lock: Semaphore.Semaphore; users: number }>();
  return <A, E, R>(hostId: string, size: number, download: Effect.Effect<A, E, R>) => {
    const key = JSON.stringify([hostId, size]);
    return Effect.acquireUseRelease(
      Effect.sync(() => {
        const slot = slots.get(key) ?? { lock: Semaphore.makeUnsafe(1), users: 0 };
        slot.users += 1;
        slots.set(key, slot);
        return slot;
      }),
      (slot) => slot.lock.withPermit(download),
      (slot) =>
        Effect.sync(() => {
          slot.users -= 1;
          if (slot.users === 0) slots.delete(key);
        }),
    );
  };
}

export function startRemoteRequestDeadline(
  timeoutMs: number,
  lastAnswerAt: () => number,
  lastProgressAt: () => number,
  expire: () => void,
  rearm: (timer: ClientTimer) => void,
): ClientTimer {
  const sentAt = performance.now();
  const limitAt = sentAt + Math.max(timeoutMs, REMOTE_REQUEST_MAX_WAIT_MILLISECONDS);
  const answerIdleMs = Math.max(timeoutMs, REMOTE_ANSWER_IDLE_MAX_MILLISECONDS);
  const check = () => {
    const now = performance.now();
    const answeredAt = Math.max(sentAt, lastAnswerAt());
    const next = Math.min(Math.max(answeredAt, lastProgressAt()) + timeoutMs, answeredAt + answerIdleMs, limitAt);
    if (now >= next) expire();
    else rearm(clientRuntime.setTimeout(check, next - now));
  };
  return clientRuntime.setTimeout(check, timeoutMs);
}

export function remoteWorkspaceReadTimeout(method: string, path: string): number | undefined {
  const route = path.split("?")[0];
  if (method === "POST" && route === SIDEBAR_FOLDERS_ROUTES.read) return 15_000;
  if (method !== "GET") return undefined;
  return route === TEAM_API_ROUTES.compatibility ||
    route === TEAM_API_ROUTES.agents.all ||
    route === TEAM_API_ROUTES.agents.status ||
    route === TEAM_API_ROUTES.agents.models ||
    route === TEAM_API_ROUTES.sidebarLayout.state ||
    route === TEAM_API_ROUTES.browser.tabs ||
    route === TEAM_API_ROUTES.agents.conversationReads ||
    /^\/v1\/agents\/[^/]+\/(?:conversation(?:-page)?|queue)$/.test(route ?? "")
    ? 15_000
    : undefined;
}
