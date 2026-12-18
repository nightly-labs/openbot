import { Effect } from "effect";
import { type AccountLiveBindings, accountLiveNamespace } from "./account-live";
import type { AccountLive } from "./account-live-object";
import { type HostD1ModeBindings, hostD1WriteTruth } from "./host-d1";
import type { HostState } from "./host-state-object";
import { replicaD1 } from "./observed-d1";

export const HOST_LIVE_HOST_HEADER = "x-openbot-live-host";
export const HOST_LIVE_CREDENTIAL_HEADER = "x-openbot-live-credential";
export const HOST_LIVE_OFFLINE_DELAY_MS = 3_000;
export const HOST_LIVE_SOCKETS_PER_HOST = 4;

const HOST_PRESENCE_CONCURRENCY = 6;
const HOST_LIVE_CLOSE_CALL_LIMIT = "1 second";
const HOST_PRESENCE_CALL_LIMIT = "1 second";
const HOST_PRESENCE_MEMBER_LIMIT = 1_000;
const ACTIVE_MEMBERS = "SELECT user_id FROM remote_memberships WHERE host_id = ? AND status = 'active' LIMIT ?";

export interface HostLiveBindings {
  readonly HOST_STATE?: DurableObjectNamespace<HostState>;
  readonly HOST_LIVE_PUSH?: string;
}

export interface HostLiveCloser {
  close(hostId: string, keepCredential: string | null): Effect.Effect<void>;
}

export type HostPresenceBindings = AccountLiveBindings &
  HostD1ModeBindings & {
    readonly DB: D1Database;
  };

export function hostLiveNamespace(bindings: HostLiveBindings): DurableObjectNamespace<HostState> | null {
  return bindings.HOST_STATE ?? null;
}

export function hostLivePushOn(bindings: HostLiveBindings): boolean {
  return bindings.HOST_LIVE_PUSH?.trim() === "on";
}

function hostLivePushNamespace(bindings: HostLiveBindings): DurableObjectNamespace<HostState> | null {
  return hostLivePushOn(bindings) ? hostLiveNamespace(bindings) : null;
}

export function hostLiveCloser(bindings: HostLiveBindings): HostLiveCloser | null {
  const namespace = hostLivePushNamespace(bindings);
  if (!namespace) return null;
  return {
    close: (hostId, keepCredential) =>
      Effect.tryPromise(() => namespace.get(namespace.idFromName(hostId)).closeHostSockets(keepCredential)).pipe(
        Effect.timeout(HOST_LIVE_CLOSE_CALL_LIMIT),
        Effect.asVoid,
        Effect.catch(() => Effect.sync(() => console.error("Host live socket close failed."))),
      ),
  };
}

function activeMembers(database: D1Database, hostId: string): Effect.Effect<readonly string[]> {
  return Effect.tryPromise(() =>
    database.prepare(ACTIVE_MEMBERS).bind(hostId, HOST_PRESENCE_MEMBER_LIMIT).all<{ user_id: string }>(),
  ).pipe(
    Effect.map((rows) => rows.results.map((row) => row.user_id)),
    Effect.catch(() =>
      Effect.sync(() => {
        console.error("Host presence member read failed.");
        return [];
      }),
    ),
  );
}

function tellMember(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  hostId: string,
  online: boolean,
  at: number,
): Effect.Effect<number> {
  return Effect.tryPromise(() => namespace.get(namespace.idFromName(userId)).presence(hostId, online, at)).pipe(
    Effect.timeout(HOST_PRESENCE_CALL_LIMIT),
    Effect.catch(() =>
      Effect.sync(() => {
        console.error("Host presence notification failed.");
        return 0;
      }),
    ),
  );
}

export function announceHostPresence(
  bindings: HostPresenceBindings,
  hostId: string,
  online: boolean,
  at: number,
): Effect.Effect<number> {
  const namespace = accountLiveNamespace(bindings);
  if (!namespace) return Effect.succeed(0);
  return activeMembers(hostD1WriteTruth(bindings) ?? replicaD1(bindings.DB), hostId).pipe(
    Effect.flatMap((userIds) =>
      Effect.forEach(userIds, (userId) => tellMember(namespace, userId, hostId, online, at), {
        concurrency: HOST_PRESENCE_CONCURRENCY,
      }),
    ),
    Effect.map((sent) => sent.reduce((total, sockets) => total + sockets, 0)),
  );
}
