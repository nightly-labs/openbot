import { WEBHOOK_EVENTS_PATH } from "@openbot/contracts/signal-protocol/webhook-route";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { CentralAuthOperationError } from "./central-auth-effects";
import { HostEventsFailure, WebhookRouteConflict } from "./host-events-api";
import type { HostWebhookRelay } from "./host-events-service";
import type { SignalIngress } from "./signal-ingress";
import { webhookDomainUrl } from "./webhook-domain";

interface WebhookRelayAccount {
  registerWebhookRoute(hostId: string, routeId: string): Effect.Effect<void, CentralAuthOperationError>;
  revokeWebhookRoute(hostId: string, routeId: string): Effect.Effect<void, CentralAuthOperationError>;
  issueRemoteHostTicket(hostId: string): Effect.Effect<{ signalUrl: string }, CentralAuthOperationError>;
}

type WebhookHostRegistration = "registered" | "removed" | "unchanged";

export interface WebhookRelayOptions {
  account: WebhookRelayAccount;
  ingress: SignalIngress;
  hostId(): string | null;
  ensureHost(replaceCredential: boolean): Effect.Effect<WebhookHostRegistration>;
  connectAgain(): Effect.Effect<void, { readonly cause: unknown }>;
  domain(): string | null;
}

function hasAuthCode(failure: CentralAuthOperationError, code: string): boolean {
  const { cause } = failure;
  return cause instanceof Error && "code" in cause && cause.code === code;
}

export class WebhookRelay implements HostWebhookRelay {
  readonly #options: WebhookRelayOptions;
  #release: (() => void) | null = null;
  #publicOrigin: { hostId: string; url: string } | null = null;
  #removed = false;
  #credentialReplaced = false;

  constructor(options: WebhookRelayOptions) {
    this.#options = options;
  }

  connected(): boolean {
    return this.#options.ingress.webhookReady();
  }

  removed(): boolean {
    return this.#removed && !this.connected();
  }

  ensureHost(): Effect.Effect<void> {
    return this.#ensureHost(false);
  }

  connectAgain(): Effect.Effect<void, { readonly cause: unknown }> {
    return this.#options.connectAgain().pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          this.#credentialReplaced = false;
          this.refresh();
        }),
      ),
    );
  }

  #ensureHost(replaceCredential: boolean): Effect.Effect<void> {
    return this.#options.ensureHost(replaceCredential).pipe(
      Effect.flatMap((registration) =>
        Effect.sync(() => {
          if (registration !== "unchanged") this.#removed = registration === "removed";
        }),
      ),
    );
  }

  setEnabled(enabled: boolean): void {
    if (enabled && !this.#release) this.#release = this.#options.ingress.acquireWebhooks();
    else if (!enabled && this.#release) {
      this.#release();
      this.#release = null;
    }
  }

  setAccountActive(active: boolean): void {
    this.#removed = false;
    this.#credentialReplaced = false;
    if (this.#release) this.#options.ingress.reconnect();
    if (!active) this.setEnabled(false);
  }

  refresh(): void {
    if (this.#release) this.#options.ingress.reconnect();
  }

  stop(): void {
    this.setEnabled(false);
    this.#options.ingress.handleWebhooks(null);
  }

  readonly registerRoute = Effect.fn("WebhookRelay.registerRoute")(function* (this: WebhookRelay, routeId: string) {
    const hostId = yield* this.#host();
    const register = this.#options.account.registerWebhookRoute(hostId, routeId);
    yield* register.pipe(
      Effect.catch((failure) => {
        if (!hasAuthCode(failure, "host_unauthorized") || this.#removed || this.#credentialReplaced)
          return Effect.fail(failure);
        return Effect.sync(() => {
          this.#credentialReplaced = true;
        }).pipe(Effect.andThen(this.#ensureHost(true)), Effect.andThen(register));
      }),
      Effect.mapError((failure) =>
        hasAuthCode(failure, "webhook_route_conflict") ? new WebhookRouteConflict() : failure,
      ),
    );
    this.#removed = false;
    this.#credentialReplaced = false;
    const domain = this.#options.domain();
    if (domain !== null) return webhookDomainUrl(domain, routeId);
    if (this.#publicOrigin?.hostId !== hostId) {
      const ticket = yield* this.#options.account.issueRemoteHostTicket(hostId);
      const url = new URL(ticket.signalUrl);
      url.protocol = url.protocol === "ws:" ? "http:" : "https:";
      url.pathname = WEBHOOK_EVENTS_PATH;
      url.search = "";
      url.hash = "";
      this.#publicOrigin = { hostId, url: url.toString() };
    }
    return `${this.#publicOrigin.url}/${encodeURIComponent(routeId)}`;
  }).bind(this);

  readonly revokeRoute = Effect.fn("WebhookRelay.revokeRoute")(function* (this: WebhookRelay, routeId: string) {
    const hostId = yield* this.#host();
    yield* this.#options.account.revokeWebhookRoute(hostId, routeId);
  }).bind(this);

  readonly #host = Effect.fn("WebhookRelay.host")(function* (this: WebhookRelay) {
    const hostId = this.#options.hostId();
    if (!hostId)
      return yield* new HostEventsFailure({ cause: new Error(sourceText("error.backend.webhookRouteUnavailable")) });
    return hostId;
  });
}
