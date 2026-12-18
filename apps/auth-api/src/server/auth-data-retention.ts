import { Context, Effect, Layer, Schema } from "effect";
import { HOST_D1_TABLES } from "./host-d1-tables";
import { mailBounceSuppressionCutoff, mailRecipientDayCutoff } from "./mail-guard";
import { REMOTE_AUTH_EVENT_DELIVERED, REMOTE_AUTH_EVENT_RETENTION_MS } from "./remote-control-plane";
import { SESSION_CHANGES_RETENTION_MS } from "./session-cache";

const RATE_LIMIT_WINDOW_MS = 15 * 60_000;
const CREDIT_CODE_LIMIT_WINDOW_MS = 60 * 60_000;
const RATE_LIMIT_PRUNE_CHUNK = 1_000;
const RATE_LIMIT_PRUNE_CHUNKS_PER_RUN = 10;
const AUTH_RETENTION_CHUNK = 500;
const AUTH_RETENTION_CHUNKS_PER_OPERATION = 20;
const MAIL_DELIVERY_EVENT_RETENTION_MS = 8 * 24 * 60 * 60_000;

export interface AuthRetentionResult {
  challenges: number;
  sessions: number;
  creditCodeLimits: number;
  teamTickets: number;
  remoteSessions: number;
  watchSessions: number;
  remoteInvites: number;
  mobileConnectLinks: number;
  serverClaims: number;
  companySignIn: number;
  extensionSignIn: number;
  sessionChanges: number;
  remoteAuthEvents: number;
  mailGuard: number;
}

interface AuthRetentionOperation {
  name: keyof AuthRetentionResult;
  table: string;
  where: string;
  parameters: number[];
  billing?: true;
}

function expiredBefore(name: keyof AuthRetentionResult, table: string, column: string, cutoff: number) {
  return { name, table, where: `${column} <= ?`, parameters: [cutoff] };
}

function markedBefore(name: keyof AuthRetentionResult, table: string, column: string, cutoff: number) {
  return { name, table, where: `${column} IS NOT NULL AND ${column} <= ?`, parameters: [cutoff] };
}

function marked(name: keyof AuthRetentionResult, table: string, column: string) {
  return { name, table, where: `${column} IS NOT NULL`, parameters: [] };
}

function remoteSessionRetentionOperations(now: number): AuthRetentionOperation[] {
  const remoteCutoff = now - 10 * 60_000;
  return [
    expiredBefore("remoteSessions", "remote_sessions", "expires_at", remoteCutoff),
    markedBefore("remoteSessions", "remote_sessions", "ended_at", remoteCutoff),
  ];
}

export function authRetentionOperations(now: number): AuthRetentionOperation[] {
  const linkCutoff = now - 24 * 60 * 60_000;
  return [
    expiredBefore("challenges", "email_login_challenges", "expires_at", now),
    expiredBefore("sessions", "auth_sessions", "expires_at", now),
    marked("sessions", "auth_sessions", "revoked_at"),
    {
      ...expiredBefore("creditCodeLimits", "credit_code_limits", "window_start", now - CREDIT_CODE_LIMIT_WINDOW_MS),
      billing: true,
    },
    expiredBefore("teamTickets", "team_auth_tickets", "expires_at", now),
    marked("teamTickets", "team_auth_tickets", "consumed_at"),
    ...remoteSessionRetentionOperations(now),
    expiredBefore("watchSessions", "watch_sessions", "expires_at", now),
    marked("watchSessions", "watch_sessions", "revoked_at"),
    expiredBefore("remoteInvites", "remote_invites", "expires_at", linkCutoff),
    markedBefore("remoteInvites", "remote_invites", "used_at", linkCutoff),
    markedBefore("remoteInvites", "remote_invites", "revoked_at", linkCutoff),
    markedBefore("mobileConnectLinks", "mobile_connect_links", "revoked_at", now),
    expiredBefore("serverClaims", "server_claims", "expires_at", now),
    marked("serverClaims", "server_claims", "redeemed_at"),
    expiredBefore("companySignIn", "company_sign_in_flows", "expires_at", now),
    expiredBefore("companySignIn", "company_sign_in_codes", "expires_at", now),
    marked("companySignIn", "company_sign_in_codes", "redeemed_at"),
    expiredBefore("extensionSignIn", "extension_sign_in_requests", "expires_at", linkCutoff),
    expiredBefore("extensionSignIn", "extension_sign_in_snoozes", "snoozed_until", now),
    expiredBefore("sessionChanges", "auth_session_changes", "changed_at", now - SESSION_CHANGES_RETENTION_MS),
    {
      name: "remoteAuthEvents",
      table: "remote_auth_events",
      where: `next_attempt_at = ${REMOTE_AUTH_EVENT_DELIVERED} AND created_at <= ?`,
      parameters: [now - REMOTE_AUTH_EVENT_RETENTION_MS],
    },
    expiredBefore("mailGuard", "mail_recipient_days", "day", mailRecipientDayCutoff(now)),
    expiredBefore("mailGuard", "mail_delivery_events", "occurred_at", now - MAIL_DELIVERY_EVENT_RETENTION_MS),
    {
      name: "mailGuard",
      table: "mail_suppressions",
      where: "reason = 'bounce' AND updated_at <= ?",
      parameters: [mailBounceSuppressionCutoff(now)],
    },
  ];
}

export function authRetentionSelect(operation: AuthRetentionOperation): string {
  return `SELECT rowid FROM ${operation.table} WHERE ${operation.where} LIMIT ?`;
}

function authRetentionDelete(operation: AuthRetentionOperation): string {
  return `DELETE FROM ${operation.table} WHERE rowid IN (${authRetentionSelect(operation)})`;
}

const SESSION_USER_TABLES: ReadonlySet<string> = new Set(["auth_sessions", "watch_sessions"]);

const HOST_TABLES: ReadonlySet<string> = new Set(HOST_D1_TABLES.map((table) => table.name));

export type SessionUsersPruned = (userIds: readonly string[]) => Effect.Effect<void>;

class AuthRetentionDatabase extends Context.Service<AuthRetentionDatabase, D1Database>()(
  "@openbot/auth-api/AuthRetentionDatabase",
) {}

class AuthRetentionBillingDatabase extends Context.Service<AuthRetentionBillingDatabase, D1Database>()(
  "@openbot/auth-api/AuthRetentionBillingDatabase",
) {}

class AuthRetentionHostDatabase extends Context.Service<AuthRetentionHostDatabase, D1Database>()(
  "@openbot/auth-api/AuthRetentionHostDatabase",
) {}

class AuthRetentionError extends Schema.TaggedError<AuthRetentionError>()("AuthRetentionError", {
  message: Schema.String,
}) {}

function directoryDeletes(database: D1Database, operation: AuthRetentionOperation): D1PreparedStatement[] {
  const deleted = `SELECT token_hash FROM ${operation.table} WHERE rowid IN (${authRetentionSelect(operation)})`;
  const statements = [
    database
      .prepare(`DELETE FROM session_token_directory WHERE token_hash IN (${deleted})`)
      .bind(...operation.parameters, AUTH_RETENTION_CHUNK),
  ];
  if (operation.table === "auth_sessions") {
    statements.push(
      database
        .prepare(
          `DELETE FROM session_token_directory WHERE token_hash IN (
             SELECT token_hash FROM watch_sessions WHERE auth_session_hash IN (${deleted})
           )`,
        )
        .bind(...operation.parameters, AUTH_RETENTION_CHUNK),
    );
  }
  return statements;
}

const pruneSessionChunk = Effect.fn("AuthRetention.pruneSessionChunk")(function* (
  database: D1Database,
  hosts: D1Database,
  operation: AuthRetentionOperation,
  sessionUsers: Set<string> | null,
) {
  if (operation.table === "auth_sessions" && hosts !== database) {
    const chunk = yield* Effect.tryPromise({
      try: () =>
        database
          .prepare(`SELECT rowid, id FROM auth_sessions WHERE ${operation.where} LIMIT ?`)
          .bind(...operation.parameters, AUTH_RETENTION_CHUNK)
          .all<{ rowid: number; id: string }>(),
      catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
    });
    if (chunk.results.length === 0) return 0;
    const rowids = JSON.stringify(chunk.results.map((row) => row.rowid));
    const ids = JSON.stringify(chunk.results.map((row) => row.id));
    yield* Effect.tryPromise({
      try: () =>
        hosts
          .prepare("DELETE FROM mobile_connect_links WHERE desktop_session_id IN (SELECT value FROM json_each(?))")
          .bind(ids)
          .run(),
      catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
    });
    const matching = `rowid IN (SELECT value FROM json_each(?)) AND (${operation.where})`;
    const params = [rowids, ...operation.parameters];
    const deleted = `SELECT token_hash FROM auth_sessions WHERE ${matching}`;
    const results = yield* Effect.tryPromise({
      try: () =>
        database.batch<{ user_id: string }>([
          database.prepare(`DELETE FROM session_token_directory WHERE token_hash IN (${deleted})`).bind(...params),
          database
            .prepare(
              `DELETE FROM session_token_directory WHERE token_hash IN (
                 SELECT token_hash FROM watch_sessions WHERE auth_session_hash IN (${deleted})
               )`,
            )
            .bind(...params),
          database.prepare(`DELETE FROM auth_sessions WHERE ${matching} RETURNING user_id`).bind(...params),
        ]),
      catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
    });
    const removed = results[2];
    if (sessionUsers && removed) for (const row of removed.results) sessionUsers.add(row.user_id);
    return removed?.results.length ?? 0;
  }
  const statements = directoryDeletes(database, operation);
  const results = yield* Effect.tryPromise({
    try: () =>
      database.batch<{ user_id: string }>([
        ...statements,
        database
          .prepare(`${authRetentionDelete(operation)} RETURNING user_id`)
          .bind(...operation.parameters, AUTH_RETENTION_CHUNK),
      ]),
    catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
  });
  const removed = results[statements.length];
  if (sessionUsers && removed) for (const row of removed.results) sessionUsers.add(row.user_id);
  return removed?.results.length ?? 0;
});

const pruneChunk = Effect.fn("AuthRetention.pruneChunk")(function* (statement: D1PreparedStatement, hostRows: boolean) {
  const result = yield* Effect.tryPromise({
    try: () => (hostRows ? statement.all() : statement.run()),
    catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
  });
  return hostRows ? result.results.length : (result.meta.changes ?? 0);
});

const pruneOperation = Effect.fn("AuthRetention.pruneOperation")(function* (
  operation: AuthRetentionOperation,
  sessionUsers: Set<string> | null,
) {
  const sessionRows = SESSION_USER_TABLES.has(operation.table);
  const hostRows = HOST_TABLES.has(operation.table);
  const hosts = yield* AuthRetentionHostDatabase;
  const database = operation.billing
    ? yield* AuthRetentionBillingDatabase
    : hostRows
      ? hosts
      : yield* AuthRetentionDatabase;
  const statement = database.prepare(
    hostRows ? `${authRetentionDelete(operation)} RETURNING 1` : authRetentionDelete(operation),
  );
  let deleted = 0;
  for (let chunk = 0; chunk < AUTH_RETENTION_CHUNKS_PER_OPERATION; chunk += 1) {
    const changes = sessionRows
      ? yield* pruneSessionChunk(database, hosts, operation, sessionUsers)
      : yield* pruneChunk(statement.bind(...operation.parameters, AUTH_RETENTION_CHUNK), hostRows);
    deleted += changes;
    if (changes < AUTH_RETENTION_CHUNK) break;
  }
  return deleted;
});

const prune = Effect.fn("AuthRetention.prune")(function* (now: number, sessionUsersPruned: SessionUsersPruned | null) {
  const deleted: AuthRetentionResult = {
    challenges: 0,
    sessions: 0,
    creditCodeLimits: 0,
    teamTickets: 0,
    remoteSessions: 0,
    watchSessions: 0,
    remoteInvites: 0,
    mobileConnectLinks: 0,
    serverClaims: 0,
    companySignIn: 0,
    extensionSignIn: 0,
    sessionChanges: 0,
    remoteAuthEvents: 0,
    mailGuard: 0,
  };
  const sessionUsers = sessionUsersPruned ? new Set<string>() : null;
  return yield* Effect.gen(function* () {
    for (const operation of authRetentionOperations(now)) {
      deleted[operation.name] += yield* pruneOperation(operation, sessionUsers);
    }
    return deleted;
  }).pipe(
    Effect.ensuring(
      Effect.suspend(() =>
        sessionUsersPruned && sessionUsers && sessionUsers.size > 0
          ? sessionUsersPruned([...sessionUsers])
          : Effect.void,
      ),
    ),
  );
});

export function pruneExpiredAuthData(
  database: D1Database,
  now: number,
  sessionUsersPruned: SessionUsersPruned | null = null,
  billing: D1Database = database,
  hosts: D1Database = database,
) {
  return prune(now, sessionUsersPruned).pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.succeed(AuthRetentionDatabase)(database),
        Layer.succeed(AuthRetentionBillingDatabase)(billing),
        Layer.succeed(AuthRetentionHostDatabase)(hosts),
      ),
    ),
  );
}

const pruneRateLimits = Effect.fn("AuthRetention.pruneRateLimits")(function* (now: number) {
  const database = yield* AuthRetentionDatabase;
  let deleted = 0;
  for (let chunk = 0; chunk < RATE_LIMIT_PRUNE_CHUNKS_PER_RUN; chunk += 1) {
    const result = yield* Effect.tryPromise({
      try: () =>
        database
          .prepare(
            `DELETE FROM auth_rate_limits WHERE rowid IN (
               SELECT rowid FROM auth_rate_limits WHERE window_start <= ? LIMIT ?
             )`,
          )
          .bind(now - RATE_LIMIT_WINDOW_MS, RATE_LIMIT_PRUNE_CHUNK)
          .run(),
      catch: () => new AuthRetentionError({ message: "Rate limit retention failed." }),
    });
    const changes = result.meta.changes ?? 0;
    deleted += changes;
    if (changes < RATE_LIMIT_PRUNE_CHUNK) break;
  }
  return deleted;
});

const pruneRemoteSessions = Effect.fn("AuthRetention.pruneRemoteSessions")(function* (now: number) {
  let deleted = 0;
  for (const operation of remoteSessionRetentionOperations(now)) deleted += yield* pruneOperation(operation, null);
  return deleted;
});

export function pruneExpiredRemoteSessions(database: D1Database, now: number) {
  return pruneRemoteSessions(now).pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.succeed(AuthRetentionDatabase)(database),
        Layer.succeed(AuthRetentionBillingDatabase)(database),
        Layer.succeed(AuthRetentionHostDatabase)(database),
      ),
    ),
  );
}

function deliveredHostAuthEvents(now: number): AuthRetentionOperation {
  return {
    name: "remoteAuthEvents",
    table: "host_auth_events",
    where: `next_attempt_at = ${REMOTE_AUTH_EVENT_DELIVERED} AND created_at <= ?`,
    parameters: [now - REMOTE_AUTH_EVENT_RETENTION_MS],
  };
}

export function pruneDeliveredHostAuthEvents(hostDatabase: D1Database, now: number) {
  return pruneOperation(deliveredHostAuthEvents(now), null).pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.succeed(AuthRetentionDatabase)(hostDatabase),
        Layer.succeed(AuthRetentionBillingDatabase)(hostDatabase),
        Layer.succeed(AuthRetentionHostDatabase)(hostDatabase),
      ),
    ),
  );
}

export function pruneExpiredRateLimits(database: D1Database, now: number) {
  return pruneRateLimits(now).pipe(Effect.provide(Layer.succeed(AuthRetentionDatabase)(database)));
}
