import type { GitHubDeliveryStatus } from "@openbot/contracts/signal-protocol/github-route";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Result, Semaphore } from "effect";
import type { WorkflowsHandle } from "../backend/workflows/workflows";
import type { CentralAuthOperationError } from "./central-auth-effects";
import type { GitHubRouteTicket, GitHubRouteTicketRepository } from "./central-auth-manager";
import type { GitHubRouteHeldFile } from "./github-route-held";
import { RemoteWorkflowError, toRemoteWorkflowError } from "./remote-service-effects";
import type { GitHubIngressDelivery, GitHubIngressHandler, GitHubRouteIssue, SignalIngress } from "./signal-ingress";

const logger = createOpenBotLogger("github-relay");

const HELD_REFRESH_MS = 60_000;

interface GitHubRelayAccount {
  issueGitHubRoute(
    hostId: string,
    githubToken: string,
    repositories: readonly string[],
  ): Effect.Effect<GitHubRouteTicket, CentralAuthOperationError>;
}

export interface GitHubRelayOptions {
  account: GitHubRelayAccount;
  githubToken(): Effect.Effect<string | null, unknown>;
  ingress(): Pick<SignalIngress, "acquireGitHub" | "reconnect" | "githubReady" | "handleGitHub">;
  held: GitHubRouteHeldFile;
}

export interface GitHubRelayHandler {
  deliver: GitHubIngressHandler["deliver"];
  offline(from: number, to: number): Effect.Effect<void, unknown>;
}

function earliest(first: number | null, second: number | null): number | null {
  if (first === null) return second;
  if (second === null) return first;
  return Math.min(first, second);
}

export class GitHubRelay {
  readonly #options: GitHubRelayOptions;
  #repositories: readonly string[] = [];
  #release: (() => void) | null = null;
  #routed = new Map<string, GitHubRouteTicketRepository>();
  #heldTimer: ReturnType<typeof setInterval> | null = null;
  #heldRead = false;
  #gapFrom: number | null = null;
  readonly #heldFile = Semaphore.makeUnsafe(1);

  constructor(options: GitHubRelayOptions) {
    this.#options = options;
  }

  setRepositories(names: readonly string[]): void {
    const next = [...new Set(names.map((name) => name.toLowerCase()))].sort();
    const changed = next.join("\n") !== this.#repositories.join("\n");
    this.#repositories = next;
    const ingress = this.#options.ingress();
    if (next.length === 0) {
      this.#releaseRoute();
      this.#heldRead = true;
      this.#gapFrom = null;
      void Effect.runPromise(this.#heldFile.withPermit(this.#options.held.clear));
      return;
    }
    if (!this.#release) {
      this.#release = ingress.acquireGitHub();
      this.#heldTimer = setInterval(() => void Effect.runPromise(this.#markHeld()), HELD_REFRESH_MS);
      this.#heldTimer.unref?.();
    } else if (changed) ingress.reconnect();
  }

  connected(): boolean {
    return this.#options.ingress().githubReady();
  }

  routed(fullName: string): GitHubRouteTicketRepository | null {
    return this.#routed.get(fullName.toLowerCase()) ?? null;
  }

  handle(handler: GitHubRelayHandler | null): void {
    this.#options
      .ingress()
      .handleGitHub(handler && { deliver: handler.deliver, ready: (lostAt) => this.#ready(handler, lostAt) });
  }

  readonly stop = Effect.fn("GitHubRelay.stop")(function* (this: GitHubRelay) {
    this.handle(null);
    yield* this.#markHeld();
    this.#releaseRoute();
  }).bind(this);

  #releaseRoute(): void {
    if (this.#heldTimer) clearInterval(this.#heldTimer);
    this.#heldTimer = null;
    this.#release?.();
    this.#release = null;
    this.#routed = new Map();
  }

  readonly #markHeld = Effect.fn("GitHubRelay.markHeld")(function* (this: GitHubRelay) {
    yield* this.#heldFile.withPermit(
      Effect.suspend(() =>
        !this.#release || !this.#heldRead || this.#gapFrom !== null || !this.connected()
          ? Effect.void
          : this.#options.held
              .write(Date.now())
              .pipe(
                Effect.catch((failure) =>
                  Effect.sync(() => logger.warn("The time of the GitHub route was not saved.", toLogValue(failure))),
                ),
              ),
      ),
    );
  }).bind(this);

  readonly #ready = Effect.fn("GitHubRelay.ready")(function* (
    this: GitHubRelay,
    handler: GitHubRelayHandler,
    lostAt: number | null,
  ) {
    if (!this.#heldRead) {
      const saved = yield* this.#options.held.read;
      this.#heldRead = true;
      this.#gapFrom = earliest(this.#gapFrom, saved);
    }
    const from = earliest(lostAt, this.#gapFrom);
    if (from !== null) {
      const recorded = yield* handler.offline(from, Date.now()).pipe(Effect.result);
      this.#gapFrom = Result.isFailure(recorded) ? from : null;
    }
    yield* this.#markHeld();
  }).bind(this);

  readonly issueRoute = Effect.fn("GitHubRelay.issueRoute")(function* (
    this: GitHubRelay,
    hostId: string,
  ): Effect.fn.Return<GitHubRouteIssue, RemoteWorkflowError> {
    const repositories = this.#repositories;
    const token = yield* this.#options
      .githubToken()
      .pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
    if (!token) return yield* new RemoteWorkflowError({ cause: new Error("GitHub is not connected.") });
    const issued = yield* this.#options.account
      .issueGitHubRoute(hostId, token, repositories)
      .pipe(toRemoteWorkflowError);
    const routed = new Map(issued.repositories.map((repository) => [repository.fullName.toLowerCase(), repository]));
    this.#routed = routed;
    return { ticket: issued.ticket, complete: repositories.every((name) => routed.has(name)) };
  }).bind(this);
}

export const receiveGitHubDelivery = Effect.fn("receiveGitHubDelivery")(function* (
  workflows: Pick<WorkflowsHandle, "receiveGitHub">,
  delivery: GitHubIngressDelivery,
) {
  const answer = (status: GitHubDeliveryStatus) => ({ status });
  const body = yield* Effect.try({
    try: (): unknown => JSON.parse(new TextDecoder().decode(delivery.body)),
    catch: () => "invalid",
  }).pipe(Effect.result);
  if (Result.isFailure(body)) return answer(400);
  const result = yield* workflows.receiveGitHub({
    event: delivery.event,
    deliveryId: delivery.deliveryId,
    body: body.success,
  });
  return answer(result.kind === "saved" ? 202 : 404);
});
