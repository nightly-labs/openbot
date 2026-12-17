import { decodeRecord, requiredBoolean } from "@openbot/contracts/ipc-decoding";
import { CONNECTORS_ROUTES } from "@openbot/contracts/team-protocol/connectors-v1";
import { Effect } from "effect";
import type { MessagingService } from "../backend/messaging/messaging-service";
import type { ResponseDecoder } from "./remote-host-decoding";
import type { RemoteRequestInit } from "./remote-server-client";
import type { RemoteWorkflowError } from "./remote-service-effects";

const PENDING_TTL_MS = 15 * 60_000;

export type RelayedPlatform = "slack" | "discord";

export interface RelayedInstallsRemote {
  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init?: RemoteRequestInit,
  ): Effect.Effect<T, RemoteWorkflowError>;
}

export class RelayedMessagingInstalls {
  readonly #remote: RelayedInstallsRemote;
  readonly #pending = new Map<string, { serverId: string; platform: RelayedPlatform; expiresAt: number }>();

  constructor(remote: RelayedInstallsRemote) {
    this.#remote = remote;
  }

  remember(platform: RelayedPlatform, nonce: string, serverId: string): void {
    this.#prune();
    this.#pending.set(nonce, { serverId, platform, expiresAt: Date.now() + PENDING_TTL_MS });
  }

  readonly forward = Effect.fn("RelayedMessagingInstalls.forward")(function* (
    this: RelayedMessagingInstalls,
    platform: RelayedPlatform,
    nonce: string,
    grant: string,
  ): Effect.fn.Return<boolean, RemoteWorkflowError> {
    this.#prune();
    const pending = this.#pending.get(nonce);
    if (pending?.platform !== platform) return false;
    this.#pending.delete(nonce);
    const restore = () => this.#pending.set(nonce, pending);
    const accepted = yield* this.#remote
      .request(
        pending.serverId,
        CONNECTORS_ROUTES.messagingComplete,
        (value) => requiredBoolean(decodeRecord(value, "Messaging install"), "accepted"),
        { method: "POST", body: { platform, nonce, grant } },
      )
      .pipe(Effect.tapError(() => Effect.sync(restore)));
    if (!accepted) restore();
    return accepted;
  });

  #prune(): void {
    const now = Date.now();
    for (const [nonce, pending] of this.#pending) if (pending.expiresAt < now) this.#pending.delete(nonce);
  }
}

export function completeMessagingInstall(
  messaging: Pick<MessagingService, "completeSlackWorkspace" | "completeDiscordGuild">,
  relayed: RelayedMessagingInstalls,
  platform: RelayedPlatform,
  nonce: string,
  grant: string,
) {
  const completed =
    platform === "slack"
      ? messaging.completeSlackWorkspace(nonce, grant)
      : messaging.completeDiscordGuild(nonce, grant);
  return completed.pipe(
    Effect.flatMap((accepted) => (accepted ? Effect.succeed(true) : relayed.forward(platform, nonce, grant))),
  );
}
