import {
  CREDIT_ACTIVITY_LIMIT,
  type CreditActivity,
  type CreditActivityEntry,
  type CreditActivityKind,
  type CreditActivityStatus,
  creditsFromTenths,
} from "@openbot/contracts/credits";
import { GOOGLE_APPS_MODEL_ID, googleAppsMonth, googleAppsMonthStart } from "@openbot/contracts/google-apps-usage";
import { Effect } from "effect";
import { type BillingError, type BillingOperationError, billingCall } from "./billing-errors";
import { LICENSE_GRANT_PREFIX } from "./credit-grants";
import { type CreditHosts, creditHosts } from "./credit-hosts";

interface ActivityRow {
  id: string;
  kind: string;
  at: number;
  tenths: number;
  actor_id: string | null;
  actor_name: string | null;
  server_id: string | null;
  other_server_id: string | null;
  model_name: string | null;
  maker: string | null;
  status: string | null;
  outcome: string | null;
  reference: string | null;
}

const LEDGER_KINDS: Readonly<Record<string, CreditActivityKind>> = {
  purchase: "purchase",
  transfer: "move",
  reversal: "refund",
  grant: "free",
  expiry: "expired",
};

interface WalletRow {
  id: string;
  sees_all: number;
}

interface ActorRow {
  id: string;
  name: string | null;
}

const SERVER_WALLETS_SQL = `
  SELECT h.host_id AS id,
         CASE WHEN h.owner_user_id = ?1 OR m.role = 'admin' THEN 1 ELSE 0 END AS sees_all
    FROM remote_hosts h
    JOIN remote_memberships m ON m.host_id = h.host_id AND m.user_id = ?1 AND m.status = 'active'`;

const ACTOR_NAMES_SQL = "SELECT id, name FROM users WHERE id IN (SELECT value FROM json_each(?1))";

const COUNTERPART_SQL = `CASE
  WHEN l.kind <> 'transfer' THEN NULL
  WHEN l.entry_id LIKE '%:out' THEN substr(l.entry_id, 1, length(l.entry_id) - 4) || ':in'
  WHEN l.entry_id LIKE '%:in' THEN substr(l.entry_id, 1, length(l.entry_id) - 3) || ':out'
END`;

function ledgerSql(walletFilter: string): string {
  return `SELECT l.entry_id AS id, l.kind AS kind, l.created_at AS at, l.amount_tenths AS tenths,
                 l.actor_user_id AS actor_id, l.server_id AS server_id,
                 (SELECT o.server_id FROM credit_ledger o WHERE o.entry_id = ${COUNTERPART_SQL}) AS other_server_id,
                 NULL AS model_id, NULL AS status, NULL AS outcome, l.reference AS reference
            FROM credit_ledger l
           WHERE l.kind <> 'spend' AND ${walletFilter}
           ORDER BY l.created_at DESC
           LIMIT ?2`;
}

function holdsSql(walletFilter: string): string {
  return `SELECT 'hold:' || h.job_id AS id, 'generation' AS kind, h.created_at AS at,
                 CASE h.status WHEN 'held' THEN -h.credits_tenths WHEN 'charged' THEN -h.charged_tenths ELSE 0 END AS tenths,
                 CASE WHEN h.via_server_id IS NOT NULL AND h.funding = 'paid' THEN h.user_id ELSE h.actor_user_id END AS actor_id,
                 h.server_id AS server_id, NULL AS other_server_id,
                 h.model_id AS model_id, h.status AS status, h.outcome AS outcome, NULL AS reference
            FROM credit_holds h
           WHERE ${walletFilter} AND h.model_id <> ?5
           ORDER BY h.created_at DESC
           LIMIT ?2`;
}

const GOOGLE_APPS_REQUEST_ID_LENGTH = 36;
const GOOGLE_APPS_ACTIVITY_MONTHS = 12;

function googleAppsActivityStart(now: Date): string {
  return googleAppsMonth(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (GOOGLE_APPS_ACTIVITY_MONTHS - 1), 1)),
  );
}
const GOOGLE_APPS_MONTH_KEY = `substr(h.job_id, 1, length(h.job_id) - ${GOOGLE_APPS_REQUEST_ID_LENGTH + 1})`;

const GOOGLE_APPS_SQL = `SELECT 'hold:' || ${GOOGLE_APPS_MONTH_KEY} AS id,
                 'generation' AS kind, MAX(h.created_at) AS at, -SUM(h.charged_tenths) AS tenths,
                 NULL AS actor_id, h.server_id AS server_id, NULL AS other_server_id,
                 h.model_id AS model_id, 'charged' AS status, 'completed' AS outcome, NULL AS reference
            FROM json_each(?4) s
            JOIN credit_holds h ON h.job_id >= ?5 || ':' || s.value || ':' || ?8 AND h.job_id < ?5 || ':' || s.value || ';'
           WHERE +h.server_id = s.value AND h.model_id = ?5 AND h.status = 'charged'
           GROUP BY ${GOOGLE_APPS_MONTH_KEY}, h.server_id
           ORDER BY at DESC
           LIMIT ?2`;

const PERSONAL_GOOGLE_APPS_SQL = `SELECT 'hold:personal:' || ${GOOGLE_APPS_MONTH_KEY} AS id,
                 'generation' AS kind, MAX(h.created_at) AS at, -SUM(h.charged_tenths) AS tenths,
                 h.user_id AS actor_id, NULL AS server_id, NULL AS other_server_id,
                 h.model_id AS model_id, 'charged' AS status, 'completed' AS outcome, NULL AS reference
            FROM credit_holds h
           WHERE h.user_id = ?1 AND h.created_at >= ?9 AND h.model_id = ?5 AND h.status = 'charged'
             AND substr(${GOOGLE_APPS_MONTH_KEY}, -7) >= ?8
           GROUP BY ${GOOGLE_APPS_MONTH_KEY}
           ORDER BY at DESC
           LIMIT ?2`;

function serverFilter(alias: string): string {
  return `${alias}.server_id IN (SELECT value FROM json_each(?3))
      AND (${alias}.actor_user_id = ?1 OR ${alias}.server_id IN (SELECT value FROM json_each(?4)))`;
}

const ACTIVITY_SQL = `
  WITH google_apps AS (
    SELECT * FROM (${GOOGLE_APPS_SQL})
    UNION ALL SELECT * FROM (${PERSONAL_GOOGLE_APPS_SQL})
  ), entries AS (
    SELECT * FROM (${ledgerSql("l.user_id = ?1")})
    UNION ALL SELECT * FROM (${ledgerSql(serverFilter("l"))})
    UNION ALL SELECT * FROM (${holdsSql("h.user_id = ?1")})
    UNION ALL SELECT * FROM (${holdsSql(serverFilter("h"))})
    UNION ALL SELECT * FROM google_apps
  )
  SELECT e.id, e.kind, e.at, e.tenths, e.actor_id, e.server_id, e.other_server_id, e.status, e.outcome,
         e.reference, NULL AS actor_name,
         CASE WHEN e.model_id = ?5 THEN ?6 ELSE COALESCE(mm.name, e.model_id) END AS model_name,
         CASE WHEN e.model_id = ?5 THEN ?7 ELSE mm.maker END AS maker
    FROM entries e
    LEFT JOIN credit_media_models mm ON mm.model_id = e.model_id
   ORDER BY e.at DESC, e.id DESC
   LIMIT ?2`;

const GOOGLE_APPS_ACTIVITY_NAME = "Google apps";
const GOOGLE_APPS_ACTIVITY_MAKER = "Google";

const OPENBOT_KINDS: readonly CreditActivityKind[] = ["free", "expired", "refund"];

function activityActor(row: ActivityRow, kind: CreditActivityKind, userId: string): CreditActivityEntry["actor"] {
  if (row.actor_id === userId) return "you";
  if (row.actor_id === null && OPENBOT_KINDS.includes(kind)) return "openbot";
  return "member";
}

function activityStatus(row: ActivityRow): CreditActivityStatus | undefined {
  if (row.status === "held") return "running";
  if (row.status !== "released") return undefined;
  return row.outcome === "canceled" ? "canceled" : "failed";
}

const GRANT_KINDS: readonly CreditActivityKind[] = ["free", "expired"];

function isLicenseGrant(row: ActivityRow, kind: CreditActivityKind): boolean {
  return GRANT_KINDS.includes(kind) && row.reference?.startsWith(LICENSE_GRANT_PREFIX) === true;
}

function activityEntry(row: ActivityRow, userId: string): CreditActivityEntry | null {
  const kind = row.kind === "generation" ? "generation" : LEDGER_KINDS[row.kind];
  if (!kind) return null;
  const entry: CreditActivityEntry = {
    id: row.id,
    kind,
    at: row.at,
    credits: creditsFromTenths(row.tenths),
    actor: activityActor(row, kind, userId),
  };
  if (row.actor_name) entry.actorName = row.actor_name;
  if (row.server_id) entry.serverId = row.server_id;
  if (row.other_server_id) entry.otherServerId = row.other_server_id;
  if (row.model_name) entry.modelName = row.model_name;
  if (row.maker) entry.maker = row.maker;
  const status = activityStatus(row);
  if (status) entry.status = status;
  if (isLicenseGrant(row, kind)) entry.source = "license";
  return entry;
}

const actorNames = Effect.fn("CreditActivity.actorNames")(function* (
  database: D1Database,
  rows: readonly ActivityRow[],
  userId: string,
): Effect.fn.Return<ReadonlyMap<string, string>, BillingError | BillingOperationError> {
  const ids = [...new Set(rows.flatMap((row) => (row.actor_id && row.actor_id !== userId ? [row.actor_id] : [])))];
  if (ids.length === 0) return new Map();
  const actors = yield* billingCall(() => database.prepare(ACTOR_NAMES_SQL).bind(JSON.stringify(ids)).all<ActorRow>());
  return new Map(actors.results.flatMap((actor) => (actor.name ? [[actor.id, actor.name] as const] : [])));
});

export const creditActivity = Effect.fn("CreditActivity.read")(function* (
  database: D1Database,
  billing: D1Database,
  userId: string,
  hosts: CreditHosts = creditHosts(database),
): Effect.fn.Return<CreditActivity, BillingError | BillingOperationError> {
  const wallets = yield* billingCall(() =>
    hosts.primary
      .prepare(SERVER_WALLETS_SQL + hosts.fence)
      .bind(userId)
      .all<WalletRow>(),
  );
  const serverIds = wallets.results.map((wallet) => wallet.id);
  const allServerIds = wallets.results.flatMap((wallet) => (wallet.sees_all === 1 ? [wallet.id] : []));
  const firstMonth = googleAppsActivityStart(new Date());
  const rows = yield* billingCall(() =>
    billing
      .prepare(ACTIVITY_SQL)
      .bind(
        userId,
        CREDIT_ACTIVITY_LIMIT,
        JSON.stringify(serverIds),
        JSON.stringify(allServerIds),
        GOOGLE_APPS_MODEL_ID,
        GOOGLE_APPS_ACTIVITY_NAME,
        GOOGLE_APPS_ACTIVITY_MAKER,
        firstMonth,
        googleAppsMonthStart(firstMonth),
      )
      .all<ActivityRow>(),
  );
  const names = yield* actorNames(database, rows.results, userId);
  return {
    entries: rows.results.flatMap(
      (row) =>
        activityEntry({ ...row, actor_name: row.actor_id ? (names.get(row.actor_id) ?? null) : null }, userId) ?? [],
    ),
  };
});
