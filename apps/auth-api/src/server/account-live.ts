import type { AccountLiveFeature, AccountLiveTopic } from "@openbot/contracts/account-live";
import type { ExtensionSignInRequests } from "@openbot/contracts/extension-sign-in";
import { Effect } from "effect";
import type { AccountAnalytics, AccountAnalyticsEvent, CreditActionEvent } from "./account-analytics";
import type { AccountLive } from "./account-live-object";
import { settledD1SplitTruth } from "./d1-split-route";
import { type TruthAddBackCutBindings, truthAddBackCuts } from "./truth-add-back-cuts";

export const ACCOUNT_LIVE_ACCOUNT_HEADER = "x-openbot-live-account";

const ACCOUNT_LIVE_CHANGE_LIMIT = "1 second";
const ACCOUNT_LIVE_CHANGE_CONCURRENCY = 6;
const BALANCE_UNCHANGED_ACTIONS: ReadonlySet<CreditActionEvent["action"]> = new Set([
  "checkout_started",
  "checkout_expired",
]);

function changesCredits(event: AccountAnalyticsEvent): boolean {
  return event.name === "credit_action" && !BALANCE_UNCHANGED_ACTIONS.has(event.action);
}

export interface AccountLiveBindings extends TruthAddBackCutBindings {
  readonly ACCOUNT_LIVE?: DurableObjectNamespace<AccountLive>;
  readonly ACCOUNT_LIVE_TICKETS?: string;
  readonly ACCOUNT_LIVE_HOSTS?: string;
  readonly ACCOUNT_LIVE_SIGN_IN_STATE?: string;
  readonly HOST_LIST_COPY_MODE?: string;
  readonly EXTENSION_SIGN_IN_LIST_MODE?: string;
}

export function accountLiveTicketsOn(bindings: AccountLiveBindings): boolean {
  return bindings.ACCOUNT_LIVE_TICKETS?.trim() === "on";
}

export function accountLiveHostsOn(bindings: AccountLiveBindings): boolean {
  return bindings.ACCOUNT_LIVE_HOSTS?.trim() === "on";
}

export function hostListCopyOn(bindings: AccountLiveBindings): boolean {
  return bindings.HOST_LIST_COPY_MODE?.trim() === "on" && accountLiveNamespace(bindings) !== null;
}

export function accountLiveSignInStateOn(bindings: AccountLiveBindings): boolean {
  const setting = bindings.ACCOUNT_LIVE_SIGN_IN_STATE?.trim();
  return setting === undefined ? signInListCacheOn(bindings) : setting === "on";
}

export function accountLiveFeatures(bindings: AccountLiveBindings): AccountLiveFeature[] {
  return [
    ...(accountLiveTicketsOn(bindings) ? (["tickets"] as const) : []),
    ...(accountLiveHostsOn(bindings) ? (["hosts"] as const) : []),
    ...(accountLiveSignInStateOn(bindings) ? (["sign-in-requests"] as const) : []),
  ];
}

interface AccountLiveChange {
  readonly userId: string;
  readonly topics: readonly AccountLiveTopic[];
}

export interface AccountLiveStore {
  changed(changes: readonly AccountLiveChange[], bookmark: string | null): Effect.Effect<ReadonlySet<string>>;
  signInRequests(userId: string, bookmark?: string | null): Effect.Effect<void>;
  signInPending(userId: string, id: string, bookmark: string | null, now: number): Effect.Effect<void>;
}

export interface SignInListRead {
  readonly version: string;
  readonly listed: ExtensionSignInRequests | null;
  readonly bookmark: string | null;
}

export type SignInListMissReads = "primary" | "replica";

export interface SignInListCache {
  readonly missReads: SignInListMissReads;
  read(userId: string, now: number): Effect.Effect<SignInListRead | null>;
  remember(userId: string, version: string, listed: ExtensionSignInRequests, now: number): Effect.Effect<void>;
}

export function accountLiveNamespace(bindings: AccountLiveBindings): DurableObjectNamespace<AccountLive> | null {
  return bindings.ACCOUNT_LIVE ?? null;
}

function mergedChanges(changes: readonly AccountLiveChange[]): Map<string, Set<AccountLiveTopic>> {
  const merged = new Map<string, Set<AccountLiveTopic>>();
  for (const change of changes) {
    const topics = merged.get(change.userId) ?? new Set<AccountLiveTopic>();
    for (const topic of change.topics) topics.add(topic);
    merged.set(change.userId, topics);
  }
  return merged;
}

function changedUser(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  topics: readonly AccountLiveTopic[],
  bookmark: string | null,
): Effect.Effect<string | null> {
  return Effect.tryPromise(() => namespace.get(namespace.idFromName(userId)).changed([...topics], bookmark)).pipe(
    Effect.timeout(ACCOUNT_LIVE_CHANGE_LIMIT),
    Effect.as(userId),
    Effect.catch(() =>
      Effect.sync(() => {
        console.error("Account live change failed.");
        return null;
      }),
    ),
  );
}

function signInRequestsChanged(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  bookmark: string | null,
): Effect.Effect<void> {
  return Effect.tryPromise(() => namespace.get(namespace.idFromName(userId)).signInRequests(bookmark)).pipe(
    Effect.timeout(ACCOUNT_LIVE_CHANGE_LIMIT),
    Effect.asVoid,
    Effect.catch(() => Effect.sync(() => console.error("Account live sign-in notice failed."))),
  );
}

function signInPendingChecked(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  id: string,
  bookmark: string | null,
  now: number,
): Effect.Effect<void> {
  return Effect.tryPromise(() => namespace.get(namespace.idFromName(userId)).signInPending(id, bookmark, now)).pipe(
    Effect.timeout(ACCOUNT_LIVE_CHANGE_LIMIT),
    Effect.asVoid,
    Effect.catch(() => Effect.sync(() => console.error("Account live sign-in pending check failed."))),
  );
}

function signInListRead(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  now: number,
  store: boolean,
): Effect.Effect<SignInListRead | null> {
  return Effect.tryPromise(() => namespace.get(namespace.idFromName(userId)).signInList(now, store)).pipe(
    Effect.timeout(ACCOUNT_LIVE_CHANGE_LIMIT),
    Effect.map(
      (read): SignInListRead => ({ version: read.version, listed: read.listed, bookmark: read.bookmark ?? null }),
    ),
    Effect.catch(() =>
      Effect.sync(() => {
        console.error("Account live sign-in list read failed.");
        return null;
      }),
    ),
  );
}

function signInListRemembered(
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  version: string,
  listed: ExtensionSignInRequests,
  now: number,
  store: boolean,
): Effect.Effect<void> {
  return Effect.tryPromise(() =>
    namespace.get(namespace.idFromName(userId)).signInListed(version, listed, now, store),
  ).pipe(
    Effect.timeout(ACCOUNT_LIVE_CHANGE_LIMIT),
    Effect.asVoid,
    Effect.catch(() => Effect.void),
  );
}

export function signInListCache(
  bindings: AccountLiveBindings,
  schedule: (work: Effect.Effect<void>) => void,
): SignInListCache | null {
  const namespace = accountLiveNamespace(bindings);
  if (!namespace || !signInListCacheOn(bindings)) return null;
  const store = signInListStoreOn(bindings);
  return {
    missReads: signInListMissReads(bindings),
    read: (userId, now) => signInListRead(namespace, userId, now, store),
    remember: (userId, version, listed, now) =>
      Effect.sync(() => schedule(signInListRemembered(namespace, userId, version, listed, now, store))),
  };
}

function signInListCacheOn(bindings: AccountLiveBindings): boolean {
  return bindings.EXTENSION_SIGN_IN_LIST_MODE?.trim() === "object";
}

function signInListStoreOn(bindings: AccountLiveBindings): boolean {
  return signInListCacheOn(bindings) && truthAddBackCuts(bindings).has("list-store");
}

function signInListMissReads(bindings: AccountLiveBindings): SignInListMissReads {
  return truthAddBackCuts(bindings).has("list") ? "replica" : "primary";
}

export interface SignInNotice {
  readonly started: (userId: string, bookmark: string | null) => Effect.Effect<void>;
  readonly changed: (userId: string, bookmark: string | null) => Effect.Effect<void>;
  readonly pending: (userId: string, id: string, bookmark: string | null, now: number) => Effect.Effect<void>;
}

export const silentSignInNotice: SignInNotice = {
  started: () => Effect.void,
  changed: () => Effect.void,
  pending: () => Effect.void,
};

export function signInNotice(
  bindings: AccountLiveBindings,
  schedule: (work: Effect.Effect<void>) => void,
): SignInNotice {
  const live = accountLiveStore(bindings);
  if (!live) return silentSignInNotice;
  const sent = (bookmark: string | null) =>
    signInListCacheOn(bindings) && signInListMissReads(bindings) === "replica" ? bookmark : null;
  const scheduled = (userId: string, bookmark: string | null) =>
    Effect.sync(() => schedule(live.signInRequests(userId, sent(bookmark))));
  return {
    started: scheduled,
    changed: signInListCacheOn(bindings)
      ? (userId, bookmark) => live.signInRequests(userId, sent(bookmark))
      : scheduled,
    pending: signInListStoreOn(bindings)
      ? (userId, id, bookmark, now) => Effect.sync(() => schedule(live.signInPending(userId, id, sent(bookmark), now)))
      : silentSignInNotice.pending,
  };
}

export function accountLiveStore(bindings: AccountLiveBindings): AccountLiveStore | null {
  const namespace = accountLiveNamespace(bindings);
  if (!namespace) return null;
  return {
    changed: (changes, bookmark) =>
      Effect.forEach(
        [...mergedChanges(changes)],
        ([userId, topics]) => changedUser(namespace, userId, [...topics], bookmark),
        { concurrency: ACCOUNT_LIVE_CHANGE_CONCURRENCY },
      ).pipe(Effect.map((delivered) => new Set(delivered.filter((userId) => userId !== null)))),
    signInRequests: (userId, bookmark = null) => signInRequestsChanged(namespace, userId, bookmark),
    signInPending: (userId, id, bookmark, now) => signInPendingChecked(namespace, userId, id, bookmark, now),
  };
}

export function primaryBookmark(database: D1Database): Effect.Effect<string | null> {
  return Effect.tryPromise(async () => {
    const session = database.withSession("first-primary");
    await session.prepare("SELECT 1").first();
    return session.getBookmark();
  }).pipe(Effect.catch(() => Effect.succeed(null)));
}

type CreditBookmarkBindings = AccountLiveBindings & {
  readonly DB: D1Database;
  readonly BILLING_DB?: D1Database | undefined;
};

function creditsOnBillingD1(bindings: CreditBookmarkBindings): boolean {
  return (
    bindings.BILLING_DB !== undefined &&
    truthAddBackCuts(bindings).has("credits") &&
    settledD1SplitTruth(bindings.BILLING_DB)
  );
}

export function withAccountLiveCredits(
  analytics: AccountAnalytics,
  bindings: CreditBookmarkBindings,
  schedule: (work: Effect.Effect<void>) => void,
): AccountAnalytics {
  const live = accountLiveStore(bindings);
  if (!live) return analytics;
  return {
    track: (accountId, event) => {
      analytics.track(accountId, event);
      if (!accountId || !changesCredits(event)) return;
      const bookmark = creditsOnBillingD1(bindings) ? Effect.succeed(null) : primaryBookmark(bindings.DB);
      schedule(
        bookmark.pipe(
          Effect.flatMap((bookmark) => live.changed([{ userId: accountId, topics: ["credits"] }], bookmark)),
          Effect.asVoid,
        ),
      );
    },
  };
}
