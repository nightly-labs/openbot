import { sourceText } from "@openbot/i18n/source";
import { type Duration, Effect, Option, Schema } from "effect";
import type { AccountLive } from "./account-live-object";
import { setBillingWalletNotice } from "./billing-copy-notice";
import type { BillingCopyRead, BillingCopySnapshot, BillingWallet } from "./billing-copy-store";
import { billingD1Mode, positiveSetting } from "./billing-d1";
import { BillingError } from "./billing-errors";
import { expiringGrantsSql, welcomeGrantId, welcomeTenthsSql } from "./credit-grants";
import { availableTenthsSql } from "./credit-spending";
import { primaryD1 } from "./observed-d1";
import { locationTruthAnswerCache } from "./truth-answer-cache";
import { sendTruthCounts, TRUTH_COUNTER_SEND_MS, truthCounterSink } from "./truth-counters";
import type { WorkerBindings } from "./types";

type BillingObjectMode = "off" | "compare" | "read";

export type BillingCopyBindings = Pick<WorkerBindings, "DB"> &
  Partial<
    Pick<
      WorkerBindings,
      | "BILLING_DB"
      | "BILLING_D1_MODE"
      | "BILLING_OBJECT_MODE"
      | "BILLING_OBJECT_COMPARE_SAMPLE"
      | "ACCOUNT_LIVE"
      | "TRUTH_COUNTERS"
      | "TRUTH_COUNTER_SINK"
    >
  >;

export interface BillingWalletCopy {
  readonly read: <E>(
    userId: string,
    now: number,
    display: Effect.Effect<BillingWallet | null, E>,
  ) => Effect.Effect<BillingWallet | null, E | BillingError>;
}

type Schedule = (work: Effect.Effect<void>) => void;
type CopyFailure = "object" | "truth" | "timeout";

const BILLING_COPY_MAX_AGE_MS = 120_000;
const BILLING_COPY_ANSWER_MAX_AGE_MS = 60_000;
const DEFAULT_COMPARE_SAMPLE = 10;
const READ_CALL_LIMIT = "1 second";
const SYNC_CALL_LIMIT = "2 seconds";
const STALE_CALL_LIMIT = "1 second";
const RACE_RECHECK = "4 seconds";
const FALLBACK_WINDOW_MS = 60_000;
const FALLBACK_BUDGET = 600;
const CHANGE_MEMO_LIMIT = 10_000;
const NOTICE_CONCURRENCY = 6;
const COUNT_FLUSH_MS = 300_000;
const WALLET_FIELDS = ["balance_tenths", "welcome_tenths", "expiring_tenths", "expiring_at", "welcome_issued"] as const;

const decodeWallet = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      balance_tenths: Schema.Number,
      welcome_tenths: Schema.Number,
      expiring_tenths: Schema.Number,
      expiring_at: Schema.NullOr(Schema.Number),
      welcome_issued: Schema.Number,
    }),
  ),
);

const answers = locationTruthAnswerCache();
const changes = new Map<string, number>();
const fallbacks = { windowStart: 0, used: 0 };
const pendingCounts: { readonly counts: Map<string, number>; flushedAt: number | null } = {
  counts: new Map<string, number>(),
  flushedAt: null,
};

function billingObjectMode(
  bindings: Pick<BillingCopyBindings, "BILLING_OBJECT_MODE" | "ACCOUNT_LIVE">,
): BillingObjectMode {
  if (!bindings.ACCOUNT_LIVE) return "off";
  const mode = bindings.BILLING_OBJECT_MODE?.trim();
  return mode === "compare" || mode === "read" ? mode : "off";
}

export function personalWalletStatement(billing: D1Database, userId: string, now: number): D1PreparedStatement {
  return billing
    .prepare(
      `SELECT ${availableTenthsSql("user_id", "?1")} AS balance_tenths,
              ${welcomeTenthsSql("user_id", "?1")} AS welcome_tenths,
              ${expiringGrantsSql("user_id", "?1", "?2")},
              EXISTS (SELECT 1 FROM credit_grants WHERE grant_id = ?3) AS welcome_issued`,
    )
    .bind(userId, now, welcomeGrantId(userId));
}

function truthDatabase(bindings: BillingCopyBindings): D1Database {
  const billing = billingD1Mode(bindings) === "write" && bindings.BILLING_DB ? bindings.BILLING_DB : bindings.DB;
  return primaryD1(billing);
}

function walletOf(row: BillingWallet): BillingWallet {
  return {
    balance_tenths: row.balance_tenths,
    welcome_tenths: row.welcome_tenths,
    expiring_tenths: row.expiring_tenths,
    expiring_at: row.expiring_at,
    welcome_issued: row.welcome_issued,
  };
}

function readTruth(bindings: BillingCopyBindings, userId: string): Effect.Effect<BillingCopySnapshot, CopyFailure> {
  return Effect.suspend(() => {
    const readAt = Date.now();
    return Effect.tryPromise({
      try: () => personalWalletStatement(truthDatabase(bindings), userId, readAt).first<BillingWallet>(),
      catch: () => "truth" as const,
    }).pipe(
      Effect.flatMap((row) =>
        row ? Effect.succeed({ readAt, wallet: walletOf(row) }) : Effect.fail("truth" as const),
      ),
    );
  });
}

function copyObject(namespace: DurableObjectNamespace<AccountLive>, userId: string) {
  return namespace.get(namespace.idFromName(userId));
}

function objectCall<A>(operation: () => Promise<A>, limit: Duration.Input): Effect.Effect<A, CopyFailure> {
  return Effect.tryPromise({ try: operation, catch: () => "object" as const }).pipe(
    Effect.timeoutOrElse({ duration: limit, orElse: () => Effect.fail("timeout" as const) }),
  );
}

function countFlushMs(bindings: BillingCopyBindings) {
  return truthCounterSink(bindings) ? TRUTH_COUNTER_SEND_MS : COUNT_FLUSH_MS;
}

function countNow(bindings: BillingCopyBindings, now: number, kinds: readonly string[]): Effect.Effect<void> {
  const counts: Record<string, number> = {};
  for (const kind of kinds) counts[kind] = (counts[kind] ?? 0) + 1;
  return sendTruthCounts(bindings, bindings.DB, "session", now, counts).pipe(Effect.asVoid);
}

function countLater(bindings: BillingCopyBindings, now: number, kind: string): Effect.Effect<void> {
  pendingCounts.flushedAt ??= now;
  pendingCounts.counts.set(kind, (pendingCounts.counts.get(kind) ?? 0) + 1);
  return now - pendingCounts.flushedAt >= countFlushMs(bindings) ? flushBillingCopyCounts(bindings, now) : Effect.void;
}

export function flushBillingCopyCounts(bindings: BillingCopyBindings, now: number): Effect.Effect<void> {
  if (pendingCounts.counts.size === 0) return Effect.void;
  const counts = Object.fromEntries(pendingCounts.counts);
  pendingCounts.counts.clear();
  pendingCounts.flushedAt = now;
  return sendTruthCounts(bindings, bindings.DB, "session", now, counts).pipe(Effect.asVoid);
}

function rememberChange(userId: string, changedAt: number): void {
  changes.delete(userId);
  changes.set(userId, changedAt);
  if (changes.size <= CHANGE_MEMO_LIMIT) return;
  const oldest = changes.keys().next();
  if (!oldest.done) changes.delete(oldest.value);
}

function takeFallback(now: number): boolean {
  if (now - fallbacks.windowStart >= FALLBACK_WINDOW_MS || now < fallbacks.windowStart) {
    fallbacks.windowStart = now;
    fallbacks.used = 0;
  }
  if (fallbacks.used >= FALLBACK_BUDGET) return false;
  fallbacks.used += 1;
  return true;
}

function answerKey(userId: string): string {
  return `billing-wallet:${userId}`;
}

function differentFields(copy: BillingWallet, truth: BillingWallet): string[] {
  return WALLET_FIELDS.filter((field) => copy[field] !== truth[field]);
}

const COPY_AGE_BUCKETS = [
  [5_000, "under_5s"],
  [30_000, "under_30s"],
  [60_000, "under_60s"],
] as const;

function copyAgeBucket(ageMs: number) {
  return COPY_AGE_BUCKETS.find(([limit]) => ageMs < limit)?.[1] ?? "over_60s";
}

function truthExpiry(copy: number | null, truth: number | null) {
  if (copy === truth) return "equal";
  if (copy === null) return "appeared";
  if (truth === null) return "gone";
  return truth < copy ? "earlier" : "later";
}

function differenceShape(copy: BillingWallet, truth: BillingWallet, ageMs: number): string[] {
  const balance =
    truth.balance_tenths > copy.balance_tenths
      ? "higher"
      : truth.balance_tenths < copy.balance_tenths
        ? "lower"
        : "equal";
  return [
    `billing.diff.truth_balance.${balance}`,
    `billing.diff.truth_expiry.${truthExpiry(copy.expiring_at, truth.expiring_at)}`,
    `billing.diff.copy_age.${copyAgeBucket(ageMs)}`,
  ];
}

const LEDGER_KINDS = ["grant", "purchase", "transfer", "spend", "expiry"] as const;
const GRANT_SOURCES = ["license", "code", "welcome"] as const;

const DIFFERENCE_FACTS_SQL = `SELECT
    (SELECT kind FROM credit_ledger
      WHERE user_id = ?1 AND created_at > ?2 ORDER BY created_at DESC LIMIT 1) AS ledger_kind,
    g.source AS grant_source, g.created_at AS grant_created_at,
    EXISTS (SELECT 1 FROM credit_grants WHERE grant_id = g.source) AS grant_moved
  FROM (SELECT 1) LEFT JOIN credit_grants g
    ON g.grant_id = (SELECT grant_id FROM credit_grants
      WHERE user_id = ?1 AND status = 'active' AND scope = 'all' AND remaining_tenths > 0 AND expires_at = ?3
      ORDER BY created_at DESC LIMIT 1)`;

type DifferenceFactsRow = {
  ledger_kind: string | null;
  grant_source: string | null;
  grant_created_at: number | null;
  grant_moved: number | null;
};

function knownKind<const Kinds extends readonly string[]>(kinds: Kinds, value: string): Kinds[number] | "other" {
  return kinds.find((kind) => kind === value) ?? "other";
}

function differenceFacts(row: DifferenceFactsRow, copyReadAt: number): string[] {
  const ledger = row.ledger_kind === null ? "none" : knownKind(LEDGER_KINDS, row.ledger_kind);
  const facts = [`billing.diff.ledger_after_copy.${ledger}`];
  if (row.grant_source === null || row.grant_created_at === null) return [...facts, "billing.diff.grant.none"];
  const source = row.grant_moved === 1 ? "moved" : knownKind(GRANT_SOURCES, row.grant_source.split(":")[0] ?? "");
  const made = row.grant_created_at > copyReadAt ? "after_copy" : "before_copy";
  return [...facts, `billing.diff.grant.${source}`, `billing.diff.grant_made.${made}`];
}

function readDifferenceFacts(
  bindings: BillingCopyBindings,
  userId: string,
  copyReadAt: number,
  truth: BillingWallet,
): Effect.Effect<string[]> {
  return Effect.tryPromise(() =>
    truthDatabase(bindings)
      .prepare(DIFFERENCE_FACTS_SQL)
      .bind(userId, copyReadAt, truth.expiring_at)
      .first<DifferenceFactsRow>(),
  ).pipe(
    Effect.map((row) => (row ? differenceFacts(row, copyReadAt) : ["billing.diff.facts_failed"])),
    Effect.orElseSucceed(() => ["billing.diff.facts_failed"]),
  );
}

const syncCopy = Effect.fn("BillingCopy.sync")(function* (
  bindings: BillingCopyBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  snapshot: BillingCopySnapshot,
) {
  const result = yield* objectCall(() => copyObject(namespace, userId).billingCopySync(snapshot), SYNC_CALL_LIMIT);
  yield* countLater(bindings, Date.now(), `billing.sync.${result}`);
});

const walletChanged = Effect.fn("BillingCopy.walletChanged")(function* (
  bindings: BillingCopyBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
  changedAt: number,
) {
  const marked = yield* objectCall(
    () => copyObject(namespace, userId).billingCopyStale(changedAt),
    STALE_CALL_LIMIT,
  ).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
  if (!marked) yield* countNow(bindings, Date.now(), ["billing.stale.failed"]);
  yield* readTruth(bindings, userId).pipe(
    Effect.flatMap((snapshot) => syncCopy(bindings, namespace, userId, snapshot)),
    Effect.ignore,
  );
});

function knownBindings(getBindings: () => BillingCopyBindings): BillingCopyBindings | null {
  try {
    return getBindings();
  } catch {
    return null;
  }
}

export function installBillingCopyNotice(
  getBindings: () => BillingCopyBindings,
  defer: (work: Promise<void>) => void,
): void {
  setBillingWalletNotice((userIds, changedAt) => {
    const bindings = knownBindings(getBindings);
    if (!bindings) return;
    const namespace = bindings.ACCOUNT_LIVE;
    if (billingObjectMode(bindings) === "off" || !namespace) return;
    for (const userId of userIds) rememberChange(userId, changedAt);
    defer(
      Effect.runPromise(
        Effect.forEach(userIds, (userId) => walletChanged(bindings, namespace, userId, changedAt), {
          concurrency: NOTICE_CONCURRENCY,
          discard: true,
        }),
      ),
    );
  });
}

function laterWrite(again: BillingCopyRead, readAt: number): boolean {
  if (again.state === "stale" || again.state === "changed") return true;
  return again.state === "valid" && again.readAt !== null && again.readAt > readAt;
}

const compareCopy = Effect.fn("BillingCopy.compare")(function* (
  bindings: BillingCopyBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  userId: string,
) {
  const truth = yield* readTruth(bindings, userId).pipe(Effect.option);
  if (Option.isNone(truth)) return yield* countLater(bindings, Date.now(), "billing.compare.truth_failed");
  const now = Date.now();
  const copy = yield* objectCall(
    () =>
      copyObject(namespace, userId).billingCopyRead({
        now,
        maxAgeMs: BILLING_COPY_MAX_AGE_MS,
        changedAt: changes.get(userId) ?? null,
      }),
    READ_CALL_LIMIT,
  ).pipe(Effect.option);
  if (Option.isNone(copy)) return yield* countNow(bindings, now, ["billing.compare.object_failed"]);
  const answer: BillingCopyRead = copy.value;
  if (answer.state !== "valid" || answer.wallet === null || answer.readAt === null) {
    yield* countLater(bindings, now, `billing.compare.${answer.state}`);
    return yield* syncCopy(bindings, namespace, userId, truth.value).pipe(Effect.ignore);
  }
  if (answer.readAt > truth.value.readAt) return yield* countLater(bindings, now, "billing.compare.newer");
  const fields = differentFields(answer.wallet, truth.value.wallet);
  if (fields.length === 0) return yield* countLater(bindings, now, "billing.compare.same");
  yield* Effect.sleep(RACE_RECHECK);
  const recheckAt = Date.now();
  const again = yield* objectCall(
    () =>
      copyObject(namespace, userId).billingCopyRead({
        now: recheckAt,
        maxAgeMs: BILLING_COPY_MAX_AGE_MS,
        changedAt: changes.get(userId) ?? null,
      }),
    READ_CALL_LIMIT,
  ).pipe(Effect.option);
  if (Option.isNone(again)) {
    yield* countNow(bindings, now, ["billing.compare.unchecked"]);
    return yield* syncCopy(bindings, namespace, userId, truth.value).pipe(Effect.ignore);
  }
  if (laterWrite(again.value, answer.readAt)) {
    return yield* countLater(bindings, recheckAt, "billing.compare.different.race");
  }
  const facts = yield* readDifferenceFacts(bindings, userId, answer.readAt, truth.value.wallet);
  yield* countNow(bindings, now, [
    "billing.compare.different",
    ...fields.map((field) => `billing.diff.${field}`),
    ...differenceShape(answer.wallet, truth.value.wallet, now - answer.readAt),
    ...facts,
  ]);
  yield* syncCopy(bindings, namespace, userId, truth.value).pipe(Effect.ignore);
});

const cachedAnswer = Effect.fn("BillingCopy.cachedAnswer")(function* (
  bindings: BillingCopyBindings,
  userId: string,
  now: number,
) {
  const stored = yield* answers.get(answerKey(userId), now, BILLING_COPY_ANSWER_MAX_AGE_MS);
  const wallet = stored === null ? null : Option.getOrNull(decodeWallet(stored));
  if (wallet && (wallet.expiring_at === null || now < wallet.expiring_at)) {
    yield* countLater(bindings, now, "billing.read.cached");
    return wallet;
  }
  yield* countNow(bindings, now, ["billing.read.unavailable"]);
  return yield* Effect.fail(
    new BillingError(503, "credits_unavailable", sourceText("error.billing.creditsUnavailable")),
  );
});

const readCopy = Effect.fn("BillingCopy.read")(function* (
  bindings: BillingCopyBindings,
  namespace: DurableObjectNamespace<AccountLive>,
  schedule: Schedule,
  userId: string,
  now: number,
) {
  const answered = yield* objectCall(
    () =>
      copyObject(namespace, userId).billingCopyRead({
        now,
        maxAgeMs: BILLING_COPY_MAX_AGE_MS,
        changedAt: changes.get(userId) ?? null,
      }),
    READ_CALL_LIMIT,
  ).pipe(Effect.option);
  if (Option.isNone(answered)) {
    yield* countLater(bindings, now, "billing.read.object_failed");
    return yield* cachedAnswer(bindings, userId, now);
  }
  const answer: BillingCopyRead = answered.value;
  if (answer.state === "valid" && answer.wallet !== null) {
    yield* countLater(bindings, now, "billing.read.object");
    schedule(answers.put(answerKey(userId), JSON.stringify(answer.wallet), now));
    return answer.wallet;
  }
  yield* countLater(bindings, now, `billing.read.${answer.state}`);
  if (!takeFallback(now)) {
    yield* countLater(bindings, now, "billing.read.budget");
    return yield* cachedAnswer(bindings, userId, now);
  }
  const truth = yield* readTruth(bindings, userId).pipe(Effect.option);
  if (Option.isNone(truth)) {
    yield* countLater(bindings, now, "billing.read.truth_failed");
    return yield* cachedAnswer(bindings, userId, now);
  }
  schedule(syncCopy(bindings, namespace, userId, truth.value).pipe(Effect.ignore));
  schedule(answers.put(answerKey(userId), JSON.stringify(truth.value.wallet), truth.value.readAt));
  return truth.value.wallet;
});

export function billingWalletCopy(bindings: BillingCopyBindings, schedule: Schedule): BillingWalletCopy | null {
  const namespace = bindings.ACCOUNT_LIVE;
  const mode = billingObjectMode(bindings);
  if (mode === "off" || !namespace) return null;
  if (mode === "read") {
    return { read: (userId, now) => readCopy(bindings, namespace, schedule, userId, now) };
  }
  const sample = positiveSetting(bindings.BILLING_OBJECT_COMPARE_SAMPLE, DEFAULT_COMPARE_SAMPLE);
  return {
    read: (userId, _now, display) =>
      display.pipe(
        Effect.tap(() =>
          Effect.sync(() => {
            if (Math.floor(Math.random() * sample) === 0) schedule(compareCopy(bindings, namespace, userId));
          }),
        ),
      ),
  };
}
