import { CREDIT_WELCOME, type CreditExpiring, creditsFromTenths, creditTenths } from "@openbot/contracts/credits";
import { LICENSE_TIERS, licenseMonthlyCredits } from "@openbot/contracts/license";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { type AccountAnalytics, NO_ACCOUNT_ANALYTICS } from "./account-analytics";
import { billingWalletChanged } from "./billing-copy-notice";
import { type BillingError, BillingOperationError, billingCall } from "./billing-errors";
import { ledgerTenthsSql } from "./credit-balance-snapshots";
import { d1Wrote } from "./observed-d1";
import { replicaFirstRow } from "./token-owner-reads";

function welcomeEmailStatement(database: D1Database, userId: string): D1PreparedStatement {
  return database.prepare("SELECT lower(email) AS email FROM users WHERE id = ?1").bind(userId);
}

export function serverOwnerStatement(database: D1Database, serverId: string): D1PreparedStatement {
  return database.prepare("SELECT owner_user_id FROM remote_hosts WHERE host_id = ?1").bind(serverId);
}

export function welcomeGrantId(userId: string): string {
  return `${WELCOME_SOURCE}:${userId}`;
}

export function welcomeTenthsSql(column: WalletColumn, idParam: string): string {
  return `MAX(0, (SELECT COALESCE(SUM(remaining_tenths), 0) FROM credit_grants
      WHERE ${column} = ${idParam} AND scope = 'welcome' AND status = 'active')
    - (SELECT COALESCE(SUM(credits_tenths), 0) FROM credit_holds
      WHERE ${column} = ${idParam} AND status = 'held' AND funding = 'welcome'))`;
}

type Failure = BillingError | BillingOperationError;
export type WalletColumn = "user_id" | "server_id";

const ISSUE_BATCH = 100;
const EXPIRE_BATCH = 50;
const WELCOME_TENTHS = creditTenths(CREDIT_WELCOME);
const WELCOME_SOURCE = "welcome";
const WELCOME_ENDS_AT = Date.UTC(9999, 11, 31);
const WELCOME_KNOWN_LIMIT = 5_000;
const welcomeGrantedUsers = new WeakMap<D1Database, Set<string>>();

function welcomeGranted(database: D1Database, userId: string): boolean {
  return welcomeGrantedUsers.get(database)?.has(userId) ?? false;
}

function rememberWelcomeGranted(database: D1Database, userId: string): void {
  let users = welcomeGrantedUsers.get(database);
  if (!users) {
    users = new Set();
    welcomeGrantedUsers.set(database, users);
  }
  if (users.size >= WELCOME_KNOWN_LIMIT) users.clear();
  users.add(userId);
}

function gmailInboxSql(email: string): string {
  const plus = `CASE WHEN instr(${email}, '+') BETWEEN 1 AND instr(${email}, '@') THEN instr(${email}, '+') ELSE instr(${email}, '@') END`;
  return `CASE WHEN substr(${email}, instr(${email}, '@') + 1) IN ('gmail.com', 'googlemail.com')
    THEN replace(substr(${email}, 1, ${plus} - 1), '.', '') || '@gmail.com' END`;
}

function welcomeInboxTakenSql(userParam: string, emailParam: string): string {
  return `EXISTS (
    SELECT 1 FROM credit_welcome_inboxes WHERE inbox = ${gmailInboxSql(emailParam)} AND user_id <> ${userParam}
  )`;
}

export interface CreditGrantsOptions {
  database: D1Database;
  hosts?: D1Database;
  billing: D1Database;
  now: () => number;
  analytics?: AccountAnalytics;
  replicaOwnerReads?: boolean;
}

interface ExpiredGrantRow {
  account_id: string | null;
  server_id: string | null;
  tenths: number;
}

export interface CreditGrantSweepResult {
  issued: number;
  expired: number;
}

export interface CreditGrantSlot {
  startsAt: number;
  expiresAt: number;
}

interface LicenseRow {
  stripe_subscription_id: string;
  user_id: string;
  users: number;
  tier: string | null;
  billing_interval: string | null;
  current_period_end: number;
}

interface DueGrantRow {
  grant_id: string;
  user_id: string | null;
}

interface WelcomeUser {
  userId: string;
  email: string;
}

function addUtcMonths(at: number, months: number): number {
  const date = new Date(at);
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(
    first.getUTCFullYear(),
    first.getUTCMonth(),
    Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  );
}

export function licenseCreditSlot(periodEnd: number, interval: string | null, now: number): CreditGrantSlot | null {
  const months = interval === "year" ? 12 : 1;
  for (let slot = 0; slot < months; slot += 1) {
    const startsAt = addUtcMonths(periodEnd, slot - months);
    const expiresAt = slot === months - 1 ? periodEnd : addUtcMonths(periodEnd, slot + 1 - months);
    if (startsAt <= now && now < expiresAt) return { startsAt, expiresAt };
  }
  return null;
}

function licenseGrantTenths(row: LicenseRow): number {
  return creditTenths(
    licenseMonthlyCredits(isOneOf(LICENSE_TIERS, row.tier) ? row.tier : "team", Math.max(1, row.users)),
  );
}

export const LICENSE_GRANT_PREFIX = "license:";

function licenseSource(subscriptionId: string): string {
  return `${LICENSE_GRANT_PREFIX}${subscriptionId}`;
}

function orderedGrantsSql(spent: string): string {
  return `WITH spent AS (${spent}),
  ordered AS (
    SELECT g.grant_id, g.remaining_tenths AS remaining, g.starts_at, g.expires_at, spent.tenths AS amount,
           COALESCE(SUM(g.remaining_tenths) OVER (
             ORDER BY g.expires_at, g.grant_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
           ), 0) AS before
      FROM credit_grants g, spent
     WHERE g.status = 'active' AND g.remaining_tenths > 0 AND spent.tenths > 0
       AND g.expires_at > spent.created_at
       AND g.scope = CASE WHEN spent.funding = 'welcome' THEN 'welcome' ELSE 'all' END
       AND g.grant_id IN (
         SELECT grant_id FROM credit_grants WHERE status = 'active' AND user_id = spent.user_id
         UNION ALL
         SELECT grant_id FROM credit_grants WHERE status = 'active' AND server_id = spent.server_id
       )
  )`;
}

export function consumeGrantsSql(spent: string): string {
  return `${orderedGrantsSql(spent)}
  UPDATE credit_grants
     SET remaining_tenths = credit_grants.remaining_tenths - MIN(ordered.remaining, ordered.amount - ordered.before)
    FROM ordered
   WHERE credit_grants.grant_id = ordered.grant_id AND ordered.before < ordered.amount`;
}

export function moveGrantsSql(
  spent: string,
  target: { user: string; server: string; transfer: string; now: string },
): string {
  return `${orderedGrantsSql(spent)}
  INSERT INTO credit_grants(
    grant_id, user_id, server_id, credits_tenths, remaining_tenths, source, starts_at, expires_at, created_at
  )
  SELECT grant_id || ':' || ${target.transfer}, ${target.user}, ${target.server},
         MIN(remaining, amount - before), MIN(remaining, amount - before), grant_id, starts_at, expires_at, ${target.now}
    FROM ordered
   WHERE before < amount
  ON CONFLICT(grant_id) DO NOTHING`;
}

export function expiringGrantsSql(column: WalletColumn, idParam: string, nowParam: string): string {
  const live = `${column} = ${idParam} AND status = 'active' AND scope = 'all' AND remaining_tenths > 0`;
  const firstExpiry = `(SELECT MIN(expires_at) FROM credit_grants WHERE ${live} AND expires_at > ${nowParam})`;
  return `(SELECT COALESCE(SUM(remaining_tenths), 0) FROM credit_grants WHERE ${live} AND expires_at = ${firstExpiry}) AS expiring_tenths,
    ${firstExpiry} AS expiring_at`;
}

export function creditExpiring(
  row: { expiring_tenths: number; expiring_at: number | null },
  balanceTenths: number,
): CreditExpiring | null {
  const tenths = Math.min(row.expiring_tenths, balanceTenths);
  return row.expiring_at === null || tenths <= 0
    ? null
    : { credits: creditsFromTenths(tenths), expiresAt: row.expiring_at };
}

export class CreditGrants {
  readonly #database: D1Database;
  readonly #hosts: D1Database;
  readonly #billing: D1Database;
  readonly #now: () => number;
  readonly #analytics: AccountAnalytics;
  readonly #replicaOwnerReads: boolean;

  constructor(options: CreditGrantsOptions) {
    this.#database = options.database;
    this.#hosts = options.hosts ?? options.database;
    this.#billing = options.billing;
    this.#now = options.now;
    this.#analytics = options.analytics ?? NO_ACCOUNT_ANALYTICS;
    this.#replicaOwnerReads = options.replicaOwnerReads === true;
  }

  readonly issue = Effect.fn("CreditGrants.issue")(function* (
    this: CreditGrants,
    subscriptionId: string | null,
  ): Effect.fn.Return<number, Failure> {
    const now = this.#now();
    const licenses = yield* billingCall(() =>
      this.#database
        .prepare(
          `SELECT l.stripe_subscription_id, l.user_id, l.users, l.tier, l.billing_interval, l.current_period_end
             FROM licenses l
            WHERE l.status = 'active' AND l.current_period_end > ?1
              AND (?2 IS NULL OR l.stripe_subscription_id = ?2)
              AND EXISTS (SELECT 1 FROM users WHERE id = l.user_id)
            ORDER BY l.current_period_end`,
        )
        .bind(now, subscriptionId)
        .all<LicenseRow>(),
    );
    if (licenses.results.length === 0) return 0;
    const granted = yield* billingCall(() =>
      this.#billing
        .prepare(
          `SELECT DISTINCT source FROM credit_grants
            WHERE source IN (SELECT 'license:' || value FROM json_each(?1)) AND expires_at > ?2`,
        )
        .bind(JSON.stringify(licenses.results.map((license) => license.stripe_subscription_id)), now)
        .all<{ source: string }>(),
    );
    const grantedSources = new Set(granted.results.map((row) => row.source));
    const due = licenses.results
      .filter((license) => !grantedSources.has(licenseSource(license.stripe_subscription_id)))
      .slice(0, ISSUE_BATCH);
    let issued = 0;
    for (const license of due) {
      const slot = licenseCreditSlot(license.current_period_end, license.billing_interval, now);
      if (!slot) continue;
      const source = licenseSource(license.stripe_subscription_id);
      const grantId = `${source}:${slot.startsAt}`;
      const [inserted] = yield* billingCall(() =>
        this.#billing.batch([
          this.#billing
            .prepare(
              `INSERT INTO credit_grants(
                 grant_id, user_id, server_id, credits_tenths, remaining_tenths, source, starts_at, expires_at,
                 created_at
               )
               SELECT ?1, ?2, NULL, ?3, ?3, ?4, ?5, ?6, ?7
                WHERE NOT EXISTS (SELECT 1 FROM credit_grants WHERE source = ?4 AND expires_at > ?7)
               ON CONFLICT(grant_id) DO NOTHING`,
            )
            .bind(grantId, license.user_id, licenseGrantTenths(license), source, slot.startsAt, slot.expiresAt, now),
          this.#billing
            .prepare(
              `INSERT INTO credit_ledger(
                 entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
               )
               SELECT 'grant:' || grant_id, user_id, NULL, credits_tenths, 'grant', NULL, grant_id, created_at
                 FROM credit_grants WHERE grant_id = ?1
               ON CONFLICT(entry_id) DO NOTHING`,
            )
            .bind(grantId),
        ]),
      );
      if (!d1Wrote(inserted)) continue;
      issued += 1;
      billingWalletChanged(license.user_id);
      this.#analytics.track(license.user_id, {
        name: "credit_action",
        action: "granted",
        wallet: "personal",
        credits: creditsFromTenths(licenseGrantTenths(license)),
      });
    }
    return issued;
  }).bind(this);

  readonly welcome = Effect.fn("CreditGrants.welcome")(function* (
    this: CreditGrants,
    userId: string,
  ): Effect.fn.Return<boolean, Failure> {
    if (welcomeGranted(this.#database, userId)) return false;
    const user = this.#replicaOwnerReads ? yield* this.#replicaWelcomeUser(userId) : yield* this.#welcomeUser(userId);
    if (!user) return false;
    const known = yield* billingCall(() =>
      this.#billing
        .prepare(
          `SELECT CASE WHEN EXISTS (SELECT 1 FROM credit_grants WHERE grant_id = ?1) THEN 2
                       WHEN ${welcomeInboxTakenSql("?2", "?3")} THEN 1
                       ELSE 0 END AS closed`,
        )
        .bind(welcomeGrantId(userId), userId, user.email)
        .first<{ closed: number }>(),
    );
    if (known?.closed === 2) rememberWelcomeGranted(this.#database, userId);
    if (known?.closed) return false;
    return this.#replicaOwnerReads ? yield* this.issueWelcome(userId) : yield* this.#issueWelcome(user);
  }).bind(this);

  #welcomeUser(userId: string): Effect.Effect<WelcomeUser | null, Failure> {
    return billingCall(() => welcomeEmailStatement(this.#database, userId).first<{ email: string }>()).pipe(
      Effect.map((row) => (row ? { userId, email: row.email } : null)),
    );
  }

  #replicaWelcomeUser(userId: string): Effect.Effect<WelcomeUser | null, Failure> {
    return replicaFirstRow<{ email: string }>(this.#database, (database) =>
      welcomeEmailStatement(database, userId),
    ).pipe(
      Effect.mapError(() => new BillingOperationError({})),
      Effect.map((row) => (row ? { userId, email: row.email } : null)),
    );
  }

  readonly issueWelcome = Effect.fn("CreditGrants.issueWelcome")(function* (
    this: CreditGrants,
    userId: string,
  ): Effect.fn.Return<boolean, Failure> {
    const user = yield* this.#welcomeUser(userId);
    return user ? yield* this.#issueWelcome(user) : false;
  }).bind(this);

  readonly #issueWelcome = Effect.fn("CreditGrants.issueWelcomeTo")(function* (
    this: CreditGrants,
    { userId, email }: WelcomeUser,
  ): Effect.fn.Return<boolean, Failure> {
    const grantId = welcomeGrantId(userId);
    const now = this.#now();
    const [inserted] = yield* billingCall(() =>
      this.#billing.batch([
        this.#billing
          .prepare(
            `INSERT INTO credit_grants(
               grant_id, user_id, server_id, credits_tenths, remaining_tenths, source, scope, starts_at, expires_at,
               created_at
             )
             SELECT ?1, ?2, NULL, ?3, ?3, ?4, 'welcome', ?5, ?6, ?5
              WHERE NOT ${welcomeInboxTakenSql("?2", "?7")}
             ON CONFLICT(grant_id) DO NOTHING
             RETURNING grant_id`,
          )
          .bind(grantId, userId, WELCOME_TENTHS, WELCOME_SOURCE, now, WELCOME_ENDS_AT, email),
        this.#billing
          .prepare(
            `INSERT OR IGNORE INTO credit_welcome_inboxes(inbox, user_id, created_at)
             SELECT inbox, ?2, ?3 FROM (SELECT ${gmailInboxSql("?4")} AS inbox)
              WHERE inbox IS NOT NULL
                AND EXISTS (SELECT 1 FROM credit_grants WHERE grant_id = ?1 AND source = 'welcome' AND created_at = ?3)`,
          )
          .bind(grantId, userId, now, email),
        this.#billing
          .prepare(
            `INSERT INTO credit_ledger(
               entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
             )
             SELECT 'grant:' || grant_id, user_id, NULL, credits_tenths, 'grant', NULL, grant_id, created_at
               FROM credit_grants WHERE grant_id = ?1
             ON CONFLICT(entry_id) DO NOTHING`,
          )
          .bind(grantId),
      ]),
    );
    if (!inserted?.results.length) return false;
    rememberWelcomeGranted(this.#database, userId);
    billingWalletChanged(userId);
    this.#analytics.track(userId, {
      name: "credit_action",
      action: "granted",
      wallet: "personal",
      credits: creditsFromTenths(WELCOME_TENTHS),
    });
    return true;
  }).bind(this);

  readonly expire = Effect.fn("CreditGrants.expire")(function* (this: CreditGrants): Effect.fn.Return<number, Failure> {
    const now = this.#now();
    const due = yield* billingCall(() =>
      this.#billing
        .prepare(
          `SELECT g.grant_id, g.user_id FROM credit_grants g
            WHERE g.status = 'active' AND g.expires_at <= ?1
              AND NOT EXISTS (
                SELECT 1 FROM credit_holds h
                 WHERE h.status = 'held' AND h.user_id = g.user_id AND h.created_at < g.expires_at
              )
              AND NOT EXISTS (
                SELECT 1 FROM credit_holds h
                 WHERE h.status = 'held' AND h.server_id = g.server_id AND h.created_at < g.expires_at
              )
            ORDER BY g.expires_at LIMIT ?2`,
        )
        .bind(now, EXPIRE_BATCH)
        .all<DueGrantRow>(),
    );
    let expired = 0;
    const changed: string[] = [];
    for (const row of due.results) {
      const [lost, closed] = yield* billingCall(() =>
        this.#billing.batch<ExpiredGrantRow>([
          this.#billing
            .prepare(
              `WITH wallet AS (
                 SELECT g.grant_id, g.user_id, g.server_id, g.remaining_tenths AS remaining,
                        ${ledgerTenthsSql("user_id", "g.user_id")} + ${ledgerTenthsSql("server_id", "g.server_id")}
                          AS ledger,
                        COALESCE((
                          SELECT SUM(credits_tenths) FROM credit_holds WHERE status = 'held' AND user_id = g.user_id
                        ), 0)
                          + COALESCE((
                            SELECT SUM(credits_tenths) FROM credit_holds WHERE status = 'held' AND server_id = g.server_id
                          ), 0)
                          AS held,
                        ${welcomeTenthsSql("user_id", "g.user_id")} AS welcome
                   FROM credit_grants g
                  WHERE g.grant_id = ?1 AND g.status = 'active'
               ),
               lost AS (
                 SELECT grant_id, user_id, server_id,
                        MIN(remaining, MAX(0, ledger - held - welcome)) AS tenths
                   FROM wallet
               )
               INSERT INTO credit_ledger(
                 entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
               )
               SELECT 'expiry:' || grant_id, user_id, server_id, -tenths, 'expiry', NULL, grant_id, ?2
                 FROM lost WHERE tenths > 0
               ON CONFLICT(entry_id) DO NOTHING
               RETURNING server_id, -amount_tenths AS tenths, user_id AS account_id`,
            )
            .bind(row.grant_id, now),
          this.#billing
            .prepare("UPDATE credit_grants SET status = 'expired' WHERE grant_id = ?1 AND status = 'active'")
            .bind(row.grant_id),
        ]),
      );
      if (!d1Wrote(closed)) continue;
      expired += 1;
      if (row.user_id !== null) changed.push(row.user_id);
      for (const entry of lost?.results ?? []) this.#trackExpired(yield* this.#withAccount(entry));
    }
    billingWalletChanged(...changed);
    return expired;
  }).bind(this);

  #withAccount(entry: ExpiredGrantRow): Effect.Effect<ExpiredGrantRow> {
    const serverId = entry.server_id;
    if (entry.account_id !== null || serverId === null || this.#analytics === NO_ACCOUNT_ANALYTICS)
      return Effect.succeed(entry);
    const owner = this.#replicaOwnerReads
      ? replicaFirstRow<{ owner_user_id: string }>(this.#hosts, (database) =>
          serverOwnerStatement(database, serverId),
        ).pipe(Effect.mapError(() => new BillingOperationError({})))
      : billingCall(() => serverOwnerStatement(this.#hosts, serverId).first<{ owner_user_id: string }>());
    return owner.pipe(
      Effect.map((row) => ({ ...entry, account_id: row?.owner_user_id ?? null })),
      Effect.orElseSucceed(() => entry),
    );
  }

  #trackExpired(entry: ExpiredGrantRow): void {
    this.#analytics.track(entry.account_id, {
      name: "credit_action",
      action: "grant_expired",
      wallet: entry.server_id === null ? "personal" : "server",
      credits: creditsFromTenths(entry.tenths),
    });
  }

  readonly sweep = Effect.fn("CreditGrants.sweep")(function* (
    this: CreditGrants,
  ): Effect.fn.Return<CreditGrantSweepResult, Failure> {
    const expired = yield* this.expire();
    const issued = yield* this.issue(null);
    return { issued, expired };
  }).bind(this);
}
