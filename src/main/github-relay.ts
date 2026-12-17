import type { GitHubDeliveryStatus } from "@openbot/contracts/signal-protocol/github-route";
import { Effect, Result } from "effect";
import type { WorkflowsHandle } from "../backend/workflows/workflows";
import type { CentralAuthOperationError } from "./central-auth-effects";
import type { GitHubRouteTicket, GitHubRouteTicketRepository } from "./central-auth-manager";
import { RemoteWorkflowError, toRemoteWorkflowError } from "./remote-service-effects";
import type { GitHubIngressDelivery, GitHubIngressHandler, GitHubRouteIssue, SignalIngress } from "./signal-ingress";

interface GitHubRelayAccount {
  issueGitHubRoute(
    hostId: string,
    githubTokens: readonly string[],
    repositories: readonly string[],
  ): Effect.Effect<GitHubRouteTicket, CentralAuthOperationError>;
}

export interface GitHubRelayOptions {
  account: GitHubRelayAccount;
  githubTokens(): Effect.Effect<readonly string[], unknown>;
  ingress(): SignalIngress;
}

export class GitHubRelay {
  readonly #options: GitHubRelayOptions;
  #repositories: readonly string[] = [];
  #release: (() => void) | null = null;
  #routed = new Map<string, GitHubRouteTicketRepository>();

  constructor(options: GitHubRelayOptions) {
    this.#options = options;
  }

  setRepositories(names: readonly string[]): void {
    const next = [...new Set(names.map((name) => name.toLowerCase()))].sort();
    const changed = next.join("\n") !== this.#repositories.join("\n");
    this.#repositories = next;
    const ingress = this.#options.ingress();
    if (next.length === 0) {
      this.#release?.();
      this.#release = null;
      this.#routed = new Map();
      return;
    }
    if (!this.#release) this.#release = ingress.acquireGitHub();
    else if (changed) ingress.reconnect();
  }

  connected(): boolean {
    return this.#options.ingress().githubReady();
  }

  routed(fullName: string): GitHubRouteTicketRepository | null {
    return this.#routed.get(fullName.toLowerCase()) ?? null;
  }

  handle(handler: GitHubIngressHandler | null): void {
    this.#options.ingress().handleGitHub(handler);
  }

  stop(): void {
    this.setRepositories([]);
    this.handle(null);
  }

  readonly issueRoute = Effect.fn("GitHubRelay.issueRoute")(function* (
    this: GitHubRelay,
    hostId: string,
  ): Effect.fn.Return<GitHubRouteIssue, RemoteWorkflowError> {
    const repositories = this.#repositories;
    const tokens = yield* this.#options
      .githubTokens()
      .pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause })));
    if (!tokens.length) return yield* new RemoteWorkflowError({ cause: new Error("GitHub is not connected.") });
    const issued = yield* this.#options.account
      .issueGitHubRoute(hostId, tokens, repositories)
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
