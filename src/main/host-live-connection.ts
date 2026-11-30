import { ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG, hostLivePath } from "@openbot/contracts/account-live";
import { Context, Effect, Fiber, Layer, Scope, Semaphore } from "effect";
import { HttpsProxyAgent } from "https-proxy-agent";
import WebSocket from "ws";
import { proxyUrlFromRules } from "./signal-ingress";

export interface HostLiveTarget {
  readonly hostId: string;
  readonly credential: string;
}

export interface HostLiveTimings {
  readonly reconnectMinMs: number;
  readonly reconnectMaxMs: number;
  readonly failureBaseMs: number;
  readonly failureMaxMs: number;
  readonly disabledRetryMs: number;
  readonly stableMs: number;
  readonly pingIntervalMs: number;
  readonly pongTimeoutMs: number;
  readonly handshakeTimeoutMs: number;
}

export const HOST_LIVE_TIMINGS: HostLiveTimings = {
  reconnectMinMs: 500,
  reconnectMaxMs: 2_500,
  failureBaseMs: 2_000,
  failureMaxMs: 5 * 60_000,
  disabledRetryMs: 30 * 60_000,
  stableMs: 30_000,
  pingIntervalMs: 30_000,
  pongTimeoutMs: 10_000,
  handshakeTimeoutMs: 15_000,
};

export type HostLiveStatus = "idle" | "connecting" | "live" | "waiting" | "disabled" | "refused";

export interface HostLiveOptions {
  readonly apiUrl: () => string;
  readonly target: () => HostLiveTarget | null;
  readonly resolveProxy: (url: string) => Effect.Effect<string>;
  readonly warn: (message: string) => void;
  readonly timings?: Partial<HostLiveTimings>;
}

type SessionOutcome =
  | { readonly kind: "closed"; readonly livedMs: number }
  | { readonly kind: "failed" }
  | { readonly kind: "disabled" }
  | { readonly kind: "refused" };

interface RunningTarget {
  readonly key: string;
  readonly fiber: Fiber.Fiber<void>;
}

export function hostLiveUrl(apiUrl: string, hostId: string): string {
  const url = new URL(hostLivePath(hostId), apiUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return url.toString();
}

function messageText(data: WebSocket.RawData, isBinary: boolean): string | null {
  if (isBinary) return null;
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.from(data).toString("utf8");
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
const FAILED: SessionOutcome = { kind: "failed" };

function outcomeOfResponse(status: number | undefined): SessionOutcome {
  if (status === 401 || status === 403) return REFUSED;
  if (status === 404) return DISABLED;
  return FAILED;
}

function openSession(
  url: string,
  credential: string,
  proxyUrl: string | null,
  timings: HostLiveTimings,
  live: () => void,
) {
  return Effect.callback<SessionOutcome>((resume) => {
    const socket = new WebSocket(url, {
      headers: { Authorization: `Bearer ${credential}` },
      handshakeTimeout: timings.handshakeTimeoutMs,
      ...(proxyUrl ? { agent: new HttpsProxyAgent(proxyUrl) } : {}),
    });
    let openedAt: number | null = null;
    let finished = false;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let pongTimer: ReturnType<typeof setTimeout> | null = null;

    const release = (graceful: boolean) => {
      finished = true;
      if (pingTimer) clearInterval(pingTimer);
      if (pongTimer) clearTimeout(pongTimer);
      pingTimer = null;
      pongTimer = null;
      socket.removeAllListeners();
      socket.on("error", () => undefined);
      if (graceful && socket.readyState === WebSocket.OPEN) socket.close(1000);
      else socket.terminate();
    };

    const finish = (outcome: SessionOutcome) => {
      if (finished) return;
      release(false);
      resume(Effect.succeed(outcome));
    };

    const finishOpen = () => finish(openedAt === null ? FAILED : { kind: "closed", livedMs: Date.now() - openedAt });

    const ping = () => {
      if (pongTimer || socket.readyState !== WebSocket.OPEN) return;
      socket.send(ACCOUNT_LIVE_PING);
      pongTimer = setTimeout(finishOpen, timings.pongTimeoutMs);
    };

    socket.on("unexpected-response", (_request, response) => {
      response.resume();
      finish(outcomeOfResponse(response.statusCode));
    });
    socket.on("open", () => {
      openedAt = Date.now();
      pingTimer = setInterval(ping, timings.pingIntervalMs);
      live();
    });
    socket.on("message", (data, isBinary) => {
      if (messageText(data, isBinary) !== ACCOUNT_LIVE_PONG || !pongTimer) return;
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
    readonly stop: Effect.Effect<void>;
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

        const session = Effect.fn("HostLive.session")(function* (target: HostLiveTarget) {
          const url = hostLiveUrl(options.apiUrl(), target.hostId);
          const proxyUrl = proxyUrlFromRules(yield* options.resolveProxy(url.replace(/^ws/u, "http")));
          status = "connecting";
          return yield* openSession(url, target.credential, proxyUrl, timings, () => {
            status = "live";
          });
        });

        const run = Effect.fn("HostLive.run")(function* (target: HostLiveTarget) {
          let failures = 0;
          while (true) {
            const outcome = yield* session(target);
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
            yield* Effect.sleep(delay);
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
          stop: lock.withPermit(halt),
          status: Effect.sync(() => status),
        });
      }),
    );
  }
}
