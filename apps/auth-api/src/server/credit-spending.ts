import { CREDIT_MEDIA_KINDS } from "@openbot/contracts/credit-media";
import { creditsFromTenths, creditTenths } from "@openbot/contracts/credits";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Exit, Result } from "effect";
import { type AccountAnalytics, type CreditActionEvent, NO_ACCOUNT_ANALYTICS } from "./account-analytics";
import { billingWalletChanged } from "./billing-copy-notice";
import { BillingError, type BillingOperationError, billingCall } from "./billing-errors";
import { ledgerTenthsSql } from "./credit-balance-snapshots";
import { consumeGrantsSql, serverOwnerStatement, type WalletColumn, welcomeTenthsSql } from "./credit-grants";

type Failure = BillingError | BillingOperationError;

export const CREDIT_HOLD_START_GRACE_MS = 10 * 60 * 1_000;
export const CREDIT_HOLD_FIRST_CHECK_MS = 15 * 60 * 1_000;
const CREDIT_HOLD_MAX_CHECK_GAP_MS = 60 * 60 * 1_000;
export const CREDIT_HOLD_LIMIT_MS = 24 * 60 * 60 * 1_000;
const CREDIT_HOLD_SUBMIT_LEASE_MS = 3 * 60 * 1_000;
const SWEEP_BATCH = 50;

export type CreditWallet = { userId: string } | { serverId: string };
type CreditHoldStatus = "held" | "charged" | "released";
type CreditHoldFunding = "paid" | "welcome";
export type CreditHoldOutcome = "completed" | "failed" | "canceled" | "refused" | "abandoned" | "expired";
export type CreditJobRelease = { outcome: "failed" | "canceled" | "refused"; reason?: string };
export type CreditJobResult = { outcome: "completed"; charged?: number } | CreditJobRelease;
export type CreditJobCheck =
  | { status: "running" }
  | { status: "completed"; charged?: number }
  | { status: "failed" | "canceled" | "refused"; reason?: string };
export type CreditJobChecker = (
  providerJobId: string,
  jobId: string,
  upstream: string | null,
) => Effect.Effect<CreditJobCheck, Failure>;

export interface CreditHoldInput {
  jobId: string;
  wallet: CreditWallet;
  actorUserId: string | null;
  modelId: string;
  credits: number;
  welcome?: boolean;
  viaServerId?: string;
}

export interface CreditHold {
  jobId: string;
  userId: string | null;
  serverId: string | null;
  actorUserId: string | null;
  modelId: string;
  credits: number;
  status: CreditHoldStatus;
  outcome: CreditHoldOutcome | null;
  charged: number | null;
  providerJobId: string | null;
  upstream: string | null;
  funding: CreditHoldFunding;
  viaServerId: string | null;
  failureReason: string | null;
}

export interface CreditSubmitTarget {
  upstream: string;
  model: string;
  params: string;
  fields: string;
}

interface SubmitTargetRow {
  upstream: string;
  upstream_model: string;
  upstream_params: string;
  upstream_fields: string | null;
}

export interface CreditSweepResult {
  abandoned: number;
  settled: number;
  rechecked: number;
  expired: number;
}

export interface CreditSpendingOptions {
  database: D1Database;
  hosts?: D1Database;
  billing: D1Database;
  now: () => number;
  analytics?: AccountAnalytics;
}

export type CreditMediaDetails = Pick<CreditActionEvent, "resolution" | "duration" | "count" | "audio">;

interface TrackedHoldRow {
  account_id: string | null;
  wallet_user_id: string | null;
  server_id: string | null;
  model_id: string;
  kind: string | null;
  credits_tenths: number;
  charged_tenths: number | null;
  outcome: string | null;
  failure_reason: string | null;
}

const TRACKED_HOLD_SQL = `RETURNING server_id, model_id, credits_tenths, charged_tenths, outcome, failure_reason,
  COALESCE(actor_user_id, user_id) AS account_id, user_id AS wallet_user_id,
  (SELECT kind FROM credit_media_models WHERE model_id = credit_holds.model_id) AS kind`;

interface HoldRow {
  job_id: string;
  user_id: string | null;
  server_id: string | null;
  actor_user_id: string | null;
  model_id: string;
  credits_tenths: number;
  status: string;
  outcome: string | null;
  charged_tenths: number | null;
  provider_job_id: string | null;
  upstream: string | null;
  funding: string;
  via_server_id: string | null;
  failure_reason: string | null;
}

interface DueRow {
  job_id: string;
  provider_job_id: string;
  upstream: string | null;
  created_at: number;
  expires_at: number;
}

const HOLD_FUNDINGS: readonly CreditHoldFunding[] = ["paid", "welcome"];
const HOLD_STATUSES: readonly CreditHoldStatus[] = ["held", "charged", "released"];
const HOLD_OUTCOMES: readonly CreditHoldOutcome[] = [
  "completed",
  "failed",
  "canceled",
  "refused",
  "abandoned",
  "expired",
];

export function availableTenthsSql(column: WalletColumn, idParam: string): string {
  return `(${ledgerTenthsSql(column, idParam)}
    - (SELECT COALESCE(SUM(credits_tenths), 0) FROM credit_holds WHERE ${column} = ${idParam} AND status = 'held'))`;
}

export function paidTenthsSql(column: WalletColumn, idParam: string): string {
  return `(${availableTenthsSql(column, idParam)} - ${welcomeTenthsSql(column, idParam)})`;
}

export function overdueGrantTenthsSql(column: WalletColumn, idParam: string, nowParam: string): string {
  return `(SELECT COALESCE(SUM(remaining_tenths), 0) FROM credit_grants
    WHERE ${column} = ${idParam} AND status = 'active' AND expires_at <= ${nowParam})`;
}

function walletIds(wallet: CreditWallet): { userId: string | null; serverId: string | null } {
  return "userId" in wallet ? { userId: wallet.userId, serverId: null } : { userId: null, serverId: wallet.serverId };
}

export const PERSONAL_CREDIT_SERVER_SQL = `EXISTS (
    SELECT 1 FROM remote_memberships owner
     WHERE owner.host_id = h.host_id AND owner.user_id = h.owner_user_id AND owner.status = 'active' AND owner.role = 'owner'
       AND owner.created_at = h.created_at
  ) AND NOT EXISTS (
    SELECT 1 FROM remote_owner_transfers transfer
     WHERE transfer.host_id = h.host_id AND transfer.status = 'accepted'
  ) AND NOT EXISTS (
    SELECT 1 FROM remote_memberships member
     WHERE member.host_id = h.host_id AND member.status = 'active' AND member.user_id <> h.owner_user_id
  ) AND NOT EXISTS (
    SELECT 1 FROM remote_memberships other
     WHERE other.user_id = h.owner_user_id AND other.status = 'active' AND other.host_id <> h.host_id
  )`;

const USER_SPENDER_HOST_SQL = `SELECT CASE
    WHEN ?4 IS NULL THEN ?3 IS NOT NULL AND ?3 = ?1
    ELSE EXISTS (SELECT 1 FROM remote_hosts WHERE host_id = ?4 AND owner_user_id = ?1) AND (?3 IS NULL OR ?3 = ?1 OR EXISTS (
      SELECT 1 FROM remote_memberships m WHERE m.host_id = ?4 AND m.user_id = ?3 AND m.status = 'active'
    ))
  END AS allowed, CASE WHEN ?4 IS NOT NULL AND (?3 IS NULL OR ?3 = ?1) AND EXISTS (
    SELECT 1 FROM remote_hosts h WHERE h.host_id = ?4 AND h.owner_user_id = ?1 AND ${PERSONAL_CREDIT_SERVER_SQL}
  ) THEN 1 ELSE 0 END AS personal`;

const SERVER_SPENDER_HOST_SQL = `SELECT ?4 IS NULL AND EXISTS (SELECT 1 FROM remote_hosts WHERE host_id = ?2) AND (?3 IS NULL OR EXISTS (
    SELECT 1 FROM remote_memberships m WHERE m.host_id = ?2 AND m.user_id = ?3 AND m.status = 'active'
  )) AS allowed`;

const SPENDER_ACCOUNT_SQL = "SELECT EXISTS (SELECT 1 FROM users WHERE id = ?) AS allowed";

type SpendAccess = "denied" | "welcome" | "full";

function spendAccess(
  databases: { readonly database: D1Database; readonly hosts: D1Database },
  wallet: CreditWallet,
  actorUserId: string | null,
  viaServerId: string | null,
): Effect.Effect<SpendAccess, BillingError | BillingOperationError> {
  const ids = walletIds(wallet);
  const host = billingCall(() =>
    databases.hosts
      .prepare("userId" in wallet ? USER_SPENDER_HOST_SQL : SERVER_SPENDER_HOST_SQL)
      .bind(ids.userId, ids.serverId, actorUserId, viaServerId)
      .first<{ allowed: number; personal?: number }>(),
  );
  if (!("userId" in wallet)) return host.pipe(Effect.map((row) => (row?.allowed === 1 ? "full" : "denied")));
  const account = billingCall(() =>
    databases.database.prepare(SPENDER_ACCOUNT_SQL).bind(wallet.userId).first<{ allowed: number }>(),
  );
  return Effect.all([account, host], {
    concurrency: "unbounded",
  }).pipe(
    Effect.map(([known, member]) => {
      if (known?.allowed !== 1 || member?.allowed !== 1) return "denied";
      return viaServerId === null || member.personal === 1 ? "full" : "welcome";
    }),
  );
}

function toHold(row: HoldRow): CreditHold {
  return {
    jobId: row.job_id,
    userId: row.user_id,
    serverId: row.server_id,
    actorUserId: row.actor_user_id,
    modelId: row.model_id,
    credits: creditsFromTenths(row.credits_tenths),
    status: isOneOf(HOLD_STATUSES, row.status) ? row.status : "held",
    outcome: isOneOf(HOLD_OUTCOMES, row.outcome) ? row.outcome : null,
    charged: row.charged_tenths === null ? null : creditsFromTenths(row.charged_tenths),
    providerJobId: row.provider_job_id,
    upstream: row.upstream,
    funding: isOneOf(HOLD_FUNDINGS, row.funding) ? row.funding : "paid",
    viaServerId: row.via_server_id,
    failureReason: row.failure_reason,
  };
}

function sameRequest(hold: CreditHold, input: CreditHoldInput): boolean {
  const ids = walletIds(input.wallet);
  const sameWallet =
    hold.userId === ids.userId && hold.serverId === ids.serverId && hold.viaServerId === (input.viaServerId ?? null);
  const viaServer = ids.serverId !== null && hold.viaServerId === ids.serverId && hold.userId !== null;
  return (
    (sameWallet || viaServer) &&
    hold.actorUserId === input.actorUserId &&
    hold.modelId === input.modelId &&
    creditTenths(hold.credits) === creditTenths(input.credits)
  );
}

function holdEvent(row: TrackedHoldRow): CreditActionEvent {
  return {
    name: "credit_action",
    action: "media_started",
    wallet: row.server_id === null ? "personal" : "server",
    credits: creditsFromTenths(row.credits_tenths),
    modelId: row.model_id,
    kind: isOneOf(CREDIT_MEDIA_KINDS, row.kind) ? row.kind : null,
  };
}

function settledEvent(row: TrackedHoldRow): CreditActionEvent {
  const held = creditsFromTenths(row.credits_tenths);
  return {
    ...holdEvent(row),
    action: row.charged_tenths === null ? "media_released" : "media_charged",
    credits: row.charged_tenths === null ? held : creditsFromTenths(row.charged_tenths),
    creditsHeld: held,
    outcome: isOneOf(HOLD_OUTCOMES, row.outcome) ? row.outcome : null,
    ...(row.charged_tenths === null && row.failure_reason !== null ? { reason: row.failure_reason } : {}),
  };
}

function nextCheckAt(now: number, createdAt: number): number {
  return now + Math.min(CREDIT_HOLD_MAX_CHECK_GAP_MS, Math.max(CREDIT_HOLD_FIRST_CHECK_MS, now - createdAt));
}

function checkResult(check: CreditJobCheck): CreditJobResult | null {
  if (check.status === "running") return null;
  if (check.status !== "completed")
    return check.reason === undefined ? { outcome: check.status } : { outcome: check.status, reason: check.reason };
  return check.charged === undefined ? { outcome: "completed" } : { outcome: "completed", charged: check.charged };
}

export class CreditSpending {
  readonly #database: D1Database;
  readonly #hosts: D1Database;
  readonly #billing: D1Database;
  readonly #now: () => number;
  readonly #analytics: AccountAnalytics;

  constructor(options: CreditSpendingOptions) {
    this.#database = options.database;
    this.#hosts = options.hosts ?? options.database;
    this.#billing = options.billing;
    this.#now = options.now;
    this.#analytics = options.analytics ?? NO_ACCOUNT_ANALYTICS;
  }

  #withAccounts(rows: readonly TrackedHoldRow[]): Effect.Effect<readonly TrackedHoldRow[]> {
    const servers = [
      ...new Set(rows.flatMap((row) => (row.account_id === null && row.server_id !== null ? [row.server_id] : []))),
    ];
    if (servers.length === 0 || this.#analytics === NO_ACCOUNT_ANALYTICS) return Effect.succeed(rows);
    return billingCall(() =>
      this.#hosts
        .prepare("SELECT host_id, owner_user_id FROM remote_hosts WHERE host_id IN (SELECT value FROM json_each(?1))")
        .bind(JSON.stringify(servers))
        .all<{ host_id: string; owner_user_id: string }>(),
    ).pipe(
      Effect.map((owners) => {
        const ownerOf = new Map(owners.results.map((owner) => [owner.host_id, owner.owner_user_id]));
        return rows.map((row) =>
          row.account_id === null && row.server_id !== null
            ? { ...row, account_id: ownerOf.get(row.server_id) ?? null }
            : row,
        );
      }),
      Effect.orElseSucceed(() => rows),
    );
  }

  #trackSettled(rows: readonly TrackedHoldRow[]): Effect.Effect<void> {
    billingWalletChanged(...rows.map((row) => row.wallet_user_id));
    return this.#withAccounts(rows).pipe(
      Effect.flatMap((tracked) =>
        Effect.forEach(tracked, (row) => Effect.sync(() => this.#analytics.track(row.account_id, settledEvent(row))), {
          discard: true,
        }),
      ),
    );
  }

  readonly holdForServer = Effect.fn("CreditSpending.holdForServer")(function* (
    this: CreditSpending,
    serverId: string,
    request: Omit<CreditHoldInput, "wallet" | "viaServerId" | "welcome">,
    issueWelcome?: (owner: string) => Effect.Effect<void>,
  ): Effect.fn.Return<CreditHold, Failure> {
    const result = yield* Effect.result(this.hold({ ...request, wallet: { serverId } }));
    if (Result.isSuccess(result)) return result.success;
    const error = result.failure;
    if (!(error instanceof BillingError) || error.code !== "credits_spend_not_enough") return yield* error;
    const owner = yield* billingCall(() =>
      serverOwnerStatement(this.#hosts, serverId).first<{ owner_user_id: string }>(),
    );
    if (!owner) return yield* error;
    if (issueWelcome) yield* issueWelcome(owner.owner_user_id);
    return yield* this.hold({
      ...request,
      wallet: { userId: owner.owner_user_id },
      viaServerId: serverId,
      welcome: issueWelcome !== undefined,
    });
  }).bind(this);

  readonly hold = Effect.fn("CreditSpending.hold")(function* (
    this: CreditSpending,
    input: CreditHoldInput,
  ): Effect.fn.Return<CreditHold, Failure> {
    const ids = walletIds(input.wallet);
    const column: WalletColumn = ids.userId === null ? "server_id" : "user_id";
    const now = this.#now();
    const welcome = `(?11 = 1 AND ${welcomeTenthsSql(column, "?10")} >= ?6)`;
    const viaServerId = "userId" in input.wallet ? (input.viaServerId ?? null) : null;
    const access = yield* spendAccess(
      { database: this.#database, hosts: this.#hosts },
      input.wallet,
      input.actorUserId,
      viaServerId,
    );
    yield* billingCall(() =>
      this.#billing
        .prepare(
          `INSERT INTO credit_holds(
             job_id, user_id, server_id, actor_user_id, model_id, credits_tenths, created_at, check_at, expires_at,
             funding, via_server_id
           )
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CASE WHEN ${welcome} THEN 'welcome' ELSE 'paid' END, ?12
            WHERE ?13 IN ('welcome', 'full')
              AND (${welcome} OR (?13 = 'full'
                AND ${paidTenthsSql(column, "?10")} - ${overdueGrantTenthsSql(column, "?10", "?7")} >= ?6))
           ON CONFLICT(job_id) DO NOTHING`,
        )
        .bind(
          input.jobId,
          ids.userId,
          ids.serverId,
          input.actorUserId,
          input.modelId,
          creditTenths(input.credits),
          now,
          now + CREDIT_HOLD_FIRST_CHECK_MS,
          now + CREDIT_HOLD_LIMIT_MS,
          ids.userId ?? ids.serverId,
          input.welcome === true ? 1 : 0,
          viaServerId,
          access,
        )
        .run(),
    );
    const stored = yield* this.find(input.jobId);
    if (stored) {
      if (!sameRequest(stored, input))
        return yield* new BillingError(409, "credits_job_conflict", sourceText("error.billing.creditsJobConflict"));
      billingWalletChanged(stored.userId);
      return stored;
    }
    if (access === "denied")
      return yield* new BillingError(403, "credits_spend_member", sourceText("error.billing.creditsSpendMember"));
    return yield* new BillingError(409, "credits_spend_not_enough", sourceText("error.billing.creditsSpendNotEnough"));
  }).bind(this);

  readonly start = Effect.fn("CreditSpending.start")(function* (
    this: CreditSpending,
    jobId: string,
    providerJobId: string,
    details: CreditMediaDetails = {},
    upstream: string | null = null,
  ): Effect.fn.Return<CreditHold | null, Failure> {
    const started = yield* billingCall(() =>
      this.#billing
        .prepare(
          `UPDATE credit_holds SET provider_job_id = ?2, upstream = ?3, submit_lease_until = NULL
            WHERE job_id = ?1 AND provider_job_id IS NULL
           ${TRACKED_HOLD_SQL}`,
        )
        .bind(jobId, providerJobId, upstream)
        .all<TrackedHoldRow>(),
    );
    for (const row of yield* this.#withAccounts(started.results)) {
      if (row.outcome === null) this.#analytics.track(row.account_id, { ...holdEvent(row), ...details });
    }
    return yield* this.find(jobId);
  }).bind(this);

  readonly claimSubmit = Effect.fn("CreditSpending.claimSubmit")(function* (
    this: CreditSpending,
    jobId: string,
    target: CreditSubmitTarget | null,
  ): Effect.fn.Return<CreditSubmitTarget | null, Failure> {
    const now = this.#now();
    const claimed = yield* billingCall(() =>
      this.#billing
        .prepare(
          `UPDATE credit_holds
              SET submitted_at = COALESCE(submitted_at, ?2), submit_lease_until = ?3,
                  upstream = COALESCE(upstream, ?4), upstream_model = COALESCE(upstream_model, ?5),
                  upstream_params = COALESCE(upstream_params, ?6),
                  upstream_fields = CASE WHEN upstream IS NULL THEN ?7 ELSE upstream_fields END
            WHERE job_id = ?1 AND status = 'held' AND provider_job_id IS NULL
              AND (submit_lease_until IS NULL OR submit_lease_until <= ?2)
              AND (?4 IS NOT NULL OR upstream IS NOT NULL)
           RETURNING upstream, upstream_model, upstream_params, upstream_fields`,
        )
        .bind(
          jobId,
          now,
          now + CREDIT_HOLD_SUBMIT_LEASE_MS,
          target?.upstream ?? null,
          target?.model ?? null,
          target?.params ?? null,
          target?.fields ?? null,
        )
        .first<SubmitTargetRow>(),
    );
    if (!claimed) return null;
    return {
      upstream: claimed.upstream,
      model: claimed.upstream_model,
      params: claimed.upstream_params,
      fields: claimed.upstream_fields ?? "{}",
    };
  }).bind(this);

  readonly endSubmit = Effect.fn("CreditSpending.endSubmit")(function* (
    this: CreditSpending,
    jobId: string,
  ): Effect.fn.Return<void, Failure> {
    yield* billingCall(() =>
      this.#billing
        .prepare("UPDATE credit_holds SET submit_lease_until = NULL WHERE job_id = ?1 AND status = 'held'")
        .bind(jobId)
        .run(),
    );
  }).bind(this);

  readonly settle = Effect.fn("CreditSpending.settle")(function* (
    this: CreditSpending,
    jobId: string,
    result: CreditJobResult,
  ): Effect.fn.Return<CreditHold | null, Failure> {
    const completed = result.outcome === "completed";
    const charged =
      result.outcome === "completed" && result.charged !== undefined ? creditTenths(result.charged) : null;
    const now = this.#now();
    const [settled] = yield* billingCall(() =>
      this.#billing.batch<TrackedHoldRow>([
        this.#billing
          .prepare(
            `UPDATE credit_holds
                SET status = ?2, outcome = ?3,
                    charged_tenths = CASE
                      WHEN ?2 = 'charged' THEN MAX(0, MIN(COALESCE(?4, credits_tenths), credits_tenths))
                    END,
                    settled_at = ?5, failure_reason = ?6
              WHERE job_id = ?1 AND status = 'held'
             ${TRACKED_HOLD_SQL}`,
          )
          .bind(
            jobId,
            completed ? "charged" : "released",
            result.outcome,
            charged,
            now,
            result.outcome === "completed" ? null : (result.reason ?? null),
          ),
        this.#billing
          .prepare(
            consumeGrantsSql(
              `SELECT user_id, server_id, funding, charged_tenths AS tenths, created_at FROM credit_holds
                WHERE job_id = ?1 AND status = 'charged'
                  AND NOT EXISTS (SELECT 1 FROM credit_ledger WHERE entry_id = 'spend:' || ?1)`,
            ),
          )
          .bind(jobId),
        this.#billing
          .prepare(
            `INSERT INTO credit_ledger(
               entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
             )
             SELECT 'spend:' || job_id, user_id, server_id, -charged_tenths, 'spend', actor_user_id, job_id, ?2
               FROM credit_holds
              WHERE job_id = ?1 AND status = 'charged' AND charged_tenths > 0
             ON CONFLICT(entry_id) DO NOTHING`,
          )
          .bind(jobId, now),
      ]),
    );
    yield* this.#trackSettled(settled?.results ?? []);
    return yield* this.find(jobId);
  }).bind(this);

  readonly find = Effect.fn("CreditSpending.find")(function* (
    this: CreditSpending,
    jobId: string,
  ): Effect.fn.Return<CreditHold | null, Failure> {
    const row = yield* billingCall(() =>
      this.#billing
        .prepare(
          `SELECT job_id, user_id, server_id, actor_user_id, model_id, credits_tenths, status, outcome, charged_tenths,
                  provider_job_id, upstream, funding, via_server_id, failure_reason
             FROM credit_holds WHERE job_id = ?`,
        )
        .bind(jobId)
        .first<HoldRow>(),
    );
    return row ? toHold(row) : null;
  }).bind(this);

  readonly sweep = Effect.fn("CreditSpending.sweep")(function* (
    this: CreditSpending,
    checkJob: CreditJobChecker | null,
  ): Effect.fn.Return<CreditSweepResult, Failure> {
    const now = this.#now();
    const abandoned = yield* billingCall(() =>
      this.#billing
        .prepare(
          `UPDATE credit_holds SET status = 'released', outcome = 'abandoned', settled_at = ?1
            WHERE status = 'held' AND provider_job_id IS NULL AND COALESCE(submitted_at, created_at) <= ?2
              AND (submit_lease_until IS NULL OR submit_lease_until <= ?1)
           ${TRACKED_HOLD_SQL}`,
        )
        .bind(now, now - CREDIT_HOLD_START_GRACE_MS)
        .all<TrackedHoldRow>(),
    );
    yield* this.#trackSettled(abandoned.results);
    let settled = 0;
    let rechecked = 0;
    const runningPastLimit: string[] = [];
    if (checkJob) {
      const due = yield* billingCall(() =>
        this.#billing
          .prepare(
            `SELECT job_id, provider_job_id, upstream, created_at, expires_at FROM credit_holds INDEXED BY credit_holds_due
              WHERE status = 'held' AND provider_job_id IS NOT NULL AND (check_at <= ?1 OR expires_at <= ?1)
              ORDER BY MIN(check_at, expires_at) LIMIT ?2`,
          )
          .bind(now, SWEEP_BATCH)
          .all<DueRow>(),
      );
      for (const row of due.results) {
        const check = yield* Effect.exit(checkJob(row.provider_job_id, row.job_id, row.upstream));
        const result = Exit.isSuccess(check) ? checkResult(check.value) : null;
        if (result) {
          yield* this.settle(row.job_id, result);
          settled += 1;
          continue;
        }
        if (Exit.isSuccess(check) && row.expires_at <= now) {
          runningPastLimit.push(row.job_id);
          continue;
        }
        yield* billingCall(() =>
          this.#billing
            .prepare("UPDATE credit_holds SET check_at = ?2 WHERE job_id = ?1 AND status = 'held'")
            .bind(row.job_id, nextCheckAt(now, row.created_at))
            .run(),
        );
        rechecked += 1;
      }
    }
    const expired = yield* billingCall(() =>
      this.#billing
        .prepare(
          `UPDATE credit_holds SET status = 'released', outcome = 'expired', settled_at = ?1
            WHERE status = 'held' AND expires_at <= ?1
              AND (?2 = 0 OR provider_job_id IS NULL OR expires_at <= ?3
                OR job_id IN (SELECT value FROM json_each(?4)))
           ${TRACKED_HOLD_SQL}`,
        )
        .bind(now, checkJob ? 1 : 0, now - CREDIT_HOLD_LIMIT_MS, JSON.stringify(runningPastLimit))
        .all<TrackedHoldRow>(),
    );
    yield* this.#trackSettled(expired.results);
    return { abandoned: abandoned.results.length, settled, rechecked, expired: expired.results.length };
  }).bind(this);
}
