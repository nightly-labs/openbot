import { ACCOUNT_BOOKMARK_HEADER, isAccountBookmark, newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import { Effect, Schema } from "effect";
import { type AccountLiveBindings, accountLiveNamespace, hostListCopyOn } from "./account-live";
import type { AccountLive } from "./account-live-object";
import { d1OverloadedRecently, rememberD1Overload } from "./observed-d1";
import { type RemoteControlPlane, RemoteControlPlaneError } from "./remote-control-plane";
import type { AuthUser } from "./types";

export const HOST_LIST_COPY_MAX_AGE_MS = 45_000;

export type HostList = Effect.Success<ReturnType<RemoteControlPlane["listHostsWithTransfers"]>>;

export type HostListCopyReply =
  | { readonly kind: "list"; readonly text: string }
  | {
      readonly kind: "refused";
      readonly status: number;
      readonly code: string;
      readonly message: string;
      readonly overloaded: boolean;
    }
  | { readonly kind: "failed"; readonly overloaded: boolean };

export class HostListCopyFailed extends Schema.TaggedError<HostListCopyFailed>()("HostListCopyFailed", {}) {}

export function hostListCopyNamespace(bindings: AccountLiveBindings): DurableObjectNamespace<AccountLive> | null {
  return hostListCopyOn(bindings) ? accountLiveNamespace(bindings) : null;
}

export function requestBookmark(request: Request): string | null {
  const value = request.headers.get(ACCOUNT_BOOKMARK_HEADER);
  return isAccountBookmark(value) ? value : null;
}

interface KeptHostList {
  readonly userId: string;
  readonly email: string;
  readonly text: string;
  readonly bookmark: string | null;
  readonly readAt: number;
}

interface HostListRead {
  readonly generation: number;
  readonly userId: string;
  readonly email: string;
  readonly bookmark: string | null;
  readonly reply: Promise<HostListCopyReply>;
}

function sameAccount(kept: { readonly userId: string; readonly email: string }, user: AuthUser): boolean {
  return kept.userId === user.id && kept.email === user.email;
}

function covers(kept: string | null, wanted: string | null): boolean {
  return wanted === null || newerAccountBookmark(kept, wanted) === kept;
}

export interface HostListSource {
  read(user: AuthUser, bookmark: string | null): Promise<{ readonly body: HostList; readonly bookmark: string | null }>;
}

export class HostListCopy {
  #kept: KeptHostList | null = null;
  #reading: HostListRead | null = null;
  #generation = 0;

  constructor(readonly source: HostListSource) {}

  clear(): void {
    this.#kept = null;
    this.#reading = null;
    this.#generation += 1;
  }

  list(user: AuthUser, bookmark: string | null, now: number): Promise<HostListCopyReply> {
    const kept = this.#kept;
    if (
      kept &&
      sameAccount(kept, user) &&
      now - kept.readAt < HOST_LIST_COPY_MAX_AGE_MS &&
      covers(kept.bookmark, bookmark)
    )
      return Promise.resolve({ kind: "list", text: kept.text });
    const reading = this.#reading;
    if (
      reading &&
      reading.generation === this.#generation &&
      sameAccount(reading, user) &&
      covers(reading.bookmark, bookmark)
    )
      return reading.reply;
    const generation = this.#generation;
    const reply: Promise<HostListCopyReply> = this.#read(generation, user, bookmark, now).finally(() => {
      if (this.#reading?.reply === reply) this.#reading = null;
    });
    this.#reading = { generation, userId: user.id, email: user.email, bookmark, reply };
    return reply;
  }

  async #read(generation: number, user: AuthUser, bookmark: string | null, readAt: number): Promise<HostListCopyReply> {
    try {
      const listed = await this.source.read(user, bookmark);
      const text = JSON.stringify(listed.body);
      if (generation === this.#generation)
        this.#kept = {
          userId: user.id,
          email: user.email,
          text,
          bookmark: newerAccountBookmark(bookmark, listed.bookmark),
          readAt,
        };
      return { kind: "list", text };
    } catch (error) {
      const overloaded = d1OverloadedRecently(Date.now());
      if (error instanceof RemoteControlPlaneError)
        return { kind: "refused", status: error.status, code: error.code, message: error.message, overloaded };
      console.error("Host list copy read failed.");
      return { kind: "failed", overloaded };
    }
  }
}

async function askHostListCopy(
  namespace: DurableObjectNamespace<AccountLive>,
  user: AuthUser,
  bookmark: string | null,
): Promise<HostListCopyReply> {
  return await namespace.get(namespace.idFromName(user.id)).hostList(user, bookmark);
}

export const copiedHostList = Effect.fn("HostListCopy.list")(function* (
  namespace: DurableObjectNamespace<AccountLive>,
  user: AuthUser,
  bookmark: string | null,
): Effect.fn.Return<string | null, RemoteControlPlaneError | HostListCopyFailed> {
  const reply = yield* Effect.tryPromise(() => askHostListCopy(namespace, user, bookmark)).pipe(
    Effect.catch(() => Effect.succeed(null)),
  );
  if (reply === null) return null;
  if (reply.kind === "list") return reply.text;
  if (reply.overloaded) rememberD1Overload();
  if (reply.kind === "refused") return yield* new RemoteControlPlaneError(reply.status, reply.code, reply.message);
  return yield* new HostListCopyFailed();
});
