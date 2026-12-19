import { randomUUID } from "node:crypto";
import {
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  decodeHostLiveActivityResult,
  decodeHostLiveState,
  encodeHostLiveActivityRequest,
  type HostLiveActivityResult,
  type HostLiveFeature,
  hostLivePath,
} from "@openbot/contracts/account-live";
import type { LiveActivityRelayPush } from "@openbot/contracts/live-activity-relay";
import { ACCOUNT_LIVE_RETRY_LIMIT } from "@openbot/team-client/account-live";
import { Context, Effect, Fiber, Layer, Option, Schema, Scope, Semaphore } from "effect";
import WebSocket from "ws";
import { liveMessageText, openLiveWebSocket } from "./live-websocket";
import { proxyUrlFromRules } from "./signal-ingress";

export interface HostLiveTarget {
  readonly hostId: string;
  readonly credential: string;
}

interface HostLiveTimings {
  readonly reconnectMinMs: number;
  readonly reconnectMaxMs: number;
  readonly failureBaseMs: number;
  readonly failureMaxMs: number;
  readonly disabledRetryMs: number;
  readonly stableMs: number;
  readonly pingIntervalMs: number;
  readonly pongTimeoutMs: number;
  readonly handshakeTimeoutMs: number;
  readonly pushReplyTimeoutMs: number;
}

const HOST_LIVE_TIMINGS: HostLiveTimings = {
  reconnectMinMs: 500,
  reconnectMaxMs: 2_500,
  failureBaseMs: 2_000,
  failureMaxMs: 5 * 60_000,
  disabledRetryMs: 30 * 60_000,
  stableMs: 30_000,
  pingIntervalMs: 30_000,
  pongTimeoutMs: 10_000,
  handshakeTimeoutMs: 15_000,
  pushReplyTimeoutMs: 8_000,
};

export type HostLiveStatus = "idle" | "connecting" | "live" | "waiting" | "disabled" | "refused" | "paused";

export interface HostLiveOptions {
  readonly apiUrl: () => string;
  readonly target: () => HostLiveTarget | null;
  readonly resolveProxy: (url: string) => Effect.Effect<string>;
  readonly warn: (message: string) => void;
  readonly timings?: Partial<HostLiveTimings>;
}

type SessionOutcome =
  | { readonly kind: "closed"; readonly livedMs: number }
  | { readonly kind: "failed"; readonly retryAfterMs: number; readonly proxyUnavailable?: boolean }
  | { readonly kind: "disabled" }
  | { readonly kind: "refused" };

interface SessionEvents {
  open(send: (text: string) => boolean): void;
  message(text: string): void;
  end(): void;
}

interface LiveChannel {
  readonly send: (text: string) => boolean;
  features: ReadonlySet<HostLiveFeature>;
}

interface RunningTarget {
  readonly key: string;
  readonly fiber: Fiber.Fiber<void>;
}

function hostLiveUrl(apiUrl: string, hostId: string): string {
  const url = new URL(hostLivePath(hostId), apiUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return url.toString();
}

function between(minMs: number, maxMs: number): number {
  return minMs + Math.random() * (maxMs - minMs);
}

function failureDelay(timings: HostLiveTimings, failures: number): number {
  const ceiling = Math.min(timings.failureMaxMs, timings.failureBaseMs * 2 ** (failures - 1));
  return between(ceiling / 2, ceiling);
}

const REFUSED: SessionOutcome = { kind: "refused" };
const DISABLED: SessionOutcome = { kind: "disabled" };
const FAILED: SessionOutcome = { kind: "failed", retryAfterMs: 0 };

function outcomeOfResponse(status: number | undefined, retryAfterMs: number): SessionOutcome {
  if (status === 401 || status === 403) return REFUSED;
  if (status === 404) return DISABLED;
  return { kind: "failed", retryAfterMs };
}

function openSession(
  url: string,
  credential: string,
  proxyUrl: string | null,
  timings: HostLiveTimings,
  events: SessionEvents,
) {
  return Effect.callback<SessionOutcome>((resume) => {
    const connection = openLiveWebSocket(url, credential, proxyUrl, timings.handshakeTimeoutMs, (status, delay) =>
      finish(outcomeOfResponse(status, delay)),
    );
    const { socket } = connection;
    let openedAt: number | null = null;
    let answeredPing = false;
    let finished = false;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let pongTimer: ReturnType<typeof setTimeout> | null = null;

    const release = (graceful: boolean) => {
      finished = true;
      events.end();
      if (pingTimer) clearInterval(pingTimer);
      if (pongTimer) clearTimeout(pongTimer);
      pingTimer = null;
      pongTimer = null;
      connection.release(graceful);
    };

    const finish = (outcome: SessionOutcome) => {
      if (finished) return;
      const proxyUnavailable = outcome.kind === "failed" && connection.proxyUnavailable;
      release(false);
      resume(Effect.succeed(proxyUnavailable ? { ...outcome, proxyUnavailable } : outcome));
    };

    const finishOpen = () => finish(openedAt === null ? FAILED : { kind: "closed", livedMs: Date.now() - openedAt });

    const ping = () => {
      if (pongTimer || socket.readyState !== WebSocket.OPEN) return;
      socket.send(ACCOUNT_LIVE_PING);
      pongTimer = setTimeout(() => (answeredPing ? finishOpen() : finish(FAILED)), timings.pongTimeoutMs);
    };

    socket.on("open", () => {
      openedAt = Date.now();
      pingTimer = setInterval(ping, timings.pingIntervalMs);
      events.open((text) => {
        if (finished || socket.readyState !== WebSocket.OPEN) return false;
        socket.send(text);
        return true;
      });
    });
    socket.on("message", (data, isBinary) => {
      const text = liveMessageText(data, isBinary);
      if (text === null) return;
      if (text !== ACCOUNT_LIVE_PONG) {
        events.message(text);
        return;
      }
      if (!pongTimer) return;
      answeredPing = true;
      clearTimeout(pongTimer);
      pongTimer = null;
    });
    socket.on("close", finishOpen);
    socket.on("error", finishOpen);
    return Effect.sync(() => {
      if (!finished) release(true);
    });
  });
}

export class HostLiveConnection extends Context.Service<
  HostLiveConnection,
  {
    refresh(restart: boolean): Effect.Effect<void>;
    readonly wake: Effect.Effect<void>;
    sendLiveActivity(push: LiveActivityRelayPush): Effect.Effect<HostLiveActivityResult | null>;
    readonly status: Effect.Effect<HostLiveStatus>;
  }
>()("openbot/main/HostLiveConnection") {
  static layer(options: HostLiveOptions) {
    return Layer.effect(
      HostLiveConnection,
      Effect.gen(function* () {
        const timings: HostLiveTimings = { ...HOST_LIVE_TIMINGS, ...options.timings };
        const scope = yield* Scope.Scope;
        const lock = yield* Semaphore.make(1);
        let running: RunningTarget | null = null;
        let status: HostLiveStatus = "idle";
        let channel: LiveChannel | null = null;
        const replies = new Map<string, (result: HostLiveActivityResult | null) => void>();

        const settle = (id: string, result: HostLiveActivityResult | null) => {
          const reply = replies.get(id);
          if (!reply) return;
          replies.delete(id);
          reply(result);
        };

        const events: SessionEvents = {
          open: (send) => {
            status = "live";
            channel = { send, features: new Set() };
          },
          message: (text) => {
            const state = decodeHostLiveState(text);
            if (state) {
              if (channel) channel.features = new Set(state.features);
              return;
            }
            const result = decodeHostLiveActivityResult(text);
            if (result) settle(result.id, result);
          },
          end: () => {
            channel = null;
            for (const id of [...replies.keys()]) settle(id, null);
          },
        };

        const sendLiveActivity = (push: LiveActivityRelayPush) =>
          Effect.callback<HostLiveActivityResult | null>((resume) => {
            const current = channel;
            if (!current?.features.has("live-activity")) {
              resume(Effect.succeed(null));
              return;
            }
            const id = randomUUID();
            replies.set(id, (result) => resume(Effect.succeed(result)));
            if (!current.send(encodeHostLiveActivityRequest(id, push))) settle(id, null);
            return Effect.sync(() => {
              replies.delete(id);
            });
          }).pipe(Effect.timeoutOption(timings.pushReplyTimeoutMs), Effect.map(Option.getOrNull));

        const session = Effect.fn("HostLive.session")(function* (target: HostLiveTarget) {
          const url = hostLiveUrl(options.apiUrl(), target.hostId);
          status = "connecting";
          const rules = yield* options
            .resolveProxy(url.replace(/^ws/u, "http"))
            .pipe(Effect.timeoutOption(timings.handshakeTimeoutMs));
          if (Option.isNone(rules)) return { kind: "failed", retryAfterMs: 0, proxyUnavailable: true } as const;
          return yield* openSession(url, target.credential, proxyUrlFromRules(rules.value), timings, events);
        });

        const run = Effect.fn("HostLive.run")(function* (target: HostLiveTarget) {
          let failures = 0;
          let proxyFailures = 0;
          while (true) {
            const outcome = yield* session(target);
            proxyFailures = outcome.kind === "failed" && outcome.proxyUnavailable ? proxyFailures + 1 : 0;
            if (proxyFailures >= ACCOUNT_LIVE_RETRY_LIMIT) {
              status = "paused";
              options.warn("The host live socket paused after repeated proxy failures.");
              return;
            }
            if (outcome.kind === "refused") {
              status = "refused";
              options.warn(
                "The account service refused the host credential for the live socket. It waits for a change.",
              );
              return;
            }
            if (outcome.kind === "disabled") {
              status = "disabled";
              failures = 0;
              yield* Effect.sleep(between(timings.disabledRetryMs * 0.75, timings.disabledRetryMs * 1.25));
              continue;
            }
            const stable = outcome.kind === "closed" && outcome.livedMs >= timings.stableMs;
            if (stable) failures = 0;
            if (outcome.kind === "failed") failures += 1;
            const delay =
              failures === 0
                ? between(timings.reconnectMinMs, timings.reconnectMaxMs)
                : failureDelay(timings, failures);
            if (outcome.kind === "closed" && !stable) failures += 1;
            status = "waiting";
            yield* Effect.sleep(
              outcome.kind === "failed" ? Math.min(timings.failureMaxMs, outcome.retryAfterMs + delay) : delay,
            );
          }
        });

        const halt = Effect.suspend(() => {
          const current = running;
          running = null;
          status = "idle";
          return current ? Fiber.interrupt(current.fiber) : Effect.void;
        });

        const refresh = Effect.fn("HostLive.refresh")(function* (restart: boolean) {
          const target = options.target();
          const key = target ? `${target.hostId}\n${target.credential}` : null;
          if (!restart && (running?.key ?? null) === key) return;
          yield* halt;
          if (!target || !key) return;
          const fiber = yield* Effect.forkIn(run(target), scope);
          running = { key, fiber };
        });

        yield* Effect.addFinalizer(() => halt);

        return HostLiveConnection.of({
          refresh: (restart) => lock.withPermit(refresh(restart)),
          wake: lock.withPermit(Effect.suspend(() => (status === "paused" ? refresh(true) : Effect.void))),
          sendLiveActivity,
          status: Effect.sync(() => status),
        });
      }),
    );
  }
}

export class LiveActivitySocketRefused extends Schema.TaggedError<LiveActivitySocketRefused>()(
  "LiveActivitySocketRefused",
  { status: Schema.Number, code: Schema.NullOr(Schema.String) },
) {}

const SOCKET_FINAL_STATUSES: ReadonlySet<number> = new Set([400, 429]);

export function sendLiveActivityWithFallback<E, R>(
  socket: Effect.Effect<HostLiveActivityResult | null, never, R>,
  http: Effect.Effect<"sent" | "gone", E, R>,
  refused: (error: LiveActivitySocketRefused) => E,
): Effect.Effect<"sent" | "gone", E, R> {
  return Effect.flatMap(socket, (result): Effect.Effect<"sent" | "gone", E, R> => {
    if (result?.status === 204) return Effect.succeed("sent" as const);
    if (result?.status === 410) return Effect.succeed("gone" as const);
    if (result && SOCKET_FINAL_STATUSES.has(result.status))
      return Effect.fail(refused(new LiveActivitySocketRefused({ status: result.status, code: result.code })));
    return http;
  });
}
