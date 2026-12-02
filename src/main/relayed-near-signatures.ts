import { decodeRecord, requiredBoolean } from "@openbot/contracts/ipc-decoding";
import { NEAR_WALLET_ROUTES } from "@openbot/contracts/team-protocol/near-wallet-v1";
import { Effect } from "effect";
import type { RelayedInstallsRemote } from "./relayed-messaging-installs";
import type { RemoteWorkflowError } from "./remote-service-effects";

const PENDING_TTL_MS = 10 * 60_000;

export class RelayedNearSignatures {
  readonly #remote: RelayedInstallsRemote;
  readonly #pending = new Map<string, { serverId: string; expiresAt: number }>();

  constructor(remote: RelayedInstallsRemote) {
    this.#remote = remote;
  }

  remember(nonce: string, serverId: string): void {
    this.#prune();
    this.#pending.set(nonce, { serverId, expiresAt: Date.now() + PENDING_TTL_MS });
  }

  readonly forward = Effect.fn("RelayedNearSignatures.forward")(function* (
    this: RelayedNearSignatures,
    nonce: string,
    data: string,
  ): Effect.fn.Return<boolean, RemoteWorkflowError> {
    this.#prune();
    const pending = this.#pending.get(nonce);
    if (!pending) return false;
    const accepted = yield* this.#remote.request(
      pending.serverId,
      NEAR_WALLET_ROUTES.signature,
      (value) => requiredBoolean(decodeRecord(value, "NEAR signature"), "accepted"),
      { method: "POST", body: { nonce, data } },
    );
    this.#pending.delete(nonce);
    return accepted;
  });

  #prune(): void {
    const now = Date.now();
    for (const [nonce, pending] of this.#pending) if (pending.expiresAt < now) this.#pending.delete(nonce);
  }
}
