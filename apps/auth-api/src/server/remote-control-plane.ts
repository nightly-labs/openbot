import { AsyncLocalStorage } from "node:async_hooks";
import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import type { AccountLiveTopic } from "@openbot/contracts/account-live";
import {
  BILLING_PLAN_IDS,
  GOOGLE_MCP_PLANS_RAISE_LIMIT,
  googleMcpDailyUnits,
  storageTierGb,
  storageTierOf,
} from "@openbot/contracts/billing";
import { CUSTOM_SERVER_PAID_STATUSES } from "@openbot/contracts/custom-server-plans";
import {
  HOST_KEY_HANDOVER_LIMIT,
  type HostKeyHandover,
  hostKeyHandoverStatement,
} from "@openbot/contracts/host-key-handover";
import { DEFAULT_TEAM_MEMBER_LIMIT } from "@openbot/contracts/input-limits";
import { isAvatarColor } from "@openbot/contracts/ipc";
import { isSignalHomeId } from "@openbot/contracts/ipc-host-signal-home";
import type { MobileConnectHostBinding } from "@openbot/contracts/mobile-connect";
import {
  INGRESS_TICKET_ROUTES,
  type IngressHomeRequest,
  type IngressTicketRoute,
} from "@openbot/contracts/remote-control-plane";
import { type DynamicRecord, isDynamicRecord, isOneOf, isString } from "@openbot/contracts/runtime-values";
import type { RemoteAuthEvent } from "@openbot/contracts/signal-protocol/auth-events";
import {
  DISCORD_ROUTE_AUDIENCE,
  DISCORD_ROUTE_GUILDS_LIMIT,
  DISCORD_ROUTE_TTL_SECONDS,
  type DiscordRouteGuild,
} from "@openbot/contracts/signal-protocol/discord-route";
import {
  GITHUB_ROUTE_AUDIENCE,
  GITHUB_ROUTE_TTL_SECONDS,
  type GitHubRouteRepository,
} from "@openbot/contracts/signal-protocol/github-route";
import {
  GOOGLE_APPS_RECEIPT_AUDIENCE,
  GOOGLE_APPS_RECEIPT_TTL_SECONDS,
  GOOGLE_MCP_FREE_DAILY_UNITS,
  type GoogleAppsReceiptClaims,
} from "@openbot/contracts/signal-protocol/google-oauth";
import type { IngressRoute } from "@openbot/contracts/signal-protocol/ingress-queue";
import {
  SLACK_ROUTE_AUDIENCE,
  SLACK_ROUTE_TEAMS_LIMIT,
  SLACK_ROUTE_TTL_SECONDS,
  type SlackRouteClaims,
  type SlackRouteTeam,
} from "@openbot/contracts/signal-protocol/slack-route";
import {
  TELEGRAM_BOT_ID_PATTERN,
  TELEGRAM_CHAT_ID_PATTERN,
  TELEGRAM_LINK_CODE_PATTERN,
  TELEGRAM_LINK_CODE_TTL_SECONDS,
  TELEGRAM_ROUTE_AUDIENCE,
  TELEGRAM_ROUTE_CHATS_LIMIT,
  TELEGRAM_ROUTE_TTL_SECONDS,
  type TelegramRouteChat,
  type TelegramRouteClaims,
} from "@openbot/contracts/signal-protocol/telegram-route";
import {
  REMOTE_TICKET_AUDIENCE,
  REMOTE_TICKET_PROTOCOL_VERSION,
  type RemoteMemberRole,
  type RemoteTicketClaims,
} from "@openbot/contracts/signal-protocol/ticket";
import {
  WATCH_TICKET_AUDIENCE,
  WATCH_TICKET_TTL_SECONDS,
  type WatchTicketClaims,
} from "@openbot/contracts/signal-protocol/watch-relay";
import {
  WEBHOOK_ROUTE_AUDIENCE,
  WEBHOOK_ROUTE_ID_PATTERN,
  WEBHOOK_ROUTE_TTL_SECONDS,
  WEBHOOK_ROUTES_LIMIT,
  type WebhookRoute,
} from "@openbot/contracts/signal-protocol/webhook-route";
import {
  isServerAppearanceColor,
  isServerAppearanceShape,
  type ServerAppearance,
  serverAppearanceOrNull,
} from "@openbot/contracts/team-protocol/host-appearance-v1";
import { sourceText } from "@openbot/i18n/source-english";
import { Context, Deferred, Effect, Fiber, Layer, Option, Result, Schema } from "effect";
import { importJWK, type JWK, type JWTPayload, SignJWT } from "jose";
import {
  type AccountLiveStore,
  accountLiveNamespace,
  accountLiveStore,
  hostListCopyOn,
  primaryBookmark,
} from "./account-live";
import { appsD1Mode } from "./apps-d1";
import {
  AUTH_EVENT_RETRY_MS,
  AUTH_EVENT_SEND_CONCURRENCY,
  type AuthEventOutbox,
  authEventPushMode,
  boundRemoteSessions,
  type EndedRemoteSession,
  endRemoteSessionsStatement,
  listedRemoteSessions,
  missedRemoteSessionEndsStatement,
  openRemoteSessionsStatement,
  outboxSql,
  type PushedAuthEvents,
  pushAuthEventPayloads,
  REMOTE_AUTH_EVENT_DELIVERED,
  type RemoteSessionEndPush,
  type RemoteSessionScope,
  remoteAuthWebhookSecret,
  remoteAuthWebhookUrls,
  revokedAccountRemoteSessions,
  sendAuthEvent,
  userRemoteSessions,
} from "./auth-event-push";
import { billingWalletChanged } from "./billing-copy-notice";
import { billingD1 } from "./billing-d1";
import {
  type BillingEntitlement,
  type EntitlementDatabases,
  getServerEntitlement,
  type OwnerLicense,
  type OwnerLicenseJsonRow,
  ownerLicenseForHost,
  ownerLicenseFromRows,
  ownerLicenseRows,
  SERVER_MEMBER_LIMIT_SQL,
  SERVER_PAYMENTS_SQL,
  type ServerEntitlementJsonRow,
  type ServerPayersColumns,
  type ServerPaymentRow,
  serverEntitlementFromRows,
  serverEntitlementRows,
  serverMemberLimitValueSql,
  serverPayersColumnsSql,
  serverPaymentsBinds,
} from "./billing-entitlement";
import { ledgerTenthsSql } from "./credit-balance-snapshots";
import { decodeBase64Url, randomToken, sha256, sharedHmacSha256Key } from "./crypto";
import { CUSTOM_SERVER_OFFER_COLUMNS, type CustomServerOfferRow, customServerPayment } from "./custom-server-offers";
import { updateSessionActivity } from "./d1-auth-repository";
import type { GitHubInstallationTokensError, GitHubRepositoryRoute } from "./github-installation-tokens";
import { type HostCredentialCache, isolateHostCredentials, sameHash } from "./host-credential-cache";
import { hostD1, hostD1WriteTruth } from "./host-d1";
import { type HostLiveCloser, hostLiveCloser } from "./host-live";
import {
  HOST_STATE_RECHECK_MS,
  HOST_STATE_SIGN_IN_RECHECK_MS,
  type HostStateStore,
  hostCopyFresh,
  hostStateStore,
} from "./host-state";
import type {
  HostStateCopy,
  HostStateCredential,
  HostStateFill,
  HostStateInvalidation,
  HostStateListing,
  HostStateSession,
  HostStateSnapshot,
} from "./host-state-object";
import {
  HOST_TRUTH_RETRY_TARGETS,
  type HostTruthPlace,
  type HostTruthStore,
  hostTruthSessionEndedHosts,
  hostTruthStore,
} from "./host-truth";
import type { HostTruthExpected, HostTruthHost } from "./host-truth-object";
import {
  HOST_TRUTH_UNAVAILABLE_RETRY_S,
  type HostTruthSourceStore,
  hostTruthSourceStore,
  type SourceHost,
  type SourceSession,
} from "./host-truth-source";
import {
  type HostedAbsenceCache,
  hostedAbsenceCache,
  knownReservationFree,
  rememberReservationFree,
} from "./hosted-absence-cache";
import { type MembershipTruth, membershipTruth } from "./membership-truth";
import {
  clientReplicaD1,
  d1Wrote,
  observedD1Session,
  primaryD1,
  replicaD1,
  replicaShowsClientWrites,
} from "./observed-d1";
import { purgeServerWallets, type ServerWalletCache, serverWalletCache } from "./server-wallet-cache";
import { sessionDirectoryEntry } from "./session-directory";
import { laterUtcDay, PERSISTENT_SESSION_EXPIRES_AT } from "./session-policy";
import { type SessionTruth, sessionTruth } from "./session-truth";
import {
  type CachedRouteHost,
  type CachedSignalHome,
  hostCacheKeys,
  ingressHomeKey,
  purgeSignalRoutes,
  routeCacheKey,
  routeHostPurgedBy,
  type SignalRouteCache,
  type SignalRouteCacheKey,
  signalHomeKey,
  signalRouteCache,
} from "./signal-route-cache";
import { CHECKOUT_LIFETIME_SECONDS } from "./stripe-client";
import {
  type LocalTicketAccount,
  pickTruth,
  readSessionDirectory,
  startDifferences,
  type TicketTruth,
  type TicketTruthSession,
  type TicketTruthStart,
  ticketDifferences,
  ticketTruth,
} from "./ticket-truth";
import { liveTokenOwners, tokenOwnerReadsOn } from "./token-owner-reads";
import { type TruthAddBackCut, truthAddBackCuts } from "./truth-add-back-cuts";
import type { AuthUser, WorkerBindings } from "./types";

const TICKET_TTL_SECONDS = 180;
const PEER_SESSION_TTL_MS = 10 * 60_000;
const MEMBERSHIP_REVOKE_SKEW_SECONDS = 10;
const LEGACY_SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/u;
const truthCopiedHosts = new WeakSet<RemoteHostRow>();
const AUTH_EVENT_CLAIM_MS = 2 * 60_000;
const HOST_STATE_RETRY_TARGETS = JSON.stringify(["host-state:"]);
const ACCOUNT_LIVE_TARGET = "account-live:";
const HOST_STATE_RETRY_MS = 10_000;
const HOST_STATE_RETRY_DELAY = "1 second";
const HOST_TRUTH_READ_CONCURRENCY = 6;

const SESSION_HOST_CANDIDATES_SQL = `SELECT host_id, 1 AS copied FROM remote_sessions WHERE session_id = ?1
UNION ALL SELECT host_id, 0 AS copied FROM remote_memberships WHERE user_id = ?2 AND status = 'active'`;

interface SessionHostCandidate {
  readonly host_id: string;
  readonly copied: number;
}

export { REMOTE_AUTH_EVENT_DELIVERED };
export const REMOTE_AUTH_EVENT_RETENTION_MS = 24 * 60 * 60_000;
export const REMOTE_AUTH_EVENT_PAGE_LIMIT = 500;
const AUTH_EVENT_CLAIM_LIMIT = 50;
const AUTH_EVENT_RETRY_HINTS_KEPT = 64;
const HOST_APPS_CHANGES_PER_MOVE = 50;
const ACCOUNT_REVOKE_SWEEP_LIMIT = 50;
const END_ACCOUNT_SESSION_SQL =
  "UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL RETURNING token_hash";
const MAX_OUTSTANDING_INVITES_PER_HOST = 50;
const MAX_PERMANENT_INVITES_PER_HOST = 5;
const MAX_TELEGRAM_LINK_CODES_PER_HOST = 10;
const OWNER_TRANSFER_TTL_MS = 7 * 24 * 60 * 60 * 1_000;
const OWNER_TRANSFER_COLUMNS = `t.transfer_id, t.host_id, h.name AS host_name, t.from_user_id, t.to_email,
  t.created_at, t.expires_at`;
const CUSTOM_SERVER_PAID_SQL = CUSTOM_SERVER_PAID_STATUSES.map((status) => `'${status}'`).join(", ");
const BILLED_SERVER_SQL = `(EXISTS(SELECT 1 FROM hosted_servers WHERE server_id = ?)
  OR EXISTS(SELECT 1 FROM custom_server_offers WHERE host_id = ?
    AND (subscription_status IN (${CUSTOM_SERVER_PAID_SQL}) OR (checkout_session_id IS NOT NULL AND updated_at > ?))))`;
const OWNER_TRANSFER_FROM = `FROM remote_owner_transfers t
  JOIN remote_hosts h ON h.host_id = t.host_id`;

const OWNER_TRANSFER_SENDERS_SQL = "SELECT id, email, name FROM users WHERE id IN (SELECT value FROM json_each(?))";

const INCOMING_OWNER_TRANSFERS_SQL = `SELECT ${OWNER_TRANSFER_COLUMNS} ${OWNER_TRANSFER_FROM}
  WHERE t.to_email = ? AND t.status = 'pending' AND t.expires_at > ? AND h.owner_user_id = t.from_user_id
  ORDER BY t.created_at DESC LIMIT 20`;

interface OwnerTransferRow {
  transfer_id: string;
  host_id: string;
  host_name: string;
  from_user_id: string;
  from_email: string;
  from_name: string | null;
  to_email: string;
  created_at: number;
  expires_at: number;
}

export interface OwnerTransferRecord {
  transferId: string;
  hostId: string;
  hostName: string;
  fromEmail: string;
  fromName: string | null;
  toEmail: string;
  createdAt: number;
  expiresAt: number;
}

function ownerTransferRecipientEventsStatement(
  database: D1Database,
  hostId: string,
  now: number,
  keptEmail: string | null = null,
): D1PreparedStatement {
  return database
    .prepare(
      `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
       SELECT lower(hex(randomblob(16))), json_object('type', 'account-servers-changed', 'userId', u.id), ?, 0, ?
         FROM remote_owner_transfers t JOIN users u ON u.email = t.to_email
        WHERE t.host_id = ? AND t.status = 'pending' AND (? IS NULL OR t.to_email <> ?)`,
    )
    .bind(now, now, hostId, keptEmail, keptEmail);
}

function ownerTransferRecipientUsers(
  writes: AuthEventWrites,
  main: D1Database,
  hostId: string,
  addedEmail: string | null,
): Effect.Effect<Map<string, string>, RemoteFailure> {
  return Effect.gen(function* () {
    const pending = yield* remoteCall(() =>
      writes.database
        .prepare("SELECT DISTINCT to_email FROM remote_owner_transfers WHERE host_id = ? AND status = 'pending'")
        .bind(hostId)
        .all<{ to_email: string }>(),
    );
    const emails = [
      ...new Set([...(pending.results ?? []).map((row) => row.to_email), ...(addedEmail ? [addedEmail] : [])]),
    ];
    if (emails.length === 0) return new Map();
    const users = yield* remoteCall(() =>
      main
        .prepare("SELECT id, email FROM users WHERE email IN (SELECT value FROM json_each(?))")
        .bind(JSON.stringify(emails))
        .all<{ id: string; email: string }>(),
    );
    return new Map((users.results ?? []).map((row) => [row.email, row.id]));
  });
}

function hostOwnerTransferRecipientEventsStatement(
  writes: AuthEventWrites,
  users: ReadonlyMap<string, string>,
  hostId: string,
  now: number,
  keptEmail: string | null = null,
): D1PreparedStatement {
  return writes.database
    .prepare(
      `INSERT INTO host_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
       SELECT lower(hex(randomblob(16))), json_object('type', 'account-servers-changed', 'userId', u.id), ?, 0, ?
         FROM remote_owner_transfers t
         JOIN (SELECT json_extract(value, '$[0]') AS email, json_extract(value, '$[1]') AS id FROM json_each(?)) u
           ON u.email = t.to_email
        WHERE t.host_id = ? AND t.status = 'pending' AND (? IS NULL OR t.to_email <> ?)`,
    )
    .bind(now, now, JSON.stringify([...users]), hostId, keptEmail, keptEmail);
}

function hostAppsChangeStatement(
  writes: AuthEventWrites,
  change: { kind: "transfer" | "remove"; hostId: string; fromUserId: string; toUserId: string | null; now: number },
  condition: SqlCondition,
): D1PreparedStatement {
  return writes.database
    .prepare(
      `INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
       SELECT ?, ?, ?, ?, ?, ? WHERE ${condition.sql}`,
    )
    .bind(
      crypto.randomUUID(),
      change.kind,
      change.hostId,
      change.fromUserId,
      change.toUserId,
      change.now,
      ...condition.binds,
    );
}

type OwnerTransferHostRow = Omit<OwnerTransferRow, "from_email" | "from_name">;

function ownerTransferRows(
  database: D1Database,
  rows: readonly OwnerTransferHostRow[],
): Effect.Effect<OwnerTransferRow[], RemoteFailure> {
  if (rows.length === 0) return Effect.succeed([]);
  return remoteCall(() =>
    database
      .prepare(OWNER_TRANSFER_SENDERS_SQL)
      .bind(JSON.stringify([...new Set(rows.map((row) => row.from_user_id))]))
      .all<{ id: string; email: string; name: string | null }>(),
  ).pipe(
    Effect.map((result) => {
      const senders = new Map((result.results ?? []).map((sender) => [sender.id, sender]));
      return rows.flatMap((row) => {
        const sender = senders.get(row.from_user_id);
        return sender ? [{ ...row, from_email: sender.email, from_name: sender.name }] : [];
      });
    }),
  );
}

function ownerTransferRecord(row: OwnerTransferRow): OwnerTransferRecord {
  return {
    transferId: row.transfer_id,
    hostId: row.host_id,
    hostName: row.host_name,
    fromEmail: row.from_email,
    fromName: row.from_name,
    toEmail: row.to_email,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function billedServerBinds(hostId: string, now: number): [string, string, number] {
  return [hostId, hostId, now - CHECKOUT_LIFETIME_SECONDS * 1_000];
}

function ownerTransferHosted(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(409, "owner_transfer_hosted", sourceText("error.remote.ownerTransferHosted"));
}

function ownerTransferInvalid(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(404, "owner_transfer_invalid", sourceText("error.remote.ownerTransferInvalid"));
}
const MEMBER_SEAT_AVAILABLE_SQL = `(
  EXISTS(SELECT 1 FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active')
  OR (SELECT COUNT(*) FROM remote_memberships WHERE host_id = ? AND status = 'active') < ?
)`;
const LICENSE_SEAT_AVAILABLE_SQL = `(
  EXISTS(SELECT 1 FROM remote_memberships m JOIN remote_hosts h ON h.host_id = m.host_id
          WHERE h.owner_user_id = ? AND m.user_id = ? AND m.status = 'active')
  OR (SELECT COUNT(DISTINCT m.user_id) FROM remote_memberships m JOIN remote_hosts h ON h.host_id = m.host_id
       WHERE h.owner_user_id = ? AND m.user_id <> ? AND m.status = 'active') + 1 < ?
)`;

interface MemberSeat {
  readonly sql: string;
  readonly binds: readonly (string | number)[];
  readonly limit: number;
  readonly memberBinds: readonly (string | number)[] | null;
  readonly licenseBinds: readonly (string | number)[] | null;
}

interface ServerMemberLimitRow {
  member_limit: number;
}

interface MemberLimit {
  readonly limit: number;
  readonly fromLicense: boolean;
  readonly licenseRaises: boolean;
}

const JOINED_NOW_SQL = `EXISTS(
  SELECT 1 FROM remote_memberships
   WHERE host_id = ? AND user_id = ? AND status = 'active' AND membership_id = ? AND updated_at = ?
)`;

const INVITE_STILL_GRANTED_SQL = `(
  EXISTS(
    SELECT 1 FROM remote_memberships
     WHERE host_id = remote_invites.host_id AND user_id = remote_invites.created_by_user_id
       AND status = 'active' AND role IN ('owner', 'admin')
  )
  AND NOT EXISTS(
    SELECT 1 FROM remote_memberships
     WHERE host_id = remote_invites.host_id AND user_id = ? AND status = 'revoked'
       AND COALESCE(removed_at, updated_at) >= remote_invites.created_at
  )
)`;

function removedAtAfterChange(change: { revoke: boolean; leave: boolean; activating: boolean }) {
  if (!change.revoke) return change.activating ? "NULL" : "removed_at";
  if (change.leave) return "CASE WHEN status = 'active' THEN 0 ELSE removed_at END";
  return "CASE WHEN status = 'revoked' AND removed_at > 0 THEN removed_at ELSE ? END";
}

export type { RemoteMemberRole };

function hostedStorage(plan: string | null, storageTier: number | null): { storageGb: number } | Record<string, never> {
  return isOneOf(BILLING_PLAN_IDS, plan) ? { storageGb: storageTierGb(plan, storageTierOf(storageTier)) } : {};
}

interface IncomingOwnerTransfersColumn {
  incoming_owner_transfers: string;
}

function withIncomingOwnerTransfers(hostsSql: string): string {
  return `SELECT incoming.transfers AS incoming_owner_transfers, listed.*
    FROM (SELECT json_group_array(json_object('transfer_id', transfer_id, 'host_id', host_id, 'host_name', host_name,
            'from_user_id', from_user_id, 'to_email', to_email,
            'created_at', created_at, 'expires_at', expires_at)) AS transfers
          FROM (${INCOMING_OWNER_TRANSFERS_SQL})) incoming
    LEFT JOIN (${hostsSql}) listed ON 1
    ORDER BY listed.name, listed.host_id`;
}

function hostsWithIncomingTransfers<Row extends { host_id: string }>(
  databases: EntitlementDatabases,
  hostsSql: string,
  user: AuthUser,
  now: number,
) {
  return remoteCall(() =>
    databases.hosts
      .prepare(withIncomingOwnerTransfers(hostsSql))
      .bind(user.email.trim().toLowerCase(), now, user.id)
      .all<(Row | { host_id: null }) & IncomingOwnerTransfersColumn>(),
  ).pipe(
    Effect.flatMap((result) => {
      const rows = result.results ?? [];
      const transfers = jsonRows<OwnerTransferHostRow>(rows[0]?.incoming_owner_transfers ?? "[]").sort(
        (left, right) => right.created_at - left.created_at,
      );
      return ownerTransferRows(databases.database, transfers).pipe(
        Effect.map((senders) => ({
          hosts: rows.filter((row): row is Row & IncomingOwnerTransfersColumn => row.host_id !== null),
          transfers: senders.map(ownerTransferRecord),
        })),
      );
    }),
  );
}

export class RemoteControlPlaneError extends Schema.TaggedError<RemoteControlPlaneError>()("RemoteControlPlaneError", {
  status: Schema.Number,
  code: Schema.String,
  message: Schema.String,
}) {
  constructor(status: number, code: string, message: string) {
    super({ status, code, message });
  }
}
class RemoteOperationError extends Schema.TaggedError<RemoteOperationError>()("RemoteOperationError", {}) {}
export const HOST_TRUTH_UNAVAILABLE = "host_truth_unavailable";
export const HOST_TRUTH_UNAVAILABLE_RETRY_AFTER_S = HOST_TRUTH_UNAVAILABLE_RETRY_S;
function remotePermissionDenied(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(
    403,
    "remote_permission_denied",
    "The account cannot perform this remote operation.",
  );
}
function hostTruthUnavailable(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(503, HOST_TRUTH_UNAVAILABLE, "The server data is not available now. Try again.");
}
export type RemoteFailure = RemoteControlPlaneError | RemoteOperationError;
function remoteValidate<A>(operation: () => A): Effect.Effect<A, RemoteFailure> {
  return Effect.try({
    try: operation,
    catch: (error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({})),
  });
}
function remoteCall<A>(operation: () => Promise<A>): Effect.Effect<A, RemoteFailure> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({})),
  });
}
const OWNER_MEMBERSHIP_CONFLICT = "owner_membership_conflict";
function ownerMembershipWrite<A>(operation: () => Promise<A>): Effect.Effect<A, RemoteFailure> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => {
      if (error instanceof RemoteControlPlaneError) return error;
      if (String(error).includes("UNIQUE constraint failed: remote_memberships.membership_id"))
        return new RemoteControlPlaneError(
          409,
          OWNER_MEMBERSHIP_CONFLICT,
          "Another server already uses the owner membership ID of this server.",
        );
      return new RemoteOperationError({});
    },
  });
}

type RemoteReads = "request" | "replica" | "primary";

const START_SESSION_ROLES: RemoteMemberRole[] = ["owner", "admin", "member"];

const START_SESSION_MEMBERSHIP_SQL = `SELECT m.membership_id, m.host_id, m.user_id, m.role, m.status,
    s.session_id AS active_session_id, s.expires_at AS active_expires_at, s.started_at AS active_started_at
  FROM remote_memberships m
  LEFT JOIN remote_sessions s
    ON s.host_id = m.host_id AND s.user_id = m.user_id AND s.membership_id = m.membership_id
   AND s.ended_at IS NULL AND s.expires_at > ? AND s.auth_session_hash = ?
  WHERE m.host_id = ? AND m.user_id = ? AND m.status = 'active'
  ORDER BY s.started_at DESC LIMIT 1`;

type StartSessionMembershipRow = RemoteMembershipRow & {
  active_session_id: string | null;
  active_expires_at: number | null;
  active_started_at: number | null;
};

function withoutActiveSession(row: StartSessionMembershipRow): StartSessionMembershipRow {
  return { ...row, active_session_id: null, active_expires_at: null, active_started_at: null };
}

function activeStartSession(row: StartSessionMembershipRow | null): { sessionId: string; expiresAt: number } | null {
  if (!row || !START_SESSION_ROLES.includes(row.role)) return null;
  if (row.active_session_id === null || row.active_expires_at === null) return null;
  return { sessionId: row.active_session_id, expiresAt: row.active_expires_at };
}

function sessionTicketTruth(session: RemoteSessionRow): HostTruthExpected {
  return {
    host: { auth_epoch: session.auth_epoch, signal_home: session.signal_home },
    membership: {
      user_id: session.user_id,
      active: session.status === "active" ? { membership_id: session.membership_id, role: session.role } : null,
    },
    session: {
      session_id: session.session_id,
      open:
        session.ended_at === null
          ? { user_id: session.user_id, membership_id: session.membership_id, expires_at: session.expires_at }
          : null,
      ended_at: session.ended_at,
    },
  };
}

function startSessionTruth(userId: string, row: StartSessionMembershipRow | null): HostTruthExpected {
  const membership = { user_id: userId, active: row ? { membership_id: row.membership_id, role: row.role } : null };
  if (!row || row.active_session_id === null || row.active_expires_at === null) return { membership };
  return {
    membership,
    session: {
      session_id: row.active_session_id,
      open: { user_id: userId, membership_id: row.membership_id, expires_at: row.active_expires_at },
      ended_at: null,
      ...(row.active_started_at === null ? {} : { started_at: row.active_started_at }),
    },
  };
}

function memberHostRows(databases: EntitlementDatabases, userId: string) {
  return remoteCall(() => databases.hosts.prepare(LISTED_HOSTS_SQL).bind(userId).all<ListedHostSourceRow>()).pipe(
    Effect.flatMap((result) => withHostListings(databases.database, result.results ?? [])),
  );
}

function listedHostDatabases(
  dependencies: EntitlementDatabases & { readonly hostTruthDatabase: D1Database | null },
  reads: "replica" | "primary",
): EntitlementDatabases {
  return {
    database: readsFrom(dependencies.database, reads),
    hosts: dependencies.hostTruthDatabase
      ? primaryD1(dependencies.hostTruthDatabase)
      : readsFrom(dependencies.hosts, reads),
  };
}

function readsFrom(database: D1Database, reads: RemoteReads): D1Database {
  if (reads === "replica") return replicaD1(database);
  if (reads === "primary") return primaryD1(database);
  return database;
}

function machineTokenMatches(host: Pick<RemoteHostRow, "machine_token_hash">, providedHash: string): boolean {
  const expected = host.machine_token_hash ?? "";
  return expected !== "" && sameHash(expected, providedHash);
}

export interface SqlCondition {
  sql: string;
  binds: unknown[];
}

function memberLimitFrom(
  custom: ServerMemberLimitRow | null,
  plan: BillingEntitlement | null,
  license: OwnerLicense | null,
): MemberLimit {
  const below = (limit: number) => license !== null && license.users < limit;
  if (custom) return { limit: custom.member_limit, fromLicense: false, licenseRaises: below(custom.member_limit) };
  if (plan?.hosted) return { limit: plan.memberLimit, fromLicense: false, licenseRaises: below(plan.memberLimit) };
  if (license?.entitled && license.users > (plan?.memberLimit ?? 0))
    return { limit: license.users, fromLicense: true, licenseRaises: true };
  const limit = plan?.memberLimit ?? DEFAULT_TEAM_MEMBER_LIMIT;
  return {
    limit,
    fromLicense: false,
    licenseRaises: below(limit) || (license?.entitled === true && plan !== null && license.users === limit),
  };
}

function keyHandoversStatement(database: D1Database, condition: SqlCondition): D1PreparedStatement {
  return database
    .prepare(
      `SELECT host_id, issued_at, previous_public_key, public_key, previous_signature, signature
         FROM (
           SELECT host_id, issued_at, previous_public_key, public_key, previous_signature, signature,
                  ROW_NUMBER() OVER (PARTITION BY host_id ORDER BY issued_at DESC) AS position
           FROM remote_host_key_handovers WHERE ${condition.sql}
         )
         WHERE position <= ?
         ORDER BY host_id, issued_at`,
    )
    .bind(...condition.binds, HOST_KEY_HANDOVER_LIMIT);
}

function keyHandoversJsonSql(host: string): string {
  return `(SELECT json_group_array(json_object('host_id', k.host_id, 'issued_at', k.issued_at,
      'previous_public_key', k.previous_public_key, 'public_key', k.public_key,
      'previous_signature', k.previous_signature, 'signature', k.signature))
    FROM (SELECT host_id, issued_at, previous_public_key, public_key, previous_signature, signature
            FROM remote_host_key_handovers WHERE host_id = ${host}
           ORDER BY issued_at DESC LIMIT ${HOST_KEY_HANDOVER_LIMIT}) k)`;
}

function jsonRows<T>(value: string): T[] {
  return JSON.parse(value);
}

function newestFirst<T extends { updated_at: number }>(rows: T[]): T[] {
  return rows.sort((left, right) => right.updated_at - left.updated_at);
}

function keyHandoversFromRows(rows: readonly RemoteHostKeyHandoverRow[]): Map<string, HostKeyHandover[]> {
  const handovers = new Map<string, HostKeyHandover[]>();
  for (const row of rows) {
    const list = handovers.get(row.host_id) ?? [];
    list.push({
      hostId: row.host_id,
      issuedAt: row.issued_at,
      previousPublicKey: row.previous_public_key,
      publicKey: row.public_key,
      previousSignature: row.previous_signature,
      signature: row.signature,
    });
    handovers.set(row.host_id, list);
  }
  return handovers;
}

type RemoteHostRow = HostStateCredential;

interface RemoteHostKeyHandoverRow {
  host_id: string;
  issued_at: number;
  previous_public_key: string;
  public_key: string;
  previous_signature: string;
  signature: string;
}

interface RemoteMembershipRow {
  membership_id: string;
  host_id: string;
  user_id: string;
  role: RemoteMemberRole;
  status: "active" | "revoked";
}

interface RemoteSessionRow extends RemoteMembershipRow {
  session_id: string;
  expires_at: number;
  ended_at: number | null;
  auth_epoch: number;
  signal_home: string | null;
}

export type RemoteResumeClaims = Pick<
  RemoteTicketClaims,
  "sessionId" | "hostId" | "userId" | "membershipId" | "role" | "authEpoch" | "sessionExpiresAt" | "peerHostId"
>;

export const REMOTE_RESUME_BATCH_LIMIT = 100;
export const REMOTE_SIGNAL_HOSTS_BATCH_LIMIT = 100;

interface IngressRouteError {
  error: string;
}

interface IngressTicketResults {
  slack?: { ticket: string; teams: string[] } | IngressRouteError;
  discord?: { ticket: string } | IngressRouteError;
  telegram?: { ticket: string; chats: string[] } | IngressRouteError;
  webhook?: { ticket: string; routes: string[] };
}

interface IngressRouteRow {
  id: string;
  parent_id: string;
  linked_at: number;
}

const INGRESS_ROUTE_QUERIES: Record<IngressTicketRoute, string> = {
  slack:
    "SELECT team_id AS id, app_id AS parent_id, connected_at AS linked_at FROM slack_workspace_routes WHERE host_id = ? ORDER BY connected_at DESC LIMIT ?",
  discord:
    "SELECT guild_id AS id, '' AS parent_id, connected_at AS linked_at FROM discord_guild_routes WHERE host_id = ? ORDER BY connected_at DESC LIMIT ?",
  telegram:
    "SELECT chat_id AS id, bot_id AS parent_id, linked_at FROM telegram_chat_routes WHERE host_id = ? ORDER BY linked_at DESC LIMIT ?",
  webhook: `SELECT route_id AS id, '' AS parent_id, connected_at AS linked_at FROM webhook_routes
    WHERE host_id = ? AND revoked_at IS NULL
      AND account_id = (SELECT owner_user_id FROM remote_hosts WHERE host_id = ?)
    ORDER BY connected_at DESC LIMIT ?`,
};

const INGRESS_OWNER_ROUTE_QUERIES: Record<IngressTicketRoute, string> = {
  ...INGRESS_ROUTE_QUERIES,
  webhook: `SELECT route_id AS id, '' AS parent_id, connected_at AS linked_at FROM webhook_routes
    WHERE host_id = ? AND revoked_at IS NULL AND account_id = ?
    ORDER BY connected_at DESC LIMIT ?`,
};

const INGRESS_HOME_ROW_SQL = "SELECT signal_home, ingress_signal_home FROM remote_hosts WHERE host_id = ? LIMIT 1";

interface IngressHomeRow {
  signal_home: string | null;
  ingress_signal_home: string | null;
}

function ingressTicketHome(
  signal: RemoteSignalPlan,
  request: IngressHomeRequest | null,
  row: IngressHomeRow,
): RemoteSignalHome | null {
  if (request === "keep") return configuredSignalHome(signal, row.ingress_signal_home);
  if (request === "place") return configuredSignalHome(signal, row.signal_home);
  return null;
}

function ingressRouteBindings(route: IngressTicketRoute, hostId: string): (string | number)[] {
  if (route === "slack") return [hostId, SLACK_ROUTE_TEAMS_LIMIT];
  if (route === "discord") return [hostId, DISCORD_ROUTE_GUILDS_LIMIT];
  if (route === "telegram") return [hostId, TELEGRAM_ROUTE_CHATS_LIMIT];
  return [hostId, hostId, WEBHOOK_ROUTES_LIMIT];
}

function ingressOwnerRouteBindings(route: IngressTicketRoute, hostId: string, ownerId: string): (string | number)[] {
  return route === "webhook" ? [hostId, ownerId, WEBHOOK_ROUTES_LIMIT] : ingressRouteBindings(route, hostId);
}

type RemoteResumeHostRow = Pick<RemoteHostRow, "host_id" | "owner_user_id" | "auth_epoch">;

function resumeClaimsLive(claims: RemoteResumeClaims, now: number): boolean {
  return claims.sessionExpiresAt * 1_000 > now && Number.isSafeInteger(claims.authEpoch);
}

function hostResumeClaimsMatch(claims: RemoteResumeClaims, host: RemoteResumeHostRow | undefined): boolean {
  return Boolean(
    host &&
      claims.sessionId === `host-${host.host_id}` &&
      claims.userId === host.owner_user_id &&
      claims.membershipId === `${host.host_id}:host` &&
      claims.authEpoch === host.auth_epoch,
  );
}

function peerResumeClaimsMatch(
  claims: RemoteResumeClaims,
  target: RemoteHostRow | null,
  peer: RemoteHostRow | null,
): boolean {
  return Boolean(
    target?.machine_token_hash &&
      peer?.machine_token_hash &&
      peer.host_id !== target.host_id &&
      claims.peerHostId === peer.host_id &&
      claims.sessionId.startsWith(`peer-${peer.host_id}-`) &&
      claims.membershipId === `${peer.host_id}:peer` &&
      claims.userId === target.owner_user_id &&
      peer.owner_user_id === target.owner_user_id &&
      claims.authEpoch === target.auth_epoch,
  );
}

function sessionResumeClaimsMatch(
  claims: RemoteResumeClaims,
  session: RemoteSessionRow | null | undefined,
  now: number,
): boolean {
  return Boolean(
    session &&
      !session.ended_at &&
      session.expires_at > now &&
      session.status === "active" &&
      session.host_id === claims.hostId &&
      session.user_id === claims.userId &&
      session.membership_id === claims.membershipId &&
      session.role === claims.role &&
      session.auth_epoch === claims.authEpoch &&
      Math.floor(session.expires_at / 1_000) === claims.sessionExpiresAt,
  );
}

const RESUME_SESSION_COLUMNS = `s.session_id, s.user_id AS session_user_id, s.auth_session_hash, s.expires_at, s.ended_at,
                m.membership_id, m.host_id, m.user_id, m.role, m.status, h.auth_epoch
           FROM remote_sessions s
           JOIN remote_memberships m ON m.membership_id = s.membership_id
           JOIN remote_hosts h ON h.host_id = s.host_id`;

interface SessionSignIn {
  session_id: string;
  session_user_id: string;
  auth_session_hash: string | null;
}

type ResumeSessionRow = RemoteSessionRow & SessionSignIn;

const HOST_CREDENTIAL_COLUMNS =
  "host_id, owner_user_id, name, logo_key, auth_epoch, machine_token_hash, device_public_key, signal_home, signal_home_failed, signal_home_failed_at";

const JOINED_HOST_COLUMNS = HOST_CREDENTIAL_COLUMNS.split(", ")
  .map((column) => `h.${column}`)
  .join(", ");

const REGISTER_READ_SQL = `SELECT ${JOINED_HOST_COLUMNS},
    m.membership_id AS member_membership_id, m.role AS member_role, m.status AS member_status,
    r.server_id AS reserved_server_id, r.owner_user_id AS reserved_owner_user_id, r.desired_state AS reserved_state
  FROM (SELECT ? AS host_id) k
  LEFT JOIN remote_hosts h ON h.host_id = k.host_id
  LEFT JOIN remote_memberships m ON m.host_id = k.host_id AND m.user_id = ?
  LEFT JOIN hosted_servers r ON r.server_id = k.host_id
  LIMIT 1`;

const ACTIVE_OWNER_SQL = `EXISTS(
             SELECT 1 FROM remote_memberships
             WHERE host_id = ? AND user_id = ? AND role = 'owner' AND status = 'active'
           )`;

const REGISTER_READ_BACK_SQL = `SELECT ${JOINED_HOST_COLUMNS},
    m.membership_id AS member_membership_id, m.role AS member_role, m.status AS member_status
  FROM remote_hosts h
  LEFT JOIN remote_memberships m ON m.host_id = h.host_id AND m.user_id = ? AND m.status = 'active'
  WHERE h.host_id = ? LIMIT 1`;

interface RegisterReadRow extends Omit<RemoteHostRow, "host_id"> {
  host_id: string | null;
  member_membership_id: string | null;
  member_role: RemoteMemberRole | null;
  member_status: RemoteMembershipRow["status"] | null;
  reserved_server_id?: string | null;
  reserved_owner_user_id?: string | null;
  reserved_state?: string | null;
}

interface RegisterRead {
  host: RemoteHostRow | null;
  membership: RemoteMembershipRow | null;
  reservation: { owner_user_id: string; desired_state: string } | null;
}

function registerRead(row: RegisterReadRow | null, hostId: string, userId: string): RegisterRead {
  if (!row) return { host: null, membership: null, reservation: null };
  const {
    host_id,
    member_membership_id,
    member_role,
    member_status,
    reserved_server_id,
    reserved_owner_user_id,
    reserved_state,
    ...host
  } = row;
  return {
    host: host_id === null ? null : { ...host, host_id },
    membership:
      member_membership_id && member_role && member_status
        ? {
            membership_id: member_membership_id,
            host_id: hostId,
            user_id: userId,
            role: member_role,
            status: member_status,
          }
        : null,
    reservation:
      reserved_server_id && reserved_owner_user_id && reserved_state
        ? { owner_user_id: reserved_owner_user_id, desired_state: reserved_state }
        : null,
  };
}

const SESSION_COPY_COLUMNS = `s.session_id, s.host_id AS session_host_id, s.user_id AS session_user_id, s.expires_at,
                s.ended_at, s.auth_session_hash, m.membership_id, m.host_id, m.user_id, m.role, m.status, h.auth_epoch, h.signal_home
           FROM remote_sessions s
           JOIN remote_memberships m ON m.membership_id = s.membership_id
           JOIN remote_hosts h ON h.host_id = s.host_id`;

const LISTED_HOST_COLUMNS = `h.host_id, h.name, h.logo_key, h.appearance_shape, h.appearance_color, h.device_public_key,
           h.auth_epoch, m.membership_id, m.role, m.hidden_at,
           (SELECT s.plan FROM hosted_servers s WHERE s.server_id = h.host_id
             AND s.desired_state NOT IN ('deleted', 'stopped')) AS hosted_plan,
           (SELECT s.operator_host FROM hosted_servers s WHERE s.server_id = h.host_id
             AND s.desired_state NOT IN ('deleted', 'stopped')) AS operator_host,
           (SELECT s.storage_tier FROM hosted_servers s WHERE s.server_id = h.host_id
             AND s.desired_state NOT IN ('deleted', 'stopped')) AS hosted_storage_tier`;

const HOST_LISTING_COLUMNS = `${keyHandoversJsonSql("h.host_id")} AS key_handovers,
           h.owner_user_id AS listing_owner_user_id,
           ${serverMemberLimitValueSql("h.host_id")} AS custom_member_limit,
           ${serverPayersColumnsSql("h.host_id")}`;

type HostListingSource = {
  host_id: string;
  key_handovers: string;
  listing_owner_user_id: string;
  custom_member_limit: number | null;
} & ServerPayersColumns;

function hostStateListing(source: HostListingSource, payments: readonly ServerPaymentRow[]): HostStateListing {
  return {
    key_handovers: source.key_handovers,
    owner_licenses: JSON.stringify(ownerLicenseRows(source.listing_owner_user_id, payments)),
    custom_member_limit: source.custom_member_limit,
    server_entitlements: JSON.stringify(serverEntitlementRows(source.host_id, source, payments)),
  };
}

function hostPaymentsBinds(sources: readonly HostListingSource[]): string[] {
  return sources.length === 0
    ? []
    : serverPaymentsBinds(
        sources.map((source) => source.listing_owner_user_id),
        sources.map((source) => source.host_id),
      );
}

function hostPaymentRows(
  database: D1Database,
  sources: readonly HostListingSource[],
): Effect.Effect<ServerPaymentRow[], RemoteFailure> {
  if (sources.length === 0) return Effect.succeed([]);
  return remoteCall(() =>
    database
      .prepare(SERVER_PAYMENTS_SQL)
      .bind(...hostPaymentsBinds(sources))
      .all<ServerPaymentRow>(),
  ).pipe(Effect.map((result) => result.results ?? []));
}

function withHostListings<Row extends HostListingSource>(
  database: D1Database,
  rows: readonly Row[],
): Effect.Effect<(Row & HostStateListing)[], RemoteFailure> {
  return hostPaymentRows(database, rows).pipe(
    Effect.map((payments) => rows.map((row) => ({ ...row, ...hostStateListing(row, payments) }))),
  );
}

const HOST_COPY_CREDENTIALS_SQL = `SELECT ${HOST_CREDENTIAL_COLUMNS} FROM remote_hosts WHERE host_id IN (SELECT value FROM json_each(?))`;

const HOST_COPY_SESSIONS_SQL = `SELECT ${SESSION_COPY_COLUMNS} WHERE s.session_id IN (SELECT value FROM json_each(?))`;

const HOST_COPY_LISTINGS_SQL = `SELECT h.host_id, ${HOST_LISTING_COLUMNS}
             FROM remote_hosts h WHERE h.host_id IN (SELECT value FROM json_each(?))`;

const LISTED_HOST_SOURCE = `FROM remote_memberships m
         JOIN remote_hosts h ON h.host_id = m.host_id
         LEFT JOIN custom_server_offers o ON o.host_id = h.host_id
         WHERE m.user_id = ? AND m.status = 'active'
         ORDER BY h.name, h.host_id`;

const LISTED_HOSTS_SQL = `SELECT ${LISTED_HOST_COLUMNS},
         ${HOST_LISTING_COLUMNS},
         ${CUSTOM_SERVER_OFFER_COLUMNS}
       ${LISTED_HOST_SOURCE}`;

const COPIED_HOSTS_SQL = `SELECT ${LISTED_HOST_COLUMNS},
         ${CUSTOM_SERVER_OFFER_COLUMNS}
       ${LISTED_HOST_SOURCE}`;

type ListedHostRow = CopiedHostRow & HostStateListing;

type ListedHostSourceRow = CopiedHostRow & HostListingSource;

type CopiedHostRow = {
  host_id: string;
  name: string;
  logo_key: string | null;
  appearance_shape: string | null;
  appearance_color: string | null;
  device_public_key: string | null;
  auth_epoch: number;
  membership_id: string;
  role: RemoteMemberRole;
  hidden_at: number | null;
  hosted_plan: string | null;
  operator_host: string | null;
  hosted_storage_tier: number | null;
} & CustomServerOfferRow;

function listedHosts(rows: readonly ListedHostRow[], now: number) {
  return rows.map((row) => listedHost(row, now));
}

function listedHost(row: ListedHostRow, now: number) {
  const license = ownerLicenseFromRows(newestFirst(jsonRows<OwnerLicenseJsonRow>(row.owner_licenses)), now);
  const plan = serverEntitlementFromRows(newestFirst(jsonRows<ServerEntitlementJsonRow>(row.server_entitlements)), now);
  const custom = row.custom_member_limit === null ? null : { member_limit: row.custom_member_limit };
  const { limit, licenseRaises } = memberLimitFrom(custom, plan, license);
  return {
    hostId: row.host_id,
    name: row.name,
    logoKey: row.logo_key,
    appearance: storedAppearance(row.appearance_shape, row.appearance_color),
    devicePublicKey: row.device_public_key,
    keyHandovers:
      keyHandoversFromRows(
        jsonRows<RemoteHostKeyHandoverRow>(row.key_handovers).sort((left, right) => left.issued_at - right.issued_at),
      ).get(row.host_id) ?? [],
    authEpoch: row.auth_epoch,
    membershipId: row.membership_id,
    role: row.role,
    memberLimit: license ? Math.min(limit, license.users) : limit,
    licenseRaisesMemberLimit: row.role === "owner" && licenseRaises,
    hosted: row.hosted_plan !== null,
    ...(row.hidden_at === null ? {} : { hidden: true as const }),
    ...(row.operator_host === null ? {} : { restartAvailable: false }),
    ...hostedStorage(row.hosted_plan, row.hosted_storage_tier),
    ...customServerPayment(row, row.role),
  };
}

interface HostCopyRequest {
  credential: boolean;
  sessions: string[];
  listing: boolean;
}

interface HostCopies {
  hosts: Map<string, RemoteHostRow>;
  sessions: Map<string, HostStateCopy<HostStateSession>>;
  listings: Map<string, HostStateListing>;
}

interface HostListingRow extends HostStateListing {
  host_id: string;
}

type HostCopyRead = D1SessionBookmark | "first-primary";

interface HostCopyReads {
  account: HostCopyRead;
  hosts: HostCopyRead;
}

interface HostCopyReplicaReads {
  account: HostCopyRead;
  hosts: D1SessionBookmark;
}

interface HostCopyBookmarks {
  account: string | null;
  hosts: string | null;
}

interface HostCopyDatabases extends EntitlementDatabases {
  readonly hostTruthDatabase: D1Database | null;
}

const PRIMARY_HOST_COPY_READS: HostCopyReads = { account: "first-primary", hosts: "first-primary" };

interface HostCopyMisses {
  hosts: string[];
  sessions: string[];
  listings: string[];
}

type HostCopySessionRow = Omit<HostStateSession, "auth_live">;

interface HostCopyRows {
  hosts: RemoteHostRow[];
  sessions: HostStateSession[];
  listings: HostListingRow[];
  bookmarks: HostCopyBookmarks;
}

interface SessionRows<T> {
  rows: T[];
  bookmark: string | null;
}

const NO_HOST_COPY_ROWS: HostCopyRows = {
  hosts: [],
  sessions: [],
  listings: [],
  bookmarks: { account: null, hosts: null },
};

function sessionRows<T>(
  database: D1Database,
  read: HostCopyRead,
  sql: string,
  binds: readonly unknown[],
): Effect.Effect<SessionRows<T>, RemoteFailure> {
  if (binds.length === 0) return Effect.succeed({ rows: [], bookmark: null });
  return remoteCall(async () => {
    const session = observedD1Session(database, read);
    const result = await session
      .prepare(sql)
      .bind(...binds)
      .all<T>();
    return { rows: result.results ?? [], bookmark: session.getBookmark() };
  });
}

function idsBind(ids: readonly string[]): string[] {
  return ids.length === 0 ? [] : [JSON.stringify(ids)];
}

const ACCOUNT_SESSION_OWNERS_SQL = `SELECT token_hash, user_id FROM auth_sessions
  WHERE token_hash IN (SELECT value FROM json_each(?)) AND revoked_at IS NULL AND expires_at > ?`;

const ACCOUNT_SESSION_LIVE_SQL = `SELECT 1 AS live FROM auth_sessions
  WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ? LIMIT 1`;

interface AccountSessionOwner {
  token_hash: string;
  user_id: string;
}

function accountSessionHashes(rows: readonly SessionSignIn[]): string[] {
  return [...new Set(rows.flatMap((row) => (row.auth_session_hash === null ? [] : [row.auth_session_hash])))];
}

function accountOwnersBind(hashes: readonly string[], now: number): unknown[] {
  return hashes.length === 0 ? [] : [JSON.stringify(hashes), now];
}

function signedInIds(rows: readonly SessionSignIn[], owners: readonly AccountSessionOwner[]): Set<string> {
  const owner = new Map(owners.map((row) => [row.token_hash, row.user_id]));
  return new Set(
    rows
      .filter((row) => row.auth_session_hash === null || owner.get(row.auth_session_hash) === row.session_user_id)
      .map((row) => row.session_id),
  );
}

function sessionsSignedIn(
  accounts: Pick<D1Database, "prepare">,
  rows: readonly SessionSignIn[],
  now: number,
): Effect.Effect<Set<string>, RemoteFailure> {
  const hashes = accountSessionHashes(rows);
  if (hashes.length === 0) return Effect.succeed(signedInIds(rows, []));
  return remoteCall(() =>
    accounts
      .prepare(ACCOUNT_SESSION_OWNERS_SQL)
      .bind(...accountOwnersBind(hashes, now))
      .all<AccountSessionOwner>(),
  ).pipe(Effect.map((result) => signedInIds(rows, result.results)));
}

function accountSessionLive(
  accounts: Pick<D1Database, "prepare">,
  authSessionHash: string,
  userId: string,
  now: number,
): Effect.Effect<boolean, RemoteFailure> {
  return remoteCall(() =>
    accounts.prepare(ACCOUNT_SESSION_LIVE_SQL).bind(authSessionHash, userId, now).first<{ live: number }>(),
  ).pipe(Effect.map((row) => row !== null));
}

function newestBookmark(bookmarks: readonly (string | null)[]): string | null {
  return bookmarks.reduce<string | null>((latest, bookmark) => newerAccountBookmark(latest, bookmark), null);
}

function hostCopyBookmarks(
  databases: HostCopyDatabases,
  account: readonly (string | null)[],
  hosts: readonly (string | null)[],
): HostCopyBookmarks {
  if (databases.hostTruthDatabase) return { account: newestBookmark(account), hosts: newestBookmark(hosts) };
  const newest = newestBookmark([...hosts, ...account]);
  return { account: newest, hosts: newest };
}

function newerHostCopyBookmarks(current: HostCopyBookmarks, next: HostCopyBookmarks): HostCopyBookmarks {
  return {
    account: newerAccountBookmark(current.account, next.account),
    hosts: newerAccountBookmark(current.hosts, next.hosts),
  };
}

function snapshotReads(
  databases: HostCopyDatabases,
  snapshot: HostStateSnapshot | null | undefined,
): HostCopyReplicaReads | null {
  const account = snapshot?.bookmark ?? null;
  if (!databases.hostTruthDatabase) return account ? { account, hosts: account } : null;
  const hosts = snapshot?.hostBookmark ?? null;
  return hosts ? { account: account ?? "first-primary", hosts } : null;
}

function newerHostCopyRead(current: HostCopyRead | null, next: HostCopyRead): HostCopyRead {
  if (current === "first-primary" || next === "first-primary") return "first-primary";
  return newerAccountBookmark(current, next) ?? next;
}

interface JoinedReplicaReads {
  account: HostCopyRead | null;
  hosts: D1SessionBookmark;
}

function newerReplicaReads(
  current: JoinedReplicaReads | null,
  next: HostCopyReplicaReads,
  account: boolean,
): JoinedReplicaReads {
  const currentAccount = current?.account ?? null;
  return {
    account: account ? newerHostCopyRead(currentAccount, next.account) : currentAccount,
    hosts: newerAccountBookmark(current?.hosts ?? null, next.hosts) ?? next.hosts,
  };
}

function hostCopyRows(
  databases: HostCopyDatabases,
  reads: HostCopyReads,
  misses: HostCopyMisses,
  now: number,
): Effect.Effect<HostCopyRows, RemoteFailure> {
  return Effect.all(
    [
      sessionRows<RemoteHostRow>(databases.hosts, reads.hosts, HOST_COPY_CREDENTIALS_SQL, idsBind(misses.hosts)),
      sessionRows<HostCopySessionRow>(databases.hosts, reads.hosts, HOST_COPY_SESSIONS_SQL, idsBind(misses.sessions)),
      hostListingRows(databases, reads, misses.listings),
    ],
    { concurrency: "unbounded" },
  ).pipe(
    Effect.flatMap(([hosts, sessions, listings]) =>
      sessionRows<AccountSessionOwner>(
        databases.database,
        reads.account,
        ACCOUNT_SESSION_OWNERS_SQL,
        accountOwnersBind(accountSessionHashes(sessions.rows), now),
      ).pipe(
        Effect.map((owners) => {
          const signedIn = signedInIds(sessions.rows, owners.rows);
          return {
            hosts: hosts.rows,
            sessions: sessions.rows.map((session) => ({
              ...session,
              auth_live: signedIn.has(session.session_id) ? 1 : 0,
            })),
            listings: listings.rows,
            bookmarks: hostCopyBookmarks(
              databases,
              [listings.accountBookmark, owners.bookmark],
              [hosts.bookmark, sessions.bookmark, listings.hostBookmark],
            ),
          };
        }),
      ),
    ),
  );
}

interface HostListingRows {
  rows: HostListingRow[];
  hostBookmark: string | null;
  accountBookmark: string | null;
}

function hostListingRows(
  databases: EntitlementDatabases,
  reads: HostCopyReads,
  hostIds: readonly string[],
): Effect.Effect<HostListingRows, RemoteFailure> {
  return sessionRows<HostListingSource>(databases.hosts, reads.hosts, HOST_COPY_LISTINGS_SQL, idsBind(hostIds)).pipe(
    Effect.flatMap((sources) =>
      sessionRows<ServerPaymentRow>(
        databases.database,
        reads.account,
        SERVER_PAYMENTS_SQL,
        hostPaymentsBinds(sources.rows),
      ).pipe(
        Effect.map((payments) => ({
          rows: sources.rows.map((source) => ({ host_id: source.host_id, ...hostStateListing(source, payments.rows) })),
          hostBookmark: sources.bookmark,
          accountBookmark: payments.bookmark,
        })),
      ),
    ),
  );
}

function unreadHostCopies(misses: HostCopyMisses, rows: HostCopyRows): HostCopyMisses {
  const hosts = new Set(rows.hosts.map((host) => host.host_id));
  const sessions = new Set(rows.sessions.map((session) => session.session_id));
  const listings = new Set(rows.listings.map((listing) => listing.host_id));
  return {
    hosts: misses.hosts.filter((hostId) => !hosts.has(hostId)),
    sessions: misses.sessions.filter((sessionId) => !sessions.has(sessionId)),
    listings: misses.listings.filter((hostId) => !listings.has(hostId)),
  };
}

function joinedHostCopyMisses(first: HostCopyMisses, second: HostCopyMisses): HostCopyMisses {
  return {
    hosts: [...first.hosts, ...second.hosts],
    sessions: [...first.sessions, ...second.sessions],
    listings: [...first.listings, ...second.listings],
  };
}

function joinedHostCopyRows(first: HostCopyRows, second: HostCopyRows): HostCopyRows {
  return {
    hosts: [...first.hosts, ...second.hosts],
    sessions: [...first.sessions, ...second.sessions],
    listings: [...first.listings, ...second.listings],
    bookmarks: newerHostCopyBookmarks(first.bookmarks, second.bookmarks),
  };
}

function bookmarkFill(
  databases: HostCopyDatabases,
  bookmarks: HostCopyBookmarks,
  checkedAt: number,
): Pick<HostStateFill, "bookmark" | "hostBookmark"> {
  return {
    ...(bookmarks.account ? { bookmark: { value: bookmarks.account, checkedAt } } : {}),
    ...(databases.hostTruthDatabase && bookmarks.hosts ? { hostBookmark: { value: bookmarks.hosts, checkedAt } } : {}),
  };
}

function hasHostCopyMisses(misses: HostCopyMisses): boolean {
  return misses.hosts.length + misses.sessions.length + misses.listings.length > 0;
}

function hostCopyRequest(hostId: string, request: Partial<HostCopyRequest>): Map<string, HostCopyRequest> {
  return new Map([
    [
      hostId,
      { credential: request.credential ?? false, sessions: request.sessions ?? [], listing: request.listing ?? false },
    ],
  ]);
}

function resumeCopyRequests(claims: readonly RemoteResumeClaims[]): Map<string, HostCopyRequest> {
  const requests = new Map<string, HostCopyRequest>();
  for (const claim of claims) {
    const request = requests.get(claim.hostId) ?? { credential: false, sessions: [], listing: false };
    if (claim.role === "host") request.credential = true;
    else if (!request.sessions.includes(claim.sessionId)) request.sessions.push(claim.sessionId);
    requests.set(claim.hostId, request);
  }
  return requests;
}

function periodEndPassed(rows: readonly { current_period_end: number | null }[], since: number, now: number): boolean {
  return rows.some(
    (row) => row.current_period_end !== null && row.current_period_end > since && row.current_period_end <= now,
  );
}

function listingCopyFresh(
  copy: HostStateCopy<HostStateListing> | null | undefined,
  now: number,
): copy is HostStateCopy<HostStateListing> {
  if (!hostCopyFresh(copy, now)) return false;
  return (
    !periodEndPassed(jsonRows<OwnerLicenseJsonRow>(copy.value.owner_licenses), copy.checkedAt, now) &&
    !periodEndPassed(jsonRows<ServerEntitlementJsonRow>(copy.value.server_entitlements), copy.checkedAt, now)
  );
}

function sessionCopyOpen(session: HostStateSession, hostId: string, now: number): boolean {
  return (
    session.session_host_id === hostId &&
    session.host_id === hostId &&
    session.ended_at === null &&
    session.expires_at > now &&
    session.status === "active"
  );
}

const SIGNED_IN_SESSION_SQL = `SELECT s.session_id, s.user_id AS session_user_id, s.auth_session_hash, s.expires_at, s.ended_at,
           m.membership_id, m.host_id, m.user_id, m.role, m.status, h.auth_epoch, h.signal_home
         FROM remote_sessions s
         JOIN remote_memberships m ON m.membership_id = s.membership_id
         JOIN remote_hosts h ON h.host_id = s.host_id
        WHERE s.session_id = ?
        LIMIT 1`;

type SignedInSessionCopy = RemoteSessionRow & SessionSignIn;

function remoteSessionOfCopy(copy: SignedInSessionCopy): RemoteSessionRow {
  const { session_user_id: _user, auth_session_hash: _hash, ...session } = copy;
  return session;
}

const NO_SIGNED_IN_SESSION: { [Column in keyof RemoteSessionRow]: null } = {
  session_id: null,
  expires_at: null,
  ended_at: null,
  membership_id: null,
  host_id: null,
  user_id: null,
  role: null,
  status: null,
  auth_epoch: null,
  signal_home: null,
};

function signedInSessionRow(account: SignedInAccountRow, session: SignedInSessionCopy | null): SignedInSessionRow {
  const caller = {
    account_user_id: account.user_id,
    account_session_id: account.id,
    account_last_used_at: account.last_used_at,
    account_token_hash: account.token_hash,
  };
  if (!session) return { ...caller, session_auth_hash: null, ...NO_SIGNED_IN_SESSION };
  const { session_user_id: _user, auth_session_hash, ...remote } = session;
  return { ...caller, session_auth_hash: auth_session_hash, ...remote };
}

function signedInAccountValues(account: SignedInAccount): string[] {
  return "authSessionHash" in account ? [account.authSessionHash] : [account.authSessionId, account.userId];
}

function signedInAccountSql(account: SignedInAccount): string {
  const match = "authSessionHash" in account ? "a.token_hash = ?" : "a.id = ? AND a.user_id = ?";
  return `SELECT a.user_id, a.id, a.last_used_at, a.token_hash FROM auth_sessions a
       JOIN users u ON u.id = a.user_id
      WHERE ${match} AND a.revoked_at IS NULL AND a.expires_at > ?
      LIMIT 1`;
}

interface SignedInAccountRow {
  user_id: string;
  id: string;
  last_used_at: number;
  token_hash: string;
}

type ObjectSessionRow = RemoteSessionRow & { auth_session_hash: string | null };

function objectSessionRow(hostId: string, answer: Extract<SourceSession, { state: "valid" }>): ObjectSessionRow {
  const session = answer.session;
  return {
    session_id: session.session_id,
    expires_at: session.expires_at,
    ended_at: null,
    membership_id: session.membership_id,
    host_id: hostId,
    user_id: session.user_id,
    role: session.role,
    status: "active",
    auth_epoch: session.auth_epoch,
    signal_home: session.signal_home,
    auth_session_hash: session.auth_session_hash,
  };
}

function objectSessionAnswerRow(
  hostId: string,
  answer: SourceSession,
): Effect.Effect<ObjectSessionRow | null, RemoteControlPlaneError> {
  if (answer.state === "unavailable") return Effect.fail(hostTruthUnavailable());
  return Effect.succeed(answer.state === "valid" ? objectSessionRow(hostId, answer) : null);
}

function objectHostRow(
  hostId: string,
  answer: SourceHost,
): Effect.Effect<RemoteResumeHostRow | null, RemoteControlPlaneError> {
  if (answer.state === "unavailable") return Effect.fail(hostTruthUnavailable());
  return Effect.succeed(
    answer.state === "valid"
      ? { host_id: hostId, owner_user_id: answer.host.owner_user_id, auth_epoch: answer.host.auth_epoch }
      : null,
  );
}

function hostCredentialHash(machineToken: string): Effect.Effect<string, RemoteFailure> {
  return sha256(machineToken).pipe(
    Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
  );
}

function remoteSessionOf({ auth_session_hash: _, ...session }: ObjectSessionRow): RemoteSessionRow {
  return session;
}

function claimSessionKey(claims: Pick<RemoteResumeClaims, "hostId" | "sessionId">): string {
  return `${claims.hostId}\n${claims.sessionId}`;
}

type ClaimSession = { hostId: string; sessionId: string };

interface JoinedClaimRead {
  hostId: string;
  sessionIds: string[];
  sessions: [string, ClaimSession][];
}

function joinedClaimReads(
  hostIds: readonly string[],
  sessionKeys: ReadonlyMap<string, ClaimSession>,
): JoinedClaimRead[] {
  const reads = new Map<string, JoinedClaimRead & { host: boolean }>();
  const readOf = (hostId: string) => {
    const known = reads.get(hostId);
    if (known) return known;
    const created = { hostId, host: false, sessionIds: [], sessions: [] };
    reads.set(hostId, created);
    return created;
  };
  for (const hostId of hostIds) readOf(hostId).host = true;
  for (const entry of sessionKeys) {
    const read = readOf(entry[1].hostId);
    read.sessions.push(entry);
    read.sessionIds.push(entry[1].sessionId);
  }
  return [...reads.values()].filter((read) => (read.host ? 1 : 0) + read.sessions.length > 1);
}

export type SignedInAccount = { authSessionHash: string } | { authSessionId: string; userId: string };

type SignedInSessionRow = {
  account_user_id: string;
  account_session_id: string;
  account_last_used_at: number;
  account_token_hash: string;
  session_auth_hash: string | null;
} & (RemoteSessionRow | { [Column in keyof RemoteSessionRow]: null });

export interface SignedInSession {
  userId: string;
  session: RemoteSessionRow | null;
}

function signedInAccountOf(account: SignedInAccount): SignedInAccount {
  return "authSessionHash" in account
    ? { authSessionHash: account.authSessionHash }
    : { authSessionId: account.authSessionId, userId: account.userId };
}

function signedInTicketRow(row: SignedInSessionRow | null, now: number): RemoteSessionRow | null {
  const session = row ? signedInSession(row).session : null;
  return remoteSessionActive(session, now) ? session : null;
}

function rememberSignedInSession(tickets: TicketTruth, row: SignedInSessionRow | null): void {
  if (!row || row.session_id === null) return;
  tickets.remember(row.session_id, {
    hostId: row.host_id,
    userId: row.user_id,
    authSessionHash: row.session_auth_hash,
  });
}

function countTicketKinds(tickets: TicketTruth, place: string, kinds: readonly string[], now: number): void {
  for (const kind of kinds) tickets.count(`${place}.${kind}`, now);
}

function signedInSession(row: SignedInSessionRow): SignedInSession {
  const {
    account_user_id: userId,
    account_session_id: _id,
    account_last_used_at: _,
    account_token_hash: _hash,
    session_auth_hash: _sessionHash,
    ...session
  } = row;
  return { userId, session: session.session_id === null ? null : session };
}

function remoteSessionActive(session: RemoteSessionRow | null, now: number): session is RemoteSessionRow {
  return session !== null && !session.ended_at && session.expires_at > now && session.status === "active";
}

function remoteSessionClosed(session: RemoteSessionRow, now: number): boolean {
  return Boolean(session.ended_at) || session.expires_at <= now;
}

function remoteSessionSettled(session: RemoteSessionRow | null, now: number): boolean {
  return session !== null && (remoteSessionActive(session, now) || remoteSessionClosed(session, now));
}

interface RemoteInviteRow {
  invite_id: string;
  host_id: string;
  email: string | null;
  role: Exclude<RemoteMemberRole, "owner">;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
  max_uses: number | null;
  use_count: number;
}

interface TicketSignerConfig {
  privateJwk: string;
  publicJwks: string;
  keyId: string;
}

type RemoteFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

interface TelegramBot {
  botId: string;
  botUsername: string;
}

interface TelegramLinkCodeRow {
  bot_id: string;
  host_id: string;
  account_id: string;
  expires_at: number;
  chat_id: string | null;
}

interface TelegramChatLink {
  hostId: string;
  linkedAt: number;
}

interface RemoteAuthEventRow {
  event_id: string;
  payload: string;
  attempts: number;
  pending_targets: string | null;
}

interface RemoteAuthEventPageRow {
  event_id: string;
  payload: string;
  attempted_at: number;
}

function mergedAuthEventPage(
  pages: readonly (readonly RemoteAuthEventPageRow[])[],
  limit: number,
): RemoteAuthEventPageRow[] {
  return pages
    .flat()
    .sort(
      (left, right) =>
        left.attempted_at - right.attempted_at ||
        (left.event_id < right.event_id ? -1 : left.event_id > right.event_id ? 1 : 0),
    )
    .slice(0, limit);
}

export interface RemoteAuthEventCursor {
  attemptedAt: number;
  eventId: string;
}

export interface RemoteAuthEventPage {
  events: { eventId: string; attemptedAt: number; payload: string }[];
  more: boolean;
}

export type RemoteAuthEventBindings = Pick<
  WorkerBindings,
  | "DB"
  | "REMOTE_AUTH_WEBHOOK_URL"
  | "REMOTE_AUTH_WEBHOOK_URLS"
  | "REMOTE_AUTH_WEBHOOK_SECRET"
  | "HOST_STATE"
  | "HOST_STATE_MODE"
  | "HOST_TRUTH_MODE"
  | "HOST_TRUTH_SAMPLE"
  | "HOST_TRUTH_SWEEP"
  | "ACCOUNT_LIVE"
  | "AUTH_EVENT_PUSH"
  | "SERVER_WALLET_CACHE"
>;

export interface RemoteSignalPlan {
  entryUrl: string;
  homes: ReadonlyMap<string, string>;
  locations: ReadonlyMap<string, SignalLocation>;
  countries: ReadonlyMap<string, readonly string[]>;
  spread: ReadonlySet<string>;
  rebalance: ReadonlySet<string>;
}

interface SignalHostPlace {
  location: SignalLocation | null;
  country: string | null;
  preferred: string | null;
}

export interface SignalLocation {
  latitude: number;
  longitude: number;
}

interface RemoteSignalHome {
  id: string;
  url: string;
}

export interface IngressHome {
  id: string | null;
  url: string;
}

const SIGNAL_COUNTRY_PATTERN = /^[A-Z][A-Z0-9]$/u;
const NEAR_SIGNAL_HOME_MARGIN_KM = 1_000;
const EARTH_RADIUS_KM = 6_371;
const SIGNAL_HOME_MOVE_TIMEOUT_MS = 2_000;
const SIGNAL_HOME_FAILURE_HOLD_MS = 60 * 60_000;

interface RemotePublicJwk extends DynamicRecord {
  kid: string;
  kty: string;
}

interface RemotePublicJwks {
  keys: RemotePublicJwk[];
}

export class RemoteTicketSigner {
  readonly #keyId: string;
  readonly #publicJwks: RemotePublicJwks;
  readonly #privateJwk: JWK;
  #key: Awaited<ReturnType<typeof importJWK>> | null = null;

  constructor(config: TicketSignerConfig) {
    this.#keyId = requiredIdentifier(config.keyId, "ticket key ID");
    this.#publicJwks = parseJwks(config.publicJwks, this.#keyId);
    this.#privateJwk = parseJwk(config.privateJwk);
  }

  readonly #signingKey = Effect.fn("RemoteTicketSigner.signingKey")(function* (this: RemoteTicketSigner) {
    this.#key ??= yield* remoteCall(() => importJWK(this.#privateJwk, "ES256"));
    return this.#key;
  });

  publicJwks(): RemotePublicJwks {
    return this.#publicJwks;
  }

  readonly issue = Effect.fn("RemoteTicketSigner.issue")(function* (
    this: RemoteTicketSigner,
    input: {
      sessionId: string;
      hostId: string;
      userId: string;
      membershipId: string;
      role: RemoteTicketClaims["role"];
      authEpoch: number;
      sessionExpiresAt: number;
      clientPublicKey?: string;
      peerHostId?: string;
      signal?: string;
      googleMcpDailyUnits?: number | null;
      now: number;
    },
  ) {
    const issuedAt = Math.floor(input.now / 1_000);
    const expiresAt = Math.min(issuedAt + TICKET_TTL_SECONDS, Math.floor(input.sessionExpiresAt / 1_000));
    const signingKey = yield* this.#signingKey();
    const ticket = yield* remoteCall(() =>
      new SignJWT({
        sessionId: input.sessionId,
        hostId: input.hostId,
        userId: input.userId,
        membershipId: input.membershipId,
        role: input.role,
        authEpoch: input.authEpoch,
        protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
        protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
        sessionExpiresAt: Math.floor(input.sessionExpiresAt / 1_000),
        ...(input.clientPublicKey ? { clientPublicKey: input.clientPublicKey } : {}),
        ...(input.peerHostId ? { peerHostId: input.peerHostId } : {}),
        ...(input.signal ? { signal: input.signal } : {}),
        ...(input.googleMcpDailyUnits ? { googleMcpDailyUnits: input.googleMcpDailyUnits } : {}),
      } satisfies Omit<RemoteTicketClaims, "aud" | "jti" | "iat" | "exp">)
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setJti(crypto.randomUUID())
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiresAt)
        .setAudience(REMOTE_TICKET_AUDIENCE)
        .sign(signingKey),
    );
    return { ticket, expiresAt: expiresAt * 1_000 };
  }).bind(this);

  readonly issueWatch = Effect.fn("RemoteTicketSigner.issueWatch")(function* (
    this: RemoteTicketSigner,
    input: {
      claims: Omit<WatchTicketClaims, "aud" | "jti" | "iat" | "exp">;
      sessionExpiresAt: number;
      now: number;
    },
  ) {
    const issuedAt = Math.floor(input.now / 1_000);
    const expiresAt = Math.min(issuedAt + WATCH_TICKET_TTL_SECONDS, Math.floor(input.sessionExpiresAt / 1_000));
    const signingKey = yield* this.#signingKey();
    const ticket = yield* remoteCall(() =>
      new SignJWT({ ...input.claims })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setJti(crypto.randomUUID())
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiresAt)
        .setAudience(WATCH_TICKET_AUDIENCE)
        .sign(signingKey),
    );
    return { ticket, expiresAt: expiresAt * 1_000 };
  }).bind(this);

  readonly issueWebhookRoute = Effect.fn("RemoteTicketSigner.issueWebhookRoute")(function* (
    this: RemoteTicketSigner,
    input: { hostId: string; routes: WebhookRoute[]; now: number },
  ) {
    const signingKey = yield* this.#signingKey();
    const issuedAt = Math.floor(input.now / 1_000);
    return yield* remoteCall(() =>
      new SignJWT({ hid: input.hostId, routes: input.routes })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + WEBHOOK_ROUTE_TTL_SECONDS)
        .setAudience(WEBHOOK_ROUTE_AUDIENCE)
        .sign(signingKey),
    );
  }).bind(this);

  readonly issueGoogleAppsReceipt = Effect.fn("RemoteTicketSigner.issueGoogleAppsReceipt")(function* (
    this: RemoteTicketSigner,
    input: { hostId: string; month: string; paid: number; now: number },
  ) {
    const signingKey = yield* this.#signingKey();
    const issuedAt = Math.floor(input.now / 1_000);
    const claims: GoogleAppsReceiptClaims = { hid: input.hostId, month: input.month, paid: input.paid };
    return yield* remoteCall(() =>
      new SignJWT({ ...claims })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + GOOGLE_APPS_RECEIPT_TTL_SECONDS)
        .setAudience(GOOGLE_APPS_RECEIPT_AUDIENCE)
        .sign(signingKey),
    );
  }).bind(this);

  readonly issueGitHubRoute = Effect.fn("RemoteTicketSigner.issueGitHubRoute")(function* (
    this: RemoteTicketSigner,
    input: { hostId: string; repositories: GitHubRouteRepository[]; now: number },
  ) {
    const signingKey = yield* this.#signingKey();
    const issuedAt = Math.floor(input.now / 1_000);
    const repositories = input.repositories.map((repository) => ({
      id: repository.id,
      installationId: repository.installationId,
    }));
    return yield* remoteCall(() =>
      new SignJWT({ hid: input.hostId, repositories })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + GITHUB_ROUTE_TTL_SECONDS)
        .setAudience(GITHUB_ROUTE_AUDIENCE)
        .sign(signingKey),
    );
  }).bind(this);
}

class RouteSigner {
  readonly #keyId: string;
  readonly #privateJwk: JWK;
  #key: Awaited<ReturnType<typeof importJWK>> | null = null;

  constructor(config: TicketSignerConfig) {
    this.#keyId = requiredIdentifier(config.keyId, "Slack route key ID");
    parseJwks(config.publicJwks, this.#keyId);
    this.#privateJwk = parseJwk(config.privateJwk);
  }

  readonly issue = Effect.fn("RouteSigner.issue")(function* (
    this: RouteSigner,
    input: { audience: string; claims: JWTPayload; ttlSeconds: number; now: number },
  ) {
    this.#key ??= yield* remoteCall(() => importJWK(this.#privateJwk, "ES256"));
    const key = this.#key;
    const issuedAt = Math.floor(input.now / 1_000);
    return yield* remoteCall(() =>
      new SignJWT(input.claims)
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + input.ttlSeconds)
        .setAudience(input.audience)
        .sign(key),
    );
  }).bind(this);
}

class DiscordRouteSigner {
  readonly #keyId: string;
  readonly #privateJwk: JWK;
  #key: Awaited<ReturnType<typeof importJWK>> | null = null;

  constructor(config: TicketSignerConfig) {
    this.#keyId = requiredIdentifier(config.keyId, "Discord route key ID");
    parseJwks(config.publicJwks, this.#keyId);
    this.#privateJwk = parseJwk(config.privateJwk);
  }

  readonly issue = Effect.fn("DiscordRouteSigner.issue")(function* (
    this: DiscordRouteSigner,
    input: { hostId: string; guilds: DiscordRouteGuild[]; now: number },
  ) {
    this.#key ??= yield* remoteCall(() => importJWK(this.#privateJwk, "ES256"));
    const key = this.#key;
    const issuedAt = Math.floor(input.now / 1_000);
    return yield* remoteCall(() =>
      new SignJWT({ hid: input.hostId, guilds: input.guilds })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid: this.#keyId })
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + DISCORD_ROUTE_TTL_SECONDS)
        .setAudience(DISCORD_ROUTE_AUDIENCE)
        .sign(key),
    );
  }).bind(this);
}

function lastBuilt<Input, Value>(
  keyOf: (input: Input) => readonly (string | undefined)[],
  build: (input: Input) => Value,
): (input: Input) => Value {
  let last: { key: readonly (string | undefined)[]; value: Value } | null = null;
  return (input) => {
    const key = keyOf(input);
    if (last?.key.every((part, index) => part === key[index])) return last.value;
    const value = build(input);
    last = { key, value };
    return value;
  };
}

type RouteSignerBindings = Pick<
  WorkerBindings,
  | "REMOTE_TICKET_PUBLIC_JWKS"
  | "SLACK_ROUTE_PRIVATE_JWK"
  | "SLACK_ROUTE_KEY_ID"
  | "DISCORD_ROUTE_PRIVATE_JWK"
  | "DISCORD_ROUTE_KEY_ID"
>;

const sharedRouteSigner = lastBuilt(
  (bindings: RouteSignerBindings) => [
    bindings.SLACK_ROUTE_PRIVATE_JWK,
    bindings.SLACK_ROUTE_KEY_ID,
    bindings.REMOTE_TICKET_PUBLIC_JWKS,
  ],
  (bindings) =>
    bindings.SLACK_ROUTE_PRIVATE_JWK && bindings.SLACK_ROUTE_KEY_ID && bindings.REMOTE_TICKET_PUBLIC_JWKS
      ? new RouteSigner({
          privateJwk: bindings.SLACK_ROUTE_PRIVATE_JWK,
          publicJwks: bindings.REMOTE_TICKET_PUBLIC_JWKS,
          keyId: bindings.SLACK_ROUTE_KEY_ID,
        })
      : null,
);

const sharedDiscordRouteSigner = lastBuilt(
  (bindings: RouteSignerBindings) => [
    bindings.DISCORD_ROUTE_PRIVATE_JWK,
    bindings.DISCORD_ROUTE_KEY_ID,
    bindings.REMOTE_TICKET_PUBLIC_JWKS,
  ],
  (bindings) =>
    bindings.DISCORD_ROUTE_PRIVATE_JWK && bindings.DISCORD_ROUTE_KEY_ID && bindings.REMOTE_TICKET_PUBLIC_JWKS
      ? new DiscordRouteSigner({
          privateJwk: bindings.DISCORD_ROUTE_PRIVATE_JWK,
          publicJwks: bindings.REMOTE_TICKET_PUBLIC_JWKS,
          keyId: bindings.DISCORD_ROUTE_KEY_ID,
        })
      : null,
);

const sharedSignalPlan = lastBuilt(
  (
    bindings: Pick<
      WorkerBindings,
      | "REMOTE_SIGNAL_URL"
      | "REMOTE_SIGNAL_HOMES"
      | "REMOTE_SIGNAL_HOME_LOCATIONS"
      | "REMOTE_SIGNAL_HOME_COUNTRIES"
      | "REMOTE_SIGNAL_SPREAD_HOMES"
      | "REMOTE_SIGNAL_REBALANCE_HOMES"
    >,
  ) => [
    bindings.REMOTE_SIGNAL_URL,
    bindings.REMOTE_SIGNAL_HOMES,
    bindings.REMOTE_SIGNAL_HOME_LOCATIONS,
    bindings.REMOTE_SIGNAL_HOME_COUNTRIES,
    bindings.REMOTE_SIGNAL_SPREAD_HOMES,
    bindings.REMOTE_SIGNAL_REBALANCE_HOMES,
  ],
  remoteSignalPlan,
);

const sharedWebhookUrls = lastBuilt(
  (bindings: Pick<WorkerBindings, "REMOTE_AUTH_WEBHOOK_URL" | "REMOTE_AUTH_WEBHOOK_URLS">) => [
    bindings.REMOTE_AUTH_WEBHOOK_URLS,
    bindings.REMOTE_AUTH_WEBHOOK_URL,
  ],
  remoteAuthWebhookUrls,
);

type LeasedAuthEventRow = RemoteAuthEventRow & { created_at: number };

interface AuthEventLeaseSet {
  readonly ids: string[];
  readonly rows: LeasedAuthEventRow[];
  unleased: boolean;
}

interface AuthEventLeases extends AuthEventLeaseSet {
  readonly host: AuthEventLeaseSet;
}

interface AuthEventWrites {
  readonly database: D1Database;
  readonly outbox: AuthEventOutbox;
}

function emptyAuthEventLeases(): AuthEventLeases {
  return { ids: [], rows: [], unleased: false, host: { ids: [], rows: [], unleased: false } };
}

function authEventWrites(dependencies: {
  readonly database: D1Database;
  readonly hostTruthDatabase: D1Database | null;
}): AuthEventWrites {
  return dependencies.hostTruthDatabase
    ? { database: dependencies.hostTruthDatabase, outbox: "host" }
    : { database: dependencies.database, outbox: "main" };
}

function entitlementReads(dependencies: {
  readonly database: D1Database;
  readonly hosts: D1Database;
  readonly hostTruthDatabase: D1Database | null;
}): EntitlementDatabases {
  return dependencies.hostTruthDatabase
    ? { database: dependencies.database, hosts: primaryD1(dependencies.hostTruthDatabase) }
    : dependencies;
}

function hostTruthPrimary(
  dependencies: { readonly hostTruthDatabase: D1Database | null },
  current: D1Database,
): D1Database {
  return dependencies.hostTruthDatabase ? primaryD1(dependencies.hostTruthDatabase) : current;
}

function hostRowWrites(dependencies: {
  readonly database: D1Database;
  readonly hostTruthDatabase: D1Database | null;
}): D1Database {
  return dependencies.hostTruthDatabase ?? dependencies.database;
}

function hostRowReads(dependencies: { readonly hostTruthDatabase: D1Database | null }): RemoteReads {
  return dependencies.hostTruthDatabase ? "primary" : "request";
}

const requestAuthEventLeases = new AsyncLocalStorage<AuthEventLeases>();

export function withRequestAuthEventLeases<T>(run: () => T): T {
  return requestAuthEventLeases.run(emptyAuthEventLeases(), run);
}

export function inRequestAuthEventLeases(): boolean {
  return requestAuthEventLeases.getStore() !== undefined;
}

const ticketSigners = new Map<string, { config: TicketSignerConfig; signer: RemoteTicketSigner }>();

function sharedTicketSigner(config: TicketSignerConfig): RemoteTicketSigner {
  const cached = ticketSigners.get(config.keyId);
  if (cached && cached.config.privateJwk === config.privateJwk && cached.config.publicJwks === config.publicJwks) {
    return cached.signer;
  }
  const signer = new RemoteTicketSigner(config);
  ticketSigners.set(config.keyId, { config, signer });
  return signer;
}

class RemoteDependencies extends Context.Service<
  RemoteDependencies,
  {
    database: D1Database;
    hosts: D1Database;
    hostTruthDatabase: D1Database | null;
    signer: RemoteTicketSigner;
    routeSigner: RouteSigner | null;
    telegram: TelegramBot | null;
    discordRouteSigner: DiscordRouteSigner | null;
    now: () => number;
    schedule: ((delivery: Effect.Effect<void, RemoteFailure>) => void) | null;
    fetch: RemoteFetch;
    signal: RemoteSignalPlan | null;
    routeCache: SignalRouteCache | null;
    hostedAbsence: HostedAbsenceCache | null;
    webhookUrls: readonly string[];
    webhookSecret: string | null;
    hostState: HostStateStore | null;
    hostLive: HostLiveCloser | null;
    accountLive: AccountLiveStore | null;
    sessionTruth: SessionTruth | null;
    hostTruth: HostTruthStore | null;
    ticketTruth: TicketTruth | null;
    truthSource: HostTruthSourceStore | null;
    membershipTruth: MembershipTruth | null;
    authEventPush: boolean;
    hostListCopy: boolean;
    serverWallets: ServerWalletCache | null;
    tokenOwnerReads: boolean;
    addBackCuts: ReadonlySet<TruthAddBackCut>;
  }
>()("auth-api/RemoteControlPlane/Dependencies") {}

export class RemoteControlPlane {
  readonly #layer: Layer.Layer<RemoteDependencies>;

  readonly #database: D1Database;
  readonly #billing: D1Database;
  readonly #appsHostChanges: boolean;
  readonly #signer: RemoteTicketSigner;
  readonly #ownAuthEvents: AuthEventLeases = emptyAuthEventLeases();
  readonly #hostCredentials: HostCredentialCache;

  constructor(
    bindings: Pick<
      WorkerBindings,
      | "DB"
      | "REMOTE_TICKET_PRIVATE_JWK"
      | "REMOTE_TICKET_PUBLIC_JWKS"
      | "REMOTE_TICKET_KEY_ID"
      | "REMOTE_SIGNAL_URL"
      | "REMOTE_SIGNAL_HOMES"
      | "REMOTE_SIGNAL_HOME_LOCATIONS"
      | "REMOTE_SIGNAL_HOME_COUNTRIES"
      | "REMOTE_SIGNAL_SPREAD_HOMES"
      | "REMOTE_SIGNAL_REBALANCE_HOMES"
      | "REMOTE_AUTH_WEBHOOK_URL"
      | "REMOTE_AUTH_WEBHOOK_URLS"
      | "REMOTE_AUTH_WEBHOOK_SECRET"
      | "SLACK_ROUTE_PRIVATE_JWK"
      | "SLACK_ROUTE_KEY_ID"
      | "DISCORD_ROUTE_PRIVATE_JWK"
      | "DISCORD_ROUTE_KEY_ID"
      | "TELEGRAM_BOT_ID"
      | "TELEGRAM_BOT_USERNAME"
      | "HOST_STATE"
      | "HOST_STATE_MODE"
      | "HOST_TRUTH_MODE"
      | "HOST_TRUTH_SAMPLE"
      | "HOST_TRUTH_SWEEP"
      | "HOST_TRUTH_READ_WAIT_MS"
      | "HOST_TRUTH_SOURCE"
      | "HOST_LIVE_PUSH"
      | "ACCOUNT_LIVE"
      | "SIGNAL_ROUTE_CACHE"
      | "SIGNAL_ROUTE_CACHE_TTL_S"
      | "HOSTED_SERVER_D1_CUTS"
      | "SESSION_TRUTH_MODE"
      | "SESSION_TRUTH_SOURCE"
      | "SESSION_TRUTH_COMPARE_SAMPLE"
      | "SESSION_TRUTH_SWEEP_USERS"
      | "TICKET_TRUTH_MODE"
      | "TICKET_TRUTH_SAMPLE"
      | "TICKET_TRUTH_READ_WAIT_MS"
      | "MEMBERSHIP_TRUTH_MODE"
      | "SESSION_FEED_SHARED"
      | "TRUTH_COUNTERS"
      | "TRUTH_COUNTER_SINK"
      | "TRUTH_LOCAL_CACHE"
      | "TRUTH_LOCAL_CACHE_TTL_S"
      | "AUTH_EVENT_PUSH"
      | "SERVER_WALLET_CACHE"
      | "TOKEN_OWNER_READS"
      | "APPS_DB"
      | "APPS_D1_MODE"
      | "TRUTH_ADD_BACK_CUTS"
      | "HOST_DB"
      | "HOST_D1_MODE"
    >,
    options: {
      fetch?: RemoteFetch;
      now?: () => number;
      schedule?: (delivery: Effect.Effect<void, RemoteFailure>) => void;
      hostCredentials?: HostCredentialCache;
      hostState?: HostStateStore | null;
      hostTruth?: HostTruthStore | null;
      ticketTruth?: TicketTruth | null;
      localTicketAccount?: LocalTicketAccount;
      truthSource?: HostTruthSourceStore | null;
      membershipTruth?: MembershipTruth | null;
      hostTruthDatabase?: D1Database | null;
      sessionTruth?: SessionTruth | null;
    } = {},
  ) {
    if (!bindings.REMOTE_TICKET_PRIVATE_JWK || !bindings.REMOTE_TICKET_PUBLIC_JWKS || !bindings.REMOTE_TICKET_KEY_ID) {
      throw new RemoteControlPlaneError(503, "remote_not_configured", "Remote ticket signing is not configured.");
    }
    this.#database = bindings.DB;
    this.#billing = billingD1(bindings);
    this.#appsHostChanges = appsD1Mode(bindings) !== "off";
    this.#hostCredentials = options.hostCredentials ?? isolateHostCredentials;
    this.#signer = sharedTicketSigner({
      privateJwk: bindings.REMOTE_TICKET_PRIVATE_JWK,
      publicJwks: bindings.REMOTE_TICKET_PUBLIC_JWKS,
      keyId: bindings.REMOTE_TICKET_KEY_ID,
    });
    const routeSigner = sharedRouteSigner(bindings);
    const discordRouteSigner = sharedDiscordRouteSigner(bindings);
    const telegramBotId = bindings.TELEGRAM_BOT_ID?.trim();
    const telegramBotUsername = bindings.TELEGRAM_BOT_USERNAME?.trim();
    const telegram =
      telegramBotId && telegramBotUsername && TELEGRAM_BOT_ID_PATTERN.test(telegramBotId)
        ? { botId: telegramBotId, botUsername: telegramBotUsername }
        : null;
    const webhookUrls = sharedWebhookUrls(bindings);
    const webhookSecret = bindings.REMOTE_AUTH_WEBHOOK_SECRET?.trim() || null;
    const fetcher: RemoteFetch = options.fetch ?? ((input, init) => fetch(input, init));
    const now = options.now ?? Date.now;
    const schedule = options.schedule ?? null;
    const sessions =
      options.sessionTruth !== undefined
        ? options.sessionTruth
        : schedule
          ? sessionTruth(bindings, schedule, now)
          : null;
    const hostTruthDatabase =
      options.hostTruthDatabase === undefined ? hostD1WriteTruth(bindings) : options.hostTruthDatabase;
    const hostTruth = options.hostTruth === undefined ? hostTruthStore(bindings) : options.hostTruth;
    const tickets =
      options.ticketTruth !== undefined
        ? options.ticketTruth
        : schedule && hostTruth && sessions
          ? ticketTruth(bindings, {
              schedule,
              repairHost: (hostId) => schedule(Effect.suspend(() => hostTruth.sync([hostId], now(), false))),
              repairUser: (userId) => schedule(sessions.changedNow([userId], now())),
              localAccount: options.localTicketAccount,
            })
          : null;
    const truthSource =
      options.truthSource !== undefined
        ? options.truthSource
        : hostTruth && tickets
          ? hostTruthSourceStore(bindings, {
              repair: (hostId, at) => hostTruth.sync([hostId], at, true),
              schedule,
            })
          : null;
    const memberships =
      options.membershipTruth !== undefined
        ? options.membershipTruth
        : hostTruth
          ? membershipTruth(bindings, { repair: (hostId, at) => hostTruth.sync([hostId], at, true), schedule })
          : null;
    this.#layer = Layer.succeed(RemoteDependencies, {
      database: this.#database,
      hosts: hostTruthDatabase ?? hostD1(bindings),
      hostTruthDatabase,
      signer: this.#signer,
      routeSigner,
      discordRouteSigner,
      telegram,
      now,
      schedule,
      fetch: fetcher,
      signal: sharedSignalPlan(bindings),
      routeCache: signalRouteCache(bindings),
      hostedAbsence: hostedAbsenceCache(bindings),
      webhookUrls,
      webhookSecret,
      hostState:
        options.hostState === undefined
          ? hostStateStore(bindings.HOST_STATE, bindings.HOST_STATE_MODE)
          : options.hostState,
      hostLive: hostLiveCloser(bindings),
      accountLive: accountLiveStore(bindings),
      sessionTruth: sessions,
      hostTruth,
      ticketTruth: tickets,
      truthSource,
      membershipTruth: memberships,
      authEventPush: authEventPushMode(bindings) === "on",
      hostListCopy: hostListCopyOn(bindings),
      serverWallets: serverWalletCache(bindings),
      tokenOwnerReads: tokenOwnerReadsOn(bindings),
      addBackCuts: truthAddBackCuts(bindings),
    });
  }

  publicJwks(): RemotePublicJwks {
    return this.#signer.publicJwks();
  }

  issueGoogleAppsReceipt(input: { hostId: string; month: string; paid: number; now: number }) {
    return this.#signer.issueGoogleAppsReceipt(input);
  }

  readonly registerHost = Effect.fn("RemoteControlPlane.registerHost")(
    function* (
      this: RemoteControlPlane,
      user: AuthUser,
      input: {
        hostId: string;
        name: string;
        ownerMembershipId: string;
        devicePublicKey?: string | null | undefined;
        rotateCredential?: boolean | undefined;
        machineToken?: string | undefined;
        automatic?: boolean | undefined;
      },
    ) {
      const dependencies = yield* RemoteDependencies;
      const hostId = yield* remoteValidate(() => requiredIdentifier(input.hostId, "host ID"));
      const name = yield* remoteValidate(() => requiredText(input.name, 120, "host name"));
      const ownerMembershipId = yield* remoteValidate(() =>
        requiredIdentifier(input.ownerMembershipId, "owner membership ID"),
      );
      const hostReads: RemoteReads = dependencies.hostTruthDatabase ? "primary" : "request";
      const read = dependencies.addBackCuts.has("register")
        ? registerRead(
            yield* remoteCall(() =>
              hostTruthPrimary(dependencies, dependencies.database)
                .prepare(REGISTER_READ_SQL)
                .bind(hostId, user.id)
                .first<RegisterReadRow>(),
            ),
            hostId,
            user.id,
          )
        : null;
      const existing = read ? read.host : yield* this.#host(hostId, hostReads);
      if (existing && existing.owner_user_id !== user.id) {
        return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
      }
      if (input.automatic && existing && !existing.machine_token_hash) {
        const ownerMembership = read
          ? read.membership?.status === "active"
          : yield* remoteCall(() =>
              hostTruthPrimary(dependencies, dependencies.database)
                .prepare(
                  "SELECT 1 FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active' LIMIT 1",
                )
                .bind(hostId, user.id)
                .first(),
            );
        if (!ownerMembership)
          return yield* new RemoteControlPlaneError(409, "host_removed", sourceText("error.remote.hostRemoved"));
      }
      if (read) yield* this.#requireReadReservation(hostId, user.id, read.reservation);
      else yield* this.#requireHostReservation(hostId, user.id);
      const keepsOwner =
        read !== null && existing !== null && read.membership?.role === "owner" && read.membership.status === "active";
      const now = dependencies.now();
      const devicePublicKey = input.devicePublicKey ?? null;
      const providedMachineToken = input.machineToken;
      const providedMachineTokenHash = providedMachineToken
        ? yield* sha256(providedMachineToken).pipe(
            Effect.mapError((error) =>
              error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}),
            ),
          )
        : null;
      const rotateCredential =
        !existing?.machine_token_hash ||
        input.rotateCredential !== false ||
        existing.device_public_key !== devicePublicKey ||
        existing.machine_token_hash !== providedMachineTokenHash ||
        LEGACY_SHA256_HEX_PATTERN.test(existing.machine_token_hash ?? "");
      if (!rotateCredential && existing) {
        const hostWrites = dependencies.hostTruthDatabase ?? dependencies.database;
        const current = read
          ? read.membership
          : yield* remoteCall(() =>
              hostTruthPrimary(dependencies, dependencies.database)
                .prepare(
                  `SELECT membership_id, host_id, user_id, role, status
             FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1`,
                )
                .bind(hostId, user.id)
                .first<RemoteMembershipRow>(),
            );
        const writes = [
          ...(existing.name === name
            ? []
            : [
                hostWrites
                  .prepare(
                    `UPDATE remote_hosts SET name = ?, device_public_key = ?, updated_at = ?
                 WHERE host_id = ? AND owner_user_id = ?`,
                  )
                  .bind(name, devicePublicKey, now, hostId, user.id),
              ]),
          ...(current?.role === "owner" && current.status === "active"
            ? []
            : [
                hostWrites
                  .prepare(
                    `INSERT INTO remote_memberships(
                   membership_id, host_id, user_id, role, status, created_at, updated_at
                 )
                 SELECT ?, host_id, ?, 'owner', 'active', ?, ?
                 FROM remote_hosts WHERE host_id = ? AND owner_user_id = ?
                 ON CONFLICT(host_id, user_id) DO UPDATE SET
                   role = 'owner', status = 'active', updated_at = excluded.updated_at`,
                  )
                  .bind(ownerMembershipId, user.id, now, now, hostId, user.id),
              ]),
        ];
        if (writes.length === 0 && current) {
          return {
            hostId,
            name,
            membershipId: current.membership_id,
            authEpoch: existing.auth_epoch,
            machineToken: null,
          };
        }
        const metadata = yield* ownerMembershipWrite(() => hostWrites.batch(writes)).pipe(
          Effect.tapError((error) => this.#countOwnerMembershipConflict(error, ownerMembershipId, user.id, now)),
        );
        yield* this.#hostChanged(hostId);
        if (metadata.some((result) => !d1Wrote(result))) {
          return yield* new RemoteControlPlaneError(
            403,
            "host_owner_mismatch",
            "This host belongs to another account.",
          );
        }
        const membership = yield* this.#requireRole(hostId, user.id, ["owner"], "written");
        return {
          hostId,
          name,
          membershipId: membership.membership_id,
          authEpoch: existing.auth_epoch,
          machineToken: null,
        };
      }
      const machineToken = randomToken();
      const machineTokenHash = yield* sha256(machineToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const membershipId = ownerMembershipId;
      const returnsEvent = dependencies.addBackCuts.has("claim");
      const writes = authEventWrites(dependencies);
      const batch = yield* ownerMembershipWrite(() =>
        writes.database.batch<LeasedAuthEventRow>([
          writes.database
            .prepare(
              `DELETE FROM remote_host_key_handovers WHERE host_id = ? AND EXISTS(
             SELECT 1 FROM remote_hosts
             WHERE host_id = ? AND owner_user_id = ? AND device_public_key IS NOT ?
           )`,
            )
            .bind(hostId, hostId, user.id, devicePublicKey),
          writes.database
            .prepare(
              `INSERT INTO remote_hosts(
             host_id, owner_user_id, name, device_public_key, machine_token_hash, auth_epoch, created_at, updated_at
           ) ${keepsOwner ? `SELECT ?, ?, ?, ?, ?, 1, ?, ? WHERE ${ACTIVE_OWNER_SQL}` : "VALUES (?, ?, ?, ?, ?, 1, ?, ?)"}
           ON CONFLICT(host_id) DO UPDATE SET
             name = excluded.name,
             device_public_key = excluded.device_public_key,
             machine_token_hash = excluded.machine_token_hash,
             auth_epoch = remote_hosts.auth_epoch + 1,
             updated_at = excluded.updated_at
           WHERE remote_hosts.owner_user_id = excluded.owner_user_id`,
            )
            .bind(
              hostId,
              user.id,
              name,
              devicePublicKey,
              machineTokenHash,
              now,
              now,
              ...(keepsOwner ? [hostId, user.id] : []),
            ),
          ...(keepsOwner
            ? []
            : [
                writes.database
                  .prepare(
                    `INSERT INTO remote_memberships(
             membership_id, host_id, user_id, role, status, created_at, updated_at
           )
           SELECT ?, host_id, ?, 'owner', 'active', ?, ?
           FROM remote_hosts WHERE host_id = ? AND owner_user_id = ?
           ON CONFLICT(host_id, user_id) DO UPDATE SET
             role = 'owner', status = 'active', updated_at = excluded.updated_at
           WHERE remote_memberships.role != 'owner' OR remote_memberships.status != 'active'`,
                  )
                  .bind(membershipId, user.id, now, now, hostId, user.id),
              ]),
          this.#authEpochEventStatement(hostId, now, user.id, undefined, returnsEvent, writes),
          ...(existing?.machine_token_hash
            ? []
            : [this.#authEventStatement({ type: "account-servers-changed", userId: user.id }, now, undefined, writes)]),
        ]),
      ).pipe(Effect.tapError((error) => this.#countOwnerMembershipConflict(error, membershipId, user.id, now)));
      const hostWrite = batch[1];
      const events = batch.slice(keepsOwner ? 2 : 3);
      const returned = returnsEvent ? (events[0]?.results ?? []) : [];
      this.#authEventLeases(writes.outbox).rows.push(...returned);
      this.#hostCredentials.forget(hostId);
      yield* this.#hostChanged(hostId);
      yield* this.#closeHostSockets(hostId, machineTokenHash);
      const eventWrites = events.map((result) => result?.meta.changes ?? 0);
      if (returnsEvent) eventWrites[0] = returned.length;
      if (!d1Wrote(hostWrite) || eventWrites.some((changes) => changes !== 1)) {
        return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
      }
      yield* this.#flushAuthEvents();
      const readBack = read ? yield* this.#registeredOwner(hostId, user.id) : null;
      const registered = readBack ? readBack.host : yield* this.#host(hostId, hostReads);
      if (!registered || registered.owner_user_id !== user.id || registered.machine_token_hash !== machineTokenHash) {
        return yield* new RemoteControlPlaneError(
          409,
          "host_registration_superseded",
          "A newer host registration replaced this one.",
        );
      }
      const ownerMembership = readBack
        ? yield* remoteValidate(() => this.#assertRole(readBack.membership, ["owner"]))
        : yield* this.#requireRole(hostId, user.id, ["owner"], "written");
      return {
        hostId,
        name,
        membershipId: ownerMembership.membership_id,
        authEpoch: registered.auth_epoch,
        machineToken,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly revokeHostCredential = Effect.fn("RemoteControlPlane.revokeHostCredential")(
    function* (this: RemoteControlPlane, user: AuthUser, input: { hostId: string; machineToken: string }) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const hostId = yield* remoteValidate(() => requiredIdentifier(input.hostId, "host ID"));
      const host = yield* this.authenticateHost(hostId, input.machineToken);
      if (host.owner_user_id !== user.id) {
        return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
      }
      const now = dependencies.now();
      yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              `UPDATE remote_hosts SET machine_token_hash = NULL, auth_epoch = auth_epoch + 1, updated_at = ?
               WHERE host_id = ? AND owner_user_id = ? AND machine_token_hash = ?`,
            )
            .bind(now, hostId, user.id, host.machine_token_hash),
          this.#authEpochEventStatement(
            hostId,
            now,
            user.id,
            { sql: "machine_token_hash IS NULL", binds: [] },
            undefined,
            writes,
          ),
        ]),
      );
      this.#hostCredentials.forget(hostId);
      yield* this.#hostChanged(hostId);
      yield* this.#closeHostSockets(hostId, null);
      yield* this.#flushAuthEvents([hostId]);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly handOverHostKey = Effect.fn("RemoteControlPlane.handOverHostKey")(
    function* (
      this: RemoteControlPlane,
      user: AuthUser,
      input: { hostId: string; machineToken: string; handover: HostKeyHandover },
    ): Effect.fn.Return<{ keyHandovers: HostKeyHandover[] }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const hostId = yield* remoteValidate(() => requiredIdentifier(input.hostId, "host ID"));
      const { handover } = input;
      if (handover.hostId !== hostId || handover.publicKey === handover.previousPublicKey) {
        return yield* invalid("host key handover");
      }
      const host = yield* this.authenticateHost(hostId, input.machineToken);
      if (host.owner_user_id !== user.id) {
        return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
      }
      yield* this.#requireHostReservation(hostId, user.id);
      const statement = new TextEncoder().encode(hostKeyHandoverStatement(handover));
      const signed = yield* Effect.all([
        verifyEd25519(handover.previousPublicKey, handover.previousSignature, statement),
        verifyEd25519(handover.publicKey, handover.signature, statement),
      ]);
      if (!signed.every(Boolean)) return yield* invalid("host key handover");

      const handovers = hostTruthPrimary(dependencies, dependencies.database);
      if (host.device_public_key === handover.publicKey) {
        if (yield* this.#handoverStored(handovers, handover))
          return { keyHandovers: yield* this.#keyHandovers(handovers, hostId) };
        return yield* handoverConflict();
      }
      if (host.device_public_key !== handover.previousPublicKey) return yield* handoverConflict();

      const now = dependencies.now();
      const handoverId = crypto.randomUUID();
      const stored = `EXISTS(SELECT 1 FROM remote_host_key_handovers WHERE handover_id = ?)`;
      const hostWrites = hostRowWrites(dependencies);
      const [inserted, updated] = yield* remoteCall(() =>
        hostWrites.batch([
          hostWrites
            .prepare(
              `INSERT INTO remote_host_key_handovers(
             handover_id, host_id, issued_at, previous_public_key, public_key, previous_signature, signature, created_at
           )
           SELECT ?, host_id, ?, ?, ?, ?, ?, ?
           FROM remote_hosts
           WHERE host_id = ? AND owner_user_id = ? AND machine_token_hash = ? AND device_public_key = ?
             AND NOT EXISTS(SELECT 1 FROM remote_host_key_handovers WHERE host_id = ? AND issued_at >= ?)
           ON CONFLICT DO NOTHING`,
            )
            .bind(
              handoverId,
              handover.issuedAt,
              handover.previousPublicKey,
              handover.publicKey,
              handover.previousSignature,
              handover.signature,
              now,
              hostId,
              user.id,
              host.machine_token_hash,
              handover.previousPublicKey,
              hostId,
              handover.issuedAt,
            ),
          hostWrites
            .prepare(
              `UPDATE remote_hosts SET device_public_key = ?, updated_at = ?
             WHERE host_id = ? AND device_public_key = ? AND ${stored}`,
            )
            .bind(handover.publicKey, now, hostId, handover.previousPublicKey, handoverId),
          hostWrites
            .prepare(
              `UPDATE mobile_connect_links SET revoked_at = ? WHERE host_id = ? AND revoked_at IS NULL AND ${stored}`,
            )
            .bind(now, hostId, handoverId),
          hostWrites
            .prepare(
              `DELETE FROM remote_host_key_handovers
             WHERE host_id = ? AND handover_id NOT IN (
               SELECT handover_id FROM remote_host_key_handovers WHERE host_id = ?
               ORDER BY issued_at DESC LIMIT ?
             )`,
            )
            .bind(hostId, hostId, HOST_KEY_HANDOVER_LIMIT),
        ]),
      );
      yield* this.#hostChanged(hostId);
      if (!d1Wrote(inserted) || !d1Wrote(updated)) {
        const current = yield* this.#host(hostId, hostRowReads(dependencies));
        if (current?.device_public_key === handover.publicKey && (yield* this.#handoverStored(handovers, handover))) {
          return { keyHandovers: yield* this.#keyHandovers(handovers, hostId) };
        }
        return yield* handoverConflict();
      }
      return { keyHandovers: yield* this.#keyHandovers(handovers, hostId) };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listHosts = Effect.fn("RemoteControlPlane.listHosts")(
    function* (this: RemoteControlPlane, userId: string) {
      const dependencies = yield* RemoteDependencies;
      if (dependencies.hostState?.mode === "read") {
        return listedHosts(yield* this.#copiedHostList(userId), dependencies.now());
      }
      const replica = yield* memberHostRows(listedHostDatabases(dependencies, "replica"), userId);
      const rows =
        replica.length > 0 || dependencies.hostTruthDatabase || replicaShowsClientWrites(dependencies.database)
          ? replica
          : yield* memberHostRows(listedHostDatabases(dependencies, "primary"), userId);
      return listedHosts(rows, dependencies.now());
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listHostsWithTransfers = Effect.fn("RemoteControlPlane.listHostsWithTransfers")(
    function* (this: RemoteControlPlane, user: AuthUser) {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      if (dependencies.hostState?.mode === "read") {
        const copied = yield* hostsWithIncomingTransfers<CopiedHostRow>(dependencies, COPIED_HOSTS_SQL, user, now);
        return {
          hosts: listedHosts(yield* this.#withCopiedListings(copied.hosts), now),
          pendingIncomingTransfers: copied.transfers,
        };
      }
      const replica = yield* hostsWithIncomingTransfers<ListedHostSourceRow>(
        listedHostDatabases(dependencies, "replica"),
        LISTED_HOSTS_SQL,
        user,
        now,
      );
      const hosts =
        replica.hosts.length > 0 || dependencies.hostTruthDatabase || replicaShowsClientWrites(dependencies.database)
          ? yield* withHostListings(replicaD1(dependencies.database), replica.hosts)
          : yield* memberHostRows(listedHostDatabases(dependencies, "primary"), user.id);
      return {
        hosts: listedHosts(hosts, now),
        pendingIncomingTransfers: replica.transfers,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #countOwnerMembershipConflict = Effect.fn("RemoteControlPlane.countOwnerMembershipConflict")(function* (
    this: RemoteControlPlane,
    error: RemoteFailure,
    membershipId: string,
    userId: string,
    now: number,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    if (!(error instanceof RemoteControlPlaneError) || error.code !== OWNER_MEMBERSHIP_CONFLICT) return;
    const dependencies = yield* RemoteDependencies;
    const holder = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare("SELECT user_id FROM remote_memberships WHERE membership_id = ?")
        .bind(membershipId)
        .first<{ user_id: string }>(),
    ).pipe(Effect.catch(() => Effect.succeed(undefined)));
    const kind =
      holder === undefined
        ? "failed"
        : holder === null
          ? "gone"
          : holder.user_id === userId
            ? "same_user"
            : "other_user";
    dependencies.ticketTruth?.count(`register.membership_conflict.${kind}`, now);
  });

  readonly #copiedHostList = Effect.fn("RemoteControlPlane.copiedHostList")(function* (
    this: RemoteControlPlane,
    userId: string,
  ): Effect.fn.Return<ListedHostRow[], RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const result = yield* remoteCall(() =>
      dependencies.hosts.prepare(COPIED_HOSTS_SQL).bind(userId).all<CopiedHostRow>(),
    );
    return yield* this.#withCopiedListings(result.results ?? []);
  });

  readonly #withCopiedListings = Effect.fn("RemoteControlPlane.withCopiedListings")(function* (
    this: RemoteControlPlane,
    rows: readonly CopiedHostRow[],
  ): Effect.fn.Return<ListedHostRow[], RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (rows.length === 0) return [];
    const now = dependencies.now();
    const requests = new Map(
      rows.map((row) => [row.host_id, { credential: false, sessions: [], listing: true } satisfies HostCopyRequest]),
    );
    const copies = yield* this.#hostCopies(requests, now);
    const listings = copies?.listings ?? new Map<string, HostStateListing>();
    const missing = rows.filter((row) => !listings.has(row.host_id)).map((row) => row.host_id);
    const read = missing.length === 0 ? [] : yield* this.#hostListings(missing);
    for (const listing of read) listings.set(listing.host_id, listing);
    return rows.flatMap((row) => {
      const listing = listings.get(row.host_id);
      return listing
        ? [
            {
              ...row,
              key_handovers: listing.key_handovers,
              owner_licenses: listing.owner_licenses,
              custom_member_limit: listing.custom_member_limit,
              server_entitlements: listing.server_entitlements,
            },
          ]
        : [];
    });
  });

  readonly #hostListings = Effect.fn("RemoteControlPlane.hostListings")(function* (
    this: RemoteControlPlane,
    hostIds: readonly string[],
  ): Effect.fn.Return<HostListingRow[], RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const result = yield* remoteCall(() =>
      readsFrom(dependencies.hosts, "primary")
        .prepare(HOST_COPY_LISTINGS_SQL)
        .bind(JSON.stringify(hostIds))
        .all<HostListingSource>(),
    );
    const sources = result.results ?? [];
    const payments = yield* hostPaymentRows(readsFrom(dependencies.database, "primary"), sources);
    return sources.map((source) => ({ host_id: source.host_id, ...hostStateListing(source, payments) }));
  });

  readonly createInvite = Effect.fn("RemoteControlPlane.createInvite")(
    function* (
      this: RemoteControlPlane,
      user: AuthUser,
      input: {
        hostId: string;
        role: Exclude<RemoteMemberRole, "owner">;
        email?: string | null | undefined;
        expiresInSeconds?: number | undefined;
        permanent?: boolean | undefined;
      },
    ) {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(input.hostId, user.id, ["owner", "admin"]);
      if (input.role !== "admin" && input.role !== "member") return yield* invalid("invite role");
      const permanent = input.permanent ?? false;
      if (permanent && input.email?.trim()) return yield* invalid("permanent invite email");
      if (permanent && input.expiresInSeconds !== undefined) return yield* invalid("permanent invite lifetime");
      const now = dependencies.now();
      const ttl = input.expiresInSeconds ?? 7 * 24 * 60 * 60;
      if (!permanent && (!Number.isSafeInteger(ttl) || ttl < 300 || ttl > 30 * 24 * 60 * 60)) {
        return yield* invalid("invite lifetime");
      }
      const email = input.email?.trim().toLowerCase() || null;
      const inviteId = crypto.randomUUID();
      const token = randomToken();
      const tokenHash = yield* sha256(token).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const expiresAt = permanent ? PERSISTENT_SESSION_EXPIRES_AT : now + ttl * 1_000;
      const hostWrites = hostRowWrites(dependencies);
      if (permanent) {
        const created = yield* remoteCall(() =>
          hostWrites
            .prepare(
              `INSERT INTO remote_invites(
             invite_id, host_id, token_hash, email, role, created_by_user_id, expires_at, created_at,
             max_uses, use_count
           )
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0
           WHERE (
             SELECT COUNT(*) FROM remote_invites
             WHERE host_id = ? AND max_uses IS NULL AND revoked_at IS NULL
           ) < ?`,
            )
            .bind(
              inviteId,
              input.hostId,
              tokenHash,
              email,
              input.role,
              user.id,
              expiresAt,
              now,
              input.hostId,
              MAX_PERMANENT_INVITES_PER_HOST,
            )
            .run(),
        );
        if (!d1Wrote(created)) {
          return yield* new RemoteControlPlaneError(
            429,
            "invite_limit_reached",
            "Revoke a permanent invitation link before creating another one.",
          );
        }
        return { inviteId, token, expiresAt, permanent, useCount: 0 };
      }
      const created = yield* remoteCall(() =>
        hostWrites
          .prepare(
            `INSERT INTO remote_invites(
           invite_id, host_id, token_hash, email, role, created_by_user_id, expires_at, created_at,
           max_uses, use_count
         )
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, 1, 0
         WHERE (
           SELECT COUNT(*) FROM remote_invites
           WHERE host_id = ? AND max_uses IS NOT NULL
             AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?
         ) < ?`,
          )
          .bind(
            inviteId,
            input.hostId,
            tokenHash,
            email,
            input.role,
            user.id,
            expiresAt,
            now,
            input.hostId,
            now,
            MAX_OUTSTANDING_INVITES_PER_HOST,
          )
          .run(),
      );
      if (!d1Wrote(created)) {
        return yield* new RemoteControlPlaneError(
          429,
          "invite_limit_reached",
          "Revoke or use an active invitation before creating another one.",
        );
      }
      return { inviteId, token, expiresAt, permanent, useCount: 0 };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listInvites = Effect.fn("RemoteControlPlane.listInvites")(
    function* (this: RemoteControlPlane, userId: string, hostId: string) {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(hostId, userId, ["owner", "admin"], "replica");
      const result = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT invite_id, email, role, expires_at, used_at, revoked_at, max_uses, use_count
         FROM remote_invites WHERE host_id = ? ORDER BY created_at DESC`,
          )
          .bind(hostId)
          .all<{
            invite_id: string;
            email: string | null;
            role: "admin" | "member";
            expires_at: number;
            used_at: number | null;
            revoked_at: number | null;
            max_uses: number | null;
            use_count: number;
          }>(),
      );
      return (result.results ?? []).map((invite) => {
        const permanent = invite.max_uses === null;
        return {
          inviteId: invite.invite_id,
          email: invite.email,
          role: invite.role,
          expiresAt: invite.expires_at,
          usedAt: permanent ? null : invite.used_at,
          revokedAt: invite.revoked_at,
          permanent,
          useCount: invite.use_count ?? 0,
        };
      });
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listMembers = Effect.fn("RemoteControlPlane.listMembers")(
    function* (this: RemoteControlPlane, userId: string, hostId: string) {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(hostId, userId, ["owner", "admin", "member"], "replica");
      const memberships = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT m.membership_id, m.user_id, m.role, m.status, m.created_at
         FROM remote_memberships m
         WHERE m.host_id = ?
         ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created_at`,
          )
          .bind(hostId)
          .all<{
            membership_id: string;
            user_id: string;
            role: RemoteMemberRole;
            status: "active" | "revoked";
            created_at: number;
          }>(),
      );
      const rows = memberships.results ?? [];
      const accounts =
        rows.length === 0
          ? []
          : ((yield* remoteCall(() =>
              dependencies.database
                .prepare(
                  "SELECT id, email, name, avatar_url, chat_color FROM users WHERE id IN (SELECT value FROM json_each(?))",
                )
                .bind(JSON.stringify([...new Set(rows.map((row) => row.user_id))]))
                .all<{
                  id: string;
                  email: string;
                  name: string | null;
                  avatar_url: string | null;
                  chat_color: string | null;
                }>(),
            )).results ?? []);
      const byId = new Map(accounts.map((account) => [account.id, account]));
      const members = rows.flatMap((membership) => {
        const account = byId.get(membership.user_id);
        return account ? [{ ...membership, ...account }] : [];
      });
      return members.map((member) => ({
        membershipId: member.membership_id,
        role: member.role,
        status: member.status,
        createdAt: member.created_at,
        email: member.email,
        name: member.name,
        avatarUrl: member.avatar_url,
        chatColor: isAvatarColor(member.chat_color) ? member.chat_color : null,
      }));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly hostAsset = Effect.fn("RemoteControlPlane.hostAsset")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      hostId: string,
    ): Effect.fn.Return<{ logoKey: string | null }, RemoteFailure, RemoteDependencies> {
      yield* this.#requireRole(hostId, userId, ["owner", "admin", "member"], "replica");
      const host = yield* this.#host(hostId);
      if (!host) return yield* new RemoteControlPlaneError(404, "host_not_found", "The remote host does not exist.");
      return { logoKey: host.logo_key };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly assertHostOwner = Effect.fn("RemoteControlPlane.assertHostOwner")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      hostId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      yield* this.#requireRole(hostId, userId, ["owner"]);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly setHostLogo = Effect.fn("RemoteControlPlane.setHostLogo")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      hostId: string,
      logoKey: string | null,
    ): Effect.fn.Return<string | null, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(hostId, userId, ["owner"]);
      const host = yield* this.#host(hostId, hostRowReads(dependencies));
      if (!host) return yield* new RemoteControlPlaneError(404, "host_not_found", "The remote host does not exist.");
      yield* remoteCall(() =>
        hostRowWrites(dependencies)
          .prepare("UPDATE remote_hosts SET logo_key = ?, updated_at = ? WHERE host_id = ?")
          .bind(logoKey, dependencies.now(), hostId)
          .run(),
      );
      yield* this.#hostChanged(hostId, false, "all", "notified-by-caller");
      yield* this.#hostPictureChanged(hostId);
      return host.logo_key;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly setHostAppearance = Effect.fn("RemoteControlPlane.setHostAppearance")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      hostId: string,
      value: unknown,
    ): Effect.fn.Return<ServerAppearance | null, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(hostId, userId, ["owner"]);
      const host = yield* this.#host(hostId, hostRowReads(dependencies));
      if (!host) return yield* new RemoteControlPlaneError(404, "host_not_found", "The remote host does not exist.");
      const appearance = yield* remoteValidate(() => {
        if (value === null) return null;
        const parsed = serverAppearanceOrNull(value);
        if (!parsed) throw invalid("server appearance");
        return parsed;
      });
      yield* remoteCall(() =>
        hostRowWrites(dependencies)
          .prepare(
            "UPDATE remote_hosts SET appearance_shape = ?, appearance_color = ?, updated_at = ? WHERE host_id = ?",
          )
          .bind(appearance?.shape ?? null, appearance?.color ?? null, dependencies.now(), hostId)
          .run(),
      );
      yield* this.#hostPictureChanged(hostId);
      return appearance;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly previewInvite = Effect.fn("RemoteControlPlane.previewInvite")(
    function* (this: RemoteControlPlane, token: string) {
      const dependencies = yield* RemoteDependencies;
      const validToken = yield* remoteValidate(() => requiredText(token, 512, "invite token"));
      const tokenHash = yield* sha256(validToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const now = dependencies.now();
      const invite = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT i.invite_id, i.host_id, i.email, i.role, i.expires_at, i.used_at, i.revoked_at,
                i.max_uses, i.use_count, h.name, h.device_public_key
         FROM remote_invites i JOIN remote_hosts h ON h.host_id = i.host_id
         WHERE i.token_hash = ? LIMIT 1`,
          )
          .bind(tokenHash)
          .first<RemoteInviteRow & { name: string; device_public_key: string | null }>(),
      );
      if (!invite || invite.revoked_at || invite.expires_at <= now || (invite.used_at && invite.max_uses !== null)) {
        return yield* new RemoteControlPlaneError(404, "invite_invalid", "The invitation is invalid or expired.");
      }
      return {
        inviteId: invite.invite_id,
        hostId: invite.host_id,
        hostName: invite.name,
        role: invite.role,
        expiresAt: invite.expires_at,
        emailBound: Boolean(invite.email),
        permanent: invite.max_uses === null,
        devicePublicKey: invite.device_public_key,
        keyHandovers: yield* this.#keyHandovers(dependencies.hosts, invite.host_id),
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly emailableInvite = Effect.fn("RemoteControlPlane.emailableInvite")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      input: { hostId: string; token: string; email: string; role: Exclude<RemoteMemberRole, "owner"> },
    ) {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(input.hostId, userId, ["owner", "admin"]);
      const validToken = yield* remoteValidate(() => requiredText(input.token, 512, "invite token"));
      const tokenHash = yield* sha256(validToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const invite = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT i.invite_id, i.host_id, i.email, i.role, i.expires_at, i.used_at, i.revoked_at,
                i.max_uses, i.use_count, h.name
         FROM remote_invites i JOIN remote_hosts h ON h.host_id = i.host_id
         WHERE i.token_hash = ? AND i.host_id = ? LIMIT 1`,
          )
          .bind(tokenHash, input.hostId)
          .first<RemoteInviteRow & { name: string }>(),
      );
      if (
        !invite ||
        invite.revoked_at ||
        invite.expires_at <= dependencies.now() ||
        invite.used_at ||
        invite.max_uses === null ||
        invite.email !== input.email ||
        invite.role !== input.role
      ) {
        return yield* new RemoteControlPlaneError(404, "invite_invalid", "The invitation is invalid or expired.");
      }
      return { hostName: invite.name };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly acceptInvite = Effect.fn("RemoteControlPlane.acceptInvite")(
    function* (this: RemoteControlPlane, user: AuthUser, token: string) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      const validToken = yield* remoteValidate(() => requiredText(token, 512, "invite token"));
      const tokenHash = yield* sha256(validToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const invite = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare(
            `SELECT invite_id, host_id, email, role, expires_at, used_at, revoked_at, max_uses, use_count
         FROM remote_invites WHERE token_hash = ? LIMIT 1`,
          )
          .bind(tokenHash)
          .first<RemoteInviteRow>(),
      );
      const permanent = invite?.max_uses === null;
      if (!invite || invite.revoked_at || invite.expires_at <= now || (!permanent && invite.used_at)) {
        return yield* new RemoteControlPlaneError(404, "invite_invalid", "The invitation is invalid or expired.");
      }
      if (invite.email && invite.email !== user.email.trim().toLowerCase()) {
        return yield* new RemoteControlPlaneError(
          403,
          "invite_email_mismatch",
          "The invitation is for another account.",
        );
      }
      const existingMembership = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare(
            "SELECT membership_id, role, status FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1",
          )
          .bind(invite.host_id, user.id)
          .first<Pick<RemoteMembershipRow, "membership_id" | "role" | "status">>(),
      );
      if (existingMembership?.role === "owner") {
        return yield* new RemoteControlPlaneError(
          409,
          "owner_membership_protected",
          "The owner cannot accept a member invitation.",
        );
      }
      const granted = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare(`SELECT 1 AS granted FROM remote_invites WHERE invite_id = ? AND ${INVITE_STILL_GRANTED_SQL}`)
          .bind(invite.invite_id, user.id)
          .first<{ granted: number }>(),
      );
      if (!granted) {
        return yield* new RemoteControlPlaneError(404, "invite_invalid", "The invitation is invalid or expired.");
      }
      if (existingMembership?.status === "active") {
        return {
          hostId: invite.host_id,
          membershipId: existingMembership.membership_id,
          role: existingMembership.role,
        };
      }
      const memberSeat = yield* this.#memberSeat(invite.host_id, user.id);
      yield* this.#requireMemberSeat(memberSeat);
      const membershipId = crypto.randomUUID();
      const seat = memberSeat.binds;
      const joinedId = existingMembership?.membership_id ?? membershipId;
      const joinedNow = [invite.host_id, user.id, joinedId, now] as const;
      const accepted = yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              permanent
                ? `INSERT INTO remote_memberships(
                 membership_id, host_id, user_id, role, status, created_at, updated_at
               ) SELECT ?, ?, ?, ?, 'active', ?, ?
                 FROM remote_invites
                WHERE invite_id = ? AND revoked_at IS NULL AND expires_at > ? AND ${memberSeat.sql}
                  AND ${INVITE_STILL_GRANTED_SQL}
               ON CONFLICT(host_id, user_id) DO UPDATE SET
                 role = excluded.role, status = 'active', updated_at = excluded.updated_at, removed_at = NULL, hidden_at = NULL
                WHERE remote_memberships.status = 'revoked' AND remote_memberships.role <> 'owner'`
                : `INSERT INTO remote_memberships(
                 membership_id, host_id, user_id, role, status, created_at, updated_at
               ) SELECT ?, ?, ?, ?, 'active', ?, ?
                 FROM remote_invites
                WHERE invite_id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?
                  AND ${memberSeat.sql} AND ${INVITE_STILL_GRANTED_SQL}
               ON CONFLICT(host_id, user_id) DO UPDATE SET
                 role = excluded.role, status = 'active', updated_at = excluded.updated_at, removed_at = NULL, hidden_at = NULL
                WHERE remote_memberships.status = 'revoked' AND remote_memberships.role <> 'owner'`,
            )
            .bind(
              membershipId,
              invite.host_id,
              user.id,
              invite.role,
              now,
              now,
              invite.invite_id,
              now,
              ...seat,
              user.id,
            ),
          permanent
            ? writes.database
                .prepare(
                  `UPDATE remote_invites SET use_count = use_count + 1
                WHERE invite_id = ? AND revoked_at IS NULL AND expires_at > ? AND ${memberSeat.sql}
                  AND ${INVITE_STILL_GRANTED_SQL} AND ${JOINED_NOW_SQL}`,
                )
                .bind(invite.invite_id, now, ...seat, user.id, ...joinedNow)
            : writes.database
                .prepare(
                  `UPDATE remote_invites SET used_at = ?
                WHERE invite_id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?
                  AND ${memberSeat.sql} AND ${INVITE_STILL_GRANTED_SQL} AND ${JOINED_NOW_SQL}`,
                )
                .bind(now, invite.invite_id, now, ...seat, user.id, ...joinedNow),
          writes.database
            .prepare(
              `UPDATE remote_sessions SET ended_at = ? WHERE host_id = ? AND user_id = ? AND ended_at IS NULL
                AND ${JOINED_NOW_SQL}`,
            )
            .bind(now, invite.host_id, user.id, ...joinedNow),
          this.#authEventStatement({ type: "account-servers-changed", userId: user.id }, now, undefined, writes),
        ]),
      );
      if ((accepted[0]?.meta.changes ?? 0) > 0)
        yield* this.#hostChanged(invite.host_id, true, "all", "notified-by-caller");
      if (!d1Wrote(accepted[0]) || !d1Wrote(accepted[1])) {
        const concurrent = yield* remoteCall(() =>
          writes.database
            .prepare(
              "SELECT membership_id, role FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active' LIMIT 1",
            )
            .bind(invite.host_id, user.id)
            .first<Pick<RemoteMembershipRow, "membership_id" | "role">>(),
        );
        if ((accepted[0]?.meta.changes ?? 0) === 0 && concurrent && concurrent.role !== "owner") {
          return { hostId: invite.host_id, membershipId: concurrent.membership_id, role: concurrent.role };
        }
        yield* this.#requireMemberSeat(memberSeat);
        return yield* new RemoteControlPlaneError(409, "invite_already_used", "The invitation was already used.");
      }
      const membership = yield* remoteCall(() =>
        writes.database
          .prepare(
            "SELECT membership_id, role FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active' LIMIT 1",
          )
          .bind(invite.host_id, user.id)
          .first<Pick<RemoteMembershipRow, "membership_id" | "role">>(),
      );
      if (!membership) {
        return yield* new RemoteControlPlaneError(
          500,
          "membership_missing",
          "The accepted membership could not be loaded.",
        );
      }
      yield* this.#flushAuthEvents();
      return { hostId: invite.host_id, membershipId: membership.membership_id, role: membership.role };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly joinByCompanySignIn = Effect.fn("RemoteControlPlane.joinByCompanySignIn")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      userId: string,
      options: { restore: boolean },
    ): Effect.fn.Return<"joined" | "member" | "removed" | "no_seat", RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const existing = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare(
            "SELECT membership_id, role, status FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1",
          )
          .bind(hostId, userId)
          .first<Pick<RemoteMembershipRow, "membership_id" | "role" | "status">>(),
      );
      if (existing?.status === "active" || existing?.role === "owner") return "member";
      if (existing && !options.restore) return "removed";
      const memberSeat = yield* this.#memberSeat(hostId, userId);
      const now = dependencies.now();
      const membershipId = crypto.randomUUID();
      const joinedNow = [hostId, userId, existing?.membership_id ?? membershipId, now] as const;
      const joined = yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
               SELECT ?, ?, ?, 'member', 'active', ?, ? WHERE ${memberSeat.sql}
               ON CONFLICT(host_id, user_id) DO UPDATE SET
                 role = 'member', status = 'active', updated_at = excluded.updated_at, removed_at = NULL, hidden_at = NULL
                WHERE remote_memberships.status = 'revoked' AND remote_memberships.role <> 'owner'`,
            )
            .bind(membershipId, hostId, userId, now, now, ...memberSeat.binds),
          writes.database
            .prepare(
              `UPDATE remote_sessions SET ended_at = ? WHERE host_id = ? AND user_id = ? AND ended_at IS NULL
                AND ${JOINED_NOW_SQL}`,
            )
            .bind(now, hostId, userId, ...joinedNow),
          this.#authEventStatement(
            { type: "account-servers-changed", userId },
            now,
            {
              sql: JOINED_NOW_SQL,
              binds: [...joinedNow],
            },
            writes,
          ),
        ]),
      );
      if (d1Wrote(joined[0])) {
        yield* this.#hostChanged(hostId, true, "all", "notified-by-caller");
        yield* this.#flushAuthEvents();
        return "joined";
      }
      const concurrent = yield* remoteCall(() =>
        writes.database
          .prepare("SELECT 1 AS found FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active'")
          .bind(hostId, userId)
          .first<{ found: number }>(),
      );
      return concurrent ? "member" : "no_seat";
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly revokeInvite = Effect.fn("RemoteControlPlane.revokeInvite")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      inviteId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const invite = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare("SELECT host_id FROM remote_invites WHERE invite_id = ? LIMIT 1")
          .bind(inviteId)
          .first<{ host_id: string }>(),
      );
      if (!invite) return yield* new RemoteControlPlaneError(404, "invite_not_found", "The invitation does not exist.");
      yield* this.#requireRole(invite.host_id, userId, ["owner", "admin"]);
      yield* remoteCall(() =>
        hostRowWrites(dependencies)
          .prepare(
            "UPDATE remote_invites SET revoked_at = ? WHERE invite_id = ? AND (used_at IS NULL OR max_uses IS NULL)",
          )
          .bind(dependencies.now(), inviteId)
          .run(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly changeMembership = Effect.fn("RemoteControlPlane.changeMembership")(
    function* (
      this: RemoteControlPlane,
      actorUserId: string,
      input: {
        hostId: string;
        membershipId: string;
        role?: Exclude<RemoteMemberRole, "owner">;
        revoke?: boolean;
        reactivate?: boolean;
      },
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const membership = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare(
            "SELECT membership_id, host_id, user_id, role, status FROM remote_memberships WHERE membership_id = ?",
          )
          .bind(input.membershipId)
          .first<RemoteMembershipRow>(),
      );
      if (!membership || membership.host_id !== input.hostId) {
        return yield* new RemoteControlPlaneError(404, "membership_not_found", "The membership does not exist.");
      }
      const leavingOwnMembership = input.revoke === true && membership.user_id === actorUserId;
      if (!leavingOwnMembership) yield* this.#requireRole(input.hostId, actorUserId, ["owner", "admin"]);
      if (membership.role === "owner") {
        return yield* new RemoteControlPlaneError(
          409,
          "owner_membership_protected",
          "The owner membership cannot be changed.",
        );
      }
      const role = input.role ?? membership.role;
      if (role !== "admin" && role !== "member") return yield* invalid("member role");
      if (input.revoke && input.reactivate) return yield* invalid("member status");
      const activating = !input.revoke && (input.reactivate === true || membership.status === "active");
      const memberSeat = yield* this.#memberSeat(input.hostId, membership.user_id);
      const reactivating = activating && membership.status !== "active";
      if (reactivating) yield* this.#requireMemberSeat(memberSeat);
      const removedAt = removedAtAfterChange({
        revoke: input.revoke === true,
        leave: leavingOwnMembership,
        activating,
      });
      const now = dependencies.now();
      const status = input.revoke ? "revoked" : activating ? "active" : membership.status;
      const guardsRole = input.revoke !== true;
      const applied: SqlCondition = guardsRole
        ? {
            sql: "EXISTS(SELECT 1 FROM remote_memberships WHERE membership_id = ? AND status = ? AND role = ? AND updated_at = ?)",
            binds: [input.membershipId, status, role, now],
          }
        : {
            sql: "EXISTS(SELECT 1 FROM remote_memberships WHERE membership_id = ? AND status = ? AND updated_at = ?)",
            binds: [input.membershipId, status, now],
          };
      const closingInvites = input.revoke === true || (membership.role === "admin" && role !== "admin");
      const revokingAccess = input.revoke === true;
      yield* this.#copyObjectSessions(input.hostId);
      this.#authEventLeases(writes.outbox).unleased = true;
      const changed = yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              `UPDATE remote_memberships SET ${guardsRole ? "role = ?, " : ""}status = ?, updated_at = ?, removed_at = ${removedAt}${reactivating ? ", hidden_at = NULL" : ""}
            WHERE membership_id = ? AND status = ?${guardsRole ? " AND role = ?" : " AND role != 'owner'"}${activating ? ` AND ${memberSeat.sql}` : ""}`,
            )
            .bind(
              ...(guardsRole ? [role] : []),
              status,
              now,
              ...(removedAt.includes("?") ? [now] : []),
              input.membershipId,
              membership.status,
              ...(guardsRole ? [membership.role] : []),
              ...(activating ? memberSeat.binds : []),
            ),
          ...(closingInvites
            ? [
                writes.database
                  .prepare(
                    `UPDATE remote_invites SET revoked_at = ?
                  WHERE host_id = ? AND created_by_user_id = ? AND revoked_at IS NULL
                    AND (used_at IS NULL OR max_uses IS NULL) AND ${applied.sql}`,
                  )
                  .bind(now, input.hostId, membership.user_id, ...applied.binds),
              ]
            : []),
          writes.database
            .prepare(
              outboxSql(
                writes.outbox,
                `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
            SELECT lower(hex(randomblob(16))),
                   json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
                   ?, 0, ?
              FROM remote_sessions
             WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND ${applied.sql}`,
              ),
            )
            .bind(now, now, input.hostId, membership.user_id, ...applied.binds),
          writes.database
            .prepare(
              `UPDATE remote_sessions SET ended_at = ?
            WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND ${applied.sql}`,
            )
            .bind(now, input.hostId, membership.user_id, ...applied.binds),
          ...(revokingAccess
            ? [
                this.#authEventStatement(
                  {
                    type: "remote-membership-revoked",
                    hostId: input.hostId,
                    membershipId: input.membershipId,
                    revokedAt: Math.floor(now / 1_000) + MEMBERSHIP_REVOKE_SKEW_SECONDS,
                  },
                  now,
                  applied,
                  writes,
                ),
              ]
            : []),
          this.#authEventStatement(
            { type: "account-servers-changed", userId: membership.user_id },
            now,
            applied,
            writes,
          ),
        ]),
      );
      yield* this.#hostChanged(input.hostId, true, "all", "notified-by-caller");
      yield* this.#flushAuthEvents([input.hostId]);
      if (d1Wrote(changed[0])) return;
      const current = yield* remoteCall(() =>
        writes.database
          .prepare("SELECT role, status FROM remote_memberships WHERE membership_id = ?")
          .bind(input.membershipId)
          .first<Pick<RemoteMembershipRow, "role" | "status">>(),
      );
      if (activating && current?.status === membership.status && current.role === membership.role) {
        yield* this.#requireMemberSeat(memberSeat);
        return yield* memberLimitReached(memberSeat.limit);
      }
      if (current?.status === status && (!guardsRole || current.role === role)) return;
      return yield* new RemoteControlPlaneError(
        409,
        "membership_changed",
        "The membership changed while this change was made. Load the members again.",
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly createOwnerTransfer = Effect.fn("RemoteControlPlane.createOwnerTransfer")(
    function* (this: RemoteControlPlane, user: AuthUser, input: { hostId: string; email: string }) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      yield* this.#requireRole(input.hostId, user.id, ["owner"]);
      const email = input.email.trim().toLowerCase();
      if (!email || email.length > 320 || !email.includes("@")) return yield* invalid("new owner email");
      if (email === user.email.trim().toLowerCase()) {
        return yield* new RemoteControlPlaneError(
          409,
          "owner_transfer_self",
          sourceText("error.remote.ownerTransferSelf"),
        );
      }
      if (yield* this.#isBilled(input.hostId)) return yield* ownerTransferHosted();
      const now = dependencies.now();
      const transferId = crypto.randomUUID();
      const expiresAt = now + OWNER_TRANSFER_TTL_MS;
      const recipients =
        writes.outbox === "host"
          ? yield* ownerTransferRecipientUsers(writes, dependencies.database, input.hostId, email)
          : null;
      const newOwnerId = recipients?.get(email);
      this.#authEventLeases(writes.outbox).unleased = true;
      const [, , created] = yield* remoteCall(() =>
        writes.database.batch([
          recipients
            ? hostOwnerTransferRecipientEventsStatement(writes, recipients, input.hostId, now, email)
            : ownerTransferRecipientEventsStatement(writes.database, input.hostId, now, email),
          writes.database
            .prepare(
              `UPDATE remote_owner_transfers SET status = 'cancelled', updated_at = ?
             WHERE host_id = ? AND status = 'pending'`,
            )
            .bind(now, input.hostId),
          writes.database
            .prepare(
              `INSERT INTO remote_owner_transfers(
             transfer_id, host_id, from_user_id, to_email, status, created_at, expires_at, updated_at
           )
           SELECT ?, host_id, ?, ?, 'pending', ?, ?, ?
             FROM remote_hosts WHERE host_id = ? AND owner_user_id = ? AND NOT ${BILLED_SERVER_SQL}`,
            )
            .bind(
              transferId,
              user.id,
              email,
              now,
              expiresAt,
              now,
              input.hostId,
              user.id,
              ...billedServerBinds(input.hostId, now),
            ),
          ...(recipients
            ? newOwnerId
              ? [
                  writes.database
                    .prepare(
                      `INSERT INTO host_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
                       SELECT lower(hex(randomblob(16))), json_object('type', 'account-servers-changed', 'userId', ?), ?, 0, ?
                        WHERE EXISTS(SELECT 1 FROM remote_owner_transfers WHERE transfer_id = ? AND status = 'pending')`,
                    )
                    .bind(newOwnerId, now, now, transferId),
                ]
              : []
            : [
                writes.database
                  .prepare(
                    `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
             SELECT lower(hex(randomblob(16))), json_object('type', 'account-servers-changed', 'userId', id), ?, 0, ?
               FROM users WHERE email = ?
                AND EXISTS(SELECT 1 FROM remote_owner_transfers WHERE transfer_id = ? AND status = 'pending')`,
                  )
                  .bind(now, now, email, transferId),
              ]),
        ]),
      );
      yield* this.#flushAuthEvents();
      if (!d1Wrote(created)) {
        return yield* new RemoteControlPlaneError(
          403,
          "remote_permission_denied",
          "The account cannot perform this remote operation.",
        );
      }
      const transfer = yield* this.#ownerTransfer(transferId, writes.outbox === "host" ? writes.database : null);
      if (!transfer) return yield* new RemoteOperationError({});
      return transfer;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly pendingOwnerTransfer = Effect.fn("RemoteControlPlane.pendingOwnerTransfer")(
    function* (this: RemoteControlPlane, user: AuthUser, hostId: string) {
      const dependencies = yield* RemoteDependencies;
      yield* this.#requireRole(hostId, user.id, ["owner", "admin"], "replica");
      const row = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT transfer_id FROM remote_owner_transfers
           WHERE host_id = ? AND status = 'pending' AND expires_at > ? LIMIT 1`,
          )
          .bind(hostId, dependencies.now())
          .first<{ transfer_id: string }>(),
      );
      return row ? yield* this.#ownerTransfer(row.transfer_id) : null;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly cancelOwnerTransfer = Effect.fn("RemoteControlPlane.cancelOwnerTransfer")(
    function* (this: RemoteControlPlane, user: AuthUser, hostId: string) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      yield* this.#requireRole(hostId, user.id, ["owner"]);
      const now = dependencies.now();
      const recipients =
        writes.outbox === "host"
          ? yield* ownerTransferRecipientUsers(writes, dependencies.database, hostId, null)
          : null;
      this.#authEventLeases(writes.outbox).unleased = true;
      yield* remoteCall(() =>
        writes.database.batch([
          recipients
            ? hostOwnerTransferRecipientEventsStatement(writes, recipients, hostId, now)
            : ownerTransferRecipientEventsStatement(writes.database, hostId, now),
          writes.database
            .prepare(
              `UPDATE remote_owner_transfers SET status = 'cancelled', updated_at = ?
           WHERE host_id = ? AND status = 'pending'`,
            )
            .bind(now, hostId),
        ]),
      );
      yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly incomingOwnerTransfers = Effect.fn("RemoteControlPlane.incomingOwnerTransfers")(
    function* (this: RemoteControlPlane, user: AuthUser) {
      const dependencies = yield* RemoteDependencies;
      const rows = yield* remoteCall(() =>
        replicaD1(dependencies.hosts)
          .prepare(INCOMING_OWNER_TRANSFERS_SQL)
          .bind(user.email.trim().toLowerCase(), dependencies.now())
          .all<OwnerTransferHostRow>(),
      );
      return (yield* ownerTransferRows(replicaD1(dependencies.database), rows.results ?? [])).map(ownerTransferRecord);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly declineOwnerTransfer = Effect.fn("RemoteControlPlane.declineOwnerTransfer")(
    function* (this: RemoteControlPlane, user: AuthUser, transferId: string) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      const email = user.email.trim().toLowerCase();
      const [, declined] = yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "account-servers-changed", userId: user.id },
            now,
            {
              sql: "EXISTS(SELECT 1 FROM remote_owner_transfers WHERE transfer_id = ? AND to_email = ? AND status = 'pending')",
              binds: [transferId, email],
            },
            writes,
          ),
          writes.database
            .prepare(
              `UPDATE remote_owner_transfers SET status = 'declined', updated_at = ?
           WHERE transfer_id = ? AND to_email = ? AND status = 'pending'`,
            )
            .bind(now, transferId, email),
        ]),
      );
      if (!d1Wrote(declined)) return yield* ownerTransferInvalid();
      yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly acceptOwnerTransfer = Effect.fn("RemoteControlPlane.acceptOwnerTransfer")(
    function* (this: RemoteControlPlane, user: AuthUser, transferId: string) {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      const pending = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.hosts)
          .prepare(
            `SELECT ${OWNER_TRANSFER_COLUMNS} ${OWNER_TRANSFER_FROM}
           WHERE t.transfer_id = ? AND t.to_email = ? AND t.status = 'pending' AND t.expires_at > ?
             AND h.owner_user_id = t.from_user_id
           LIMIT 1`,
          )
          .bind(transferId, user.email.trim().toLowerCase(), now)
          .first<OwnerTransferHostRow>(),
      );
      const [transfer] = yield* ownerTransferRows(dependencies.database, pending ? [pending] : []);
      if (!transfer || transfer.from_user_id === user.id) return yield* ownerTransferInvalid();
      if (yield* this.#isBilled(transfer.host_id)) return yield* ownerTransferHosted();
      const hostId = transfer.host_id;
      const fromUserId = transfer.from_user_id;
      const existing = yield* remoteCall(() =>
        writes.database
          .prepare("SELECT membership_id FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1")
          .bind(hostId, user.id)
          .first<{ membership_id: string }>(),
      );
      const membershipId = existing?.membership_id ?? crypto.randomUUID();
      const applied: SqlCondition = {
        sql: `EXISTS(SELECT 1 FROM remote_owner_transfers
               WHERE transfer_id = ? AND status = 'accepted' AND to_user_id = ? AND updated_at = ?)`,
        binds: [transferId, user.id, now],
      };
      const accountRoute = (table: string) =>
        writes.database
          .prepare(`UPDATE ${table} SET account_id = ? WHERE host_id = ? AND ${applied.sql}`)
          .bind(user.id, hostId, ...applied.binds);
      const ownerColumn = (table: string, keyColumn: string, ownerColumnName: string) =>
        writes.database
          .prepare(
            `UPDATE ${table} SET ${ownerColumnName} = ? WHERE ${keyColumn} = ? AND ${ownerColumnName} = ? AND ${applied.sql}`,
          )
          .bind(user.id, hostId, fromUserId, ...applied.binds);
      yield* this.#copyObjectSessions(hostId);
      this.#authEventLeases(writes.outbox).unleased = true;
      const [accepted] = yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              `UPDATE remote_owner_transfers SET status = 'accepted', to_user_id = ?, updated_at = ?
             WHERE transfer_id = ? AND status = 'pending' AND expires_at > ?
               AND EXISTS(SELECT 1 FROM remote_hosts WHERE host_id = ? AND owner_user_id = ?) AND NOT ${BILLED_SERVER_SQL}`,
            )
            .bind(user.id, now, transferId, now, hostId, fromUserId, ...billedServerBinds(hostId, now)),
          writes.database
            .prepare(
              `UPDATE remote_hosts SET owner_user_id = ?, auth_epoch = auth_epoch + 1, updated_at = ?
             WHERE host_id = ? AND owner_user_id = ? AND ${applied.sql}`,
            )
            .bind(user.id, now, hostId, fromUserId, ...applied.binds),
          writes.database
            .prepare(
              `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
             SELECT ?, ?, ?, 'owner', 'active', ?, ? WHERE ${applied.sql}
             ON CONFLICT(host_id, user_id) DO UPDATE SET
               role = 'owner', status = 'active', removed_at = NULL, hidden_at = NULL, updated_at = excluded.updated_at`,
            )
            .bind(membershipId, hostId, user.id, now, now, ...applied.binds),
          writes.database
            .prepare(
              `UPDATE remote_memberships SET role = 'member', status = 'revoked', removed_at = ?, updated_at = ?
             WHERE host_id = ? AND user_id = ? AND ${applied.sql}`,
            )
            .bind(now, now, hostId, fromUserId, ...applied.binds),
          writes.database
            .prepare(
              `UPDATE remote_invites SET revoked_at = ?
             WHERE host_id = ? AND created_by_user_id = ? AND revoked_at IS NULL
               AND (used_at IS NULL OR max_uses IS NULL) AND ${applied.sql}`,
            )
            .bind(now, hostId, fromUserId, ...applied.binds),
          ownerColumn("server_member_limits", "server_id", "owner_user_id"),
          ...(writes.outbox === "host"
            ? [
                hostAppsChangeStatement(
                  writes,
                  { kind: "transfer", hostId, fromUserId, toUserId: user.id, now },
                  applied,
                ),
              ]
            : this.#appsHostChanges
              ? [
                  writes.database
                    .prepare(
                      `INSERT INTO apps_host_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
                     SELECT ?, 'transfer', ?, ?, ?, ? WHERE ${applied.sql}`,
                    )
                    .bind(crypto.randomUUID(), hostId, fromUserId, user.id, now, ...applied.binds),
                ]
              : [
                  ownerColumn("server_site_limits", "server_id", "owner_user_id"),
                  ownerColumn("hosted_sites", "server_id", "user_id"),
                ]),
          accountRoute("slack_workspace_routes"),
          accountRoute("discord_guild_routes"),
          accountRoute("telegram_chat_routes"),
          accountRoute("telegram_link_codes"),
          accountRoute("webhook_routes"),
          writes.database
            .prepare(
              outboxSql(
                writes.outbox,
                `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
             SELECT lower(hex(randomblob(16))),
                    json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
                    ?, 0, ?
               FROM remote_sessions
              WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND ${applied.sql}`,
              ),
            )
            .bind(now, now, hostId, fromUserId, ...applied.binds),
          writes.database
            .prepare(
              `UPDATE remote_sessions SET ended_at = ?
             WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND ${applied.sql}`,
            )
            .bind(now, hostId, fromUserId, ...applied.binds),
          this.#authEpochEventStatement(hostId, now, user.id, applied, undefined, writes),
          this.#authEventStatement({ type: "account-servers-changed", userId: fromUserId }, now, applied, writes),
          this.#authEventStatement({ type: "account-servers-changed", userId: user.id }, now, applied, writes),
          ...(dependencies.hostListCopy
            ? [
                writes.database
                  .prepare(
                    outboxSql(
                      writes.outbox,
                      `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
                     SELECT lower(hex(randomblob(16))),
                            json_object('type', 'account-servers-changed', 'userId', user_id),
                            ?, 0, ?
                       FROM remote_memberships
                      WHERE host_id = ? AND status = 'active' AND user_id NOT IN (?, ?) AND ${applied.sql}`,
                    ),
                  )
                  .bind(now, now, hostId, fromUserId, user.id, ...applied.binds),
              ]
            : []),
        ]),
      );
      yield* this.#purgeRouteCache(hostCacheKeys(hostId));
      yield* this.#hostChanged(hostId, true, "all", "notified-by-caller");
      if (!d1Wrote(accepted)) return yield* ownerTransferInvalid();
      yield* this.#moveAppsChanges(writes);
      yield* this.#flushAuthEvents([hostId]);
      return { hostId, hostName: transfer.host_name };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueTransferredOwnerSession = Effect.fn("RemoteControlPlane.issueTransferredOwnerSession")(
    function* (this: RemoteControlPlane, hostId: string, machineToken: string, previousSessionToken: string | null) {
      const dependencies = yield* RemoteDependencies;
      const host = yield* this.authenticateHost(hostId, machineToken);
      const now = dependencies.now();
      const hostTruthDatabase = dependencies.hostTruthDatabase;
      const transfer = yield* remoteCall(() =>
        (hostTruthDatabase ?? dependencies.database)
          .prepare(
            `SELECT transfer_id, from_user_id, host_session_id FROM remote_owner_transfers
           WHERE host_id = ? AND status = 'accepted' AND to_user_id = ?
           ORDER BY updated_at DESC LIMIT 1`,
          )
          .bind(hostId, host.owner_user_id)
          .first<{ transfer_id: string; from_user_id: string; host_session_id: string | null }>(),
      );
      if (!transfer) {
        return yield* new RemoteControlPlaneError(
          404,
          "owner_session_unavailable",
          "This server has no ownership change to apply.",
        );
      }
      const previousHash = previousSessionToken
        ? yield* sha256(previousSessionToken).pipe(
            Effect.mapError((error) =>
              error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}),
            ),
          )
        : null;
      const sessionId = crypto.randomUUID();
      const sessionToken = randomToken();
      const sessionTokenHash = yield* sha256(sessionToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const issued: SqlCondition = {
        sql: "EXISTS(SELECT 1 FROM remote_owner_transfers WHERE transfer_id = ? AND host_session_id = ?)",
        binds: [transfer.transfer_id, sessionId],
      };
      this.#authEvents().unleased = true;
      const [claimed] = hostTruthDatabase
        ? [
            yield* this.#issueOrderedOwnerSession(hostTruthDatabase, {
              transfer,
              hostId,
              ownerUserId: host.owner_user_id,
              sessionId,
              sessionTokenHash,
              previousHash,
              now,
            }),
          ]
        : yield* remoteCall(() =>
            dependencies.database.batch([
              dependencies.database
                .prepare(
                  `UPDATE remote_owner_transfers SET host_session_id = ?
             WHERE transfer_id = ? AND host_session_id IS ?`,
                )
                .bind(sessionId, transfer.transfer_id, transfer.host_session_id),
              dependencies.database
                .prepare(
                  `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
             SELECT ?, ?, ?, ?, ?, ? WHERE ${issued.sql}`,
                )
                .bind(
                  sessionId,
                  host.owner_user_id,
                  sessionTokenHash,
                  PERSISTENT_SESSION_EXPIRES_AT,
                  now,
                  now,
                  ...issued.binds,
                ),
              dependencies.database
                .prepare(
                  `UPDATE auth_sessions SET revoked_at = ?
             WHERE revoked_at IS NULL AND ${issued.sql} AND (id IS ? OR (token_hash IS ? AND user_id IN (?, ?)))`,
                )
                .bind(
                  now,
                  ...issued.binds,
                  transfer.host_session_id,
                  previousHash,
                  transfer.from_user_id,
                  host.owner_user_id,
                ),
              sessionDirectoryEntry(dependencies.database, "auth", sessionTokenHash),
            ]),
          );
      if (!d1Wrote(claimed)) {
        if (hostTruthDatabase && dependencies.sessionTruth)
          yield* dependencies.sessionTruth.changedNow([host.owner_user_id, transfer.from_user_id], now);
        return yield* new RemoteControlPlaneError(
          409,
          "owner_session_superseded",
          "Another request applied this ownership change. Try again.",
        );
      }
      if (dependencies.sessionTruth)
        yield* dependencies.sessionTruth.changedNow([host.owner_user_id, transfer.from_user_id], now);
      const owner = yield* remoteCall(() =>
        dependencies.database
          .prepare("SELECT id, email, name, avatar_url FROM users WHERE id = ?")
          .bind(host.owner_user_id)
          .first<{ id: string; email: string; name: string | null; avatar_url: string | null }>(),
      );
      if (!owner) return yield* new RemoteOperationError({});
      return {
        sessionToken,
        user: { id: owner.id, email: owner.email, name: owner.name, avatarUrl: owner.avatar_url },
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #isBilled = Effect.fn("RemoteControlPlane.isBilled")(function* (
    this: RemoteControlPlane,
    hostId: string,
  ): Effect.fn.Return<boolean, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const row = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(`SELECT ${BILLED_SERVER_SQL} AS billed`)
        .bind(...billedServerBinds(hostId, dependencies.now()))
        .first<{ billed: number }>(),
    );
    return row?.billed === 1;
  });

  readonly #ownerTransfer = Effect.fn("RemoteControlPlane.ownerTransfer")(function* (
    this: RemoteControlPlane,
    transferId: string,
    hostTruth: D1Database | null = null,
  ): Effect.fn.Return<OwnerTransferRecord | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const found = yield* remoteCall(() =>
      (hostTruth ?? dependencies.hosts)
        .prepare(`SELECT ${OWNER_TRANSFER_COLUMNS} ${OWNER_TRANSFER_FROM} WHERE t.transfer_id = ? LIMIT 1`)
        .bind(transferId)
        .first<OwnerTransferHostRow>(),
    );
    const [row] = yield* ownerTransferRows(dependencies.database, found ? [found] : []);
    return row ? ownerTransferRecord(row) : null;
  });

  readonly validateMobileConnectHost = Effect.fn("RemoteControlPlane.validateMobileConnectHost")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      binding: MobileConnectHostBinding,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const host = yield* this.#host(binding.hostId);
      const devicePublicKey = host?.device_public_key;
      if (
        !host ||
        host.owner_user_id !== userId ||
        !devicePublicKey ||
        (yield* sha256(devicePublicKey).pipe(
          Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
        )) !== binding.fingerprint
      ) {
        return yield* new RemoteControlPlaneError(
          409,
          "mobile_host_mismatch",
          "The Mobile Connect host identity does not match.",
        );
      }
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly startSession = Effect.fn("RemoteControlPlane.startSession")(
    function* (this: RemoteControlPlane, userId: string, hostId: string, authSessionHash: string) {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      const source = dependencies.truthSource;
      if (source) return yield* this.#startObjectSession(source, userId, hostId, authSessionHash, now);
      const readMembership = (database: Pick<D1Database, "prepare">) =>
        remoteCall(() =>
          database
            .prepare(START_SESSION_MEMBERSHIP_SQL)
            .bind(now, authSessionHash, hostId, userId)
            .first<StartSessionMembershipRow>(),
        );
      const signedInMembership = (row: StartSessionMembershipRow | null, accounts: Pick<D1Database, "prepare">) =>
        !row || row.active_session_id === null
          ? Effect.succeed(row)
          : accountSessionLive(accounts, authSessionHash, userId, now).pipe(
              Effect.map((live) => (live ? row : withoutActiveSession(row))),
            );
      const tickets = dependencies.ticketTruth;
      const started = (sessionId: string, expiresAt: number) => {
        tickets?.remember(sessionId, { hostId, userId, authSessionHash });
        return { sessionId, hostId, expiresAt };
      };
      const truthInput = { userId, hostId, authSessionHash, roles: START_SESSION_ROLES, now };
      const compareStart = (expected: TicketTruthStart | "new" | null) => {
        if (tickets?.mode !== "compare" || !tickets.sampled() || !dependencies.schedule) return;
        dependencies.schedule(
          tickets.start(truthInput).pipe(
            Effect.tap((found) =>
              Effect.sync(() => countTicketKinds(tickets, "start.compare", startDifferences(expected, found), now)),
            ),
            Effect.asVoid,
          ),
        );
      };
      const replica =
        clientReplicaD1(dependencies.hosts) ??
        (dependencies.hostTruth?.mode === "compare"
          ? null
          : observedD1Session(dependencies.hosts, "first-unconstrained"));
      const accountsReplica =
        replica === null || dependencies.hosts === dependencies.database
          ? replica
          : (clientReplicaD1(dependencies.database) ?? observedD1Session(dependencies.database, "first-unconstrained"));
      const readD1 = Effect.gen(function* () {
        const copied =
          replica && accountsReplica
            ? activeStartSession(yield* signedInMembership(yield* readMembership(replica), accountsReplica))
            : null;
        if (copied) return { copied, row: null };
        return {
          copied: null,
          row: yield* signedInMembership(yield* readMembership(dependencies.hosts), dependencies.database),
        };
      });
      const d1 =
        tickets?.mode === "read"
          ? yield* pickTruth(tickets.start(truthInput), readD1, tickets.waitMs, () => tickets.count("start.slow", now))
          : { truth: null, row: yield* readD1 };
      if (d1.truth) return started(d1.truth.sessionId, d1.truth.expiresAt);
      if (d1.row.copied) {
        compareStart(d1.row.copied);
        return started(d1.row.copied.sessionId, d1.row.copied.expiresAt);
      }
      const row = d1.row.row;
      yield* this.#compareHostTruth(hostId, "start-session", startSessionTruth(userId, row));
      const current = activeStartSession(row);
      compareStart(current ?? (row && START_SESSION_ROLES.includes(row.role) ? "new" : null));
      const membership = yield* remoteValidate(() => this.#assertRole(row, START_SESSION_ROLES));
      if (current) return started(current.sessionId, current.expiresAt);
      const sessionId = crypto.randomUUID();
      const expiresAt = PERSISTENT_SESSION_EXPIRES_AT;
      const hostTruthDatabase = dependencies.hostTruthDatabase;
      const [, insert] = hostTruthDatabase
        ? [
            null,
            yield* this.#startOrderedSession(hostTruthDatabase, {
              sessionId,
              hostId,
              userId,
              membershipId: membership.membership_id,
              expiresAt,
              authSessionHash,
              now,
            }),
          ]
        : yield* remoteCall(() =>
            dependencies.database.batch([
              dependencies.database
                .prepare(
                  "UPDATE remote_sessions SET ended_at = ? WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND expires_at <= ?",
                )
                .bind(now, hostId, userId, now),
              dependencies.database
                .prepare(
                  `INSERT OR IGNORE INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
           SELECT ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS(
              SELECT 1 FROM auth_sessions
               WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ?
            )`,
                )
                .bind(
                  sessionId,
                  hostId,
                  userId,
                  membership.membership_id,
                  now,
                  expiresAt,
                  authSessionHash,
                  authSessionHash,
                  userId,
                  now,
                ),
            ]),
          );
      if (d1Wrote(insert)) {
        yield* this.#hostTruthChanged([hostId]);
        return started(sessionId, expiresAt);
      }
      const active = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT session_id, expires_at FROM remote_sessions
         WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND expires_at > ?
           AND auth_session_hash = ?
         ORDER BY started_at DESC LIMIT 1`,
          )
          .bind(hostId, userId, now, authSessionHash)
          .first<{ session_id: string; expires_at: number }>(),
      );
      if (!active || !(yield* accountSessionLive(dependencies.database, authSessionHash, userId, now)))
        return yield* new RemoteControlPlaneError(401, "auth_session_revoked", "The account session has ended.");
      return started(active.session_id, active.expires_at);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #startOrderedSession = Effect.fn("RemoteControlPlane.startOrderedSession")(function* (
    hostTruthDatabase: D1Database,
    start: {
      sessionId: string;
      hostId: string;
      userId: string;
      membershipId: string;
      expiresAt: number;
      authSessionHash: string;
      now: number;
    },
  ): Effect.fn.Return<D1Result | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const { sessionId, hostId, userId, now, authSessionHash } = start;
    const live = yield* accountSessionLive(dependencies.database, authSessionHash, userId, now);
    const endExpired = hostTruthDatabase
      .prepare(
        "UPDATE remote_sessions SET ended_at = ? WHERE host_id = ? AND user_id = ? AND ended_at IS NULL AND expires_at <= ?",
      )
      .bind(now, hostId, userId, now);
    if (!live) {
      yield* remoteCall(() => endExpired.run());
      return null;
    }
    const [, insert] = yield* remoteCall(() =>
      hostTruthDatabase.batch([
        endExpired,
        hostTruthDatabase
          .prepare(
            `INSERT OR IGNORE INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(sessionId, hostId, userId, start.membershipId, now, start.expiresAt, authSessionHash),
      ]),
    );
    if (!insert || !d1Wrote(insert)) return null;
    if (yield* accountSessionLive(dependencies.database, authSessionHash, userId, now)) return insert;
    yield* remoteCall(() =>
      hostTruthDatabase
        .prepare("UPDATE remote_sessions SET ended_at = ? WHERE session_id = ? AND ended_at IS NULL")
        .bind(now, sessionId)
        .run(),
    );
    return null;
  });

  readonly #issueOrderedOwnerSession = Effect.fn("RemoteControlPlane.issueOrderedOwnerSession")(function* (
    hostTruthDatabase: D1Database,
    issue: {
      transfer: { transfer_id: string; from_user_id: string; host_session_id: string | null };
      hostId: string;
      ownerUserId: string;
      sessionId: string;
      sessionTokenHash: string;
      previousHash: string | null;
      now: number;
    },
  ): Effect.fn.Return<D1Result | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const { transfer, ownerUserId, sessionId, sessionTokenHash, now } = issue;
    yield* remoteCall(() =>
      dependencies.database.batch([
        dependencies.database
          .prepare(
            `UPDATE auth_sessions SET revoked_at = ?
             WHERE revoked_at IS NULL AND (id IS ? OR (token_hash IS ? AND user_id IN (?, ?)))`,
          )
          .bind(now, transfer.host_session_id, issue.previousHash, transfer.from_user_id, ownerUserId),
        dependencies.database
          .prepare(
            `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .bind(sessionId, ownerUserId, sessionTokenHash, now, now, now),
      ]),
    );
    const claimed = yield* remoteCall(() =>
      hostTruthDatabase
        .prepare(
          `UPDATE remote_owner_transfers SET host_session_id = ?
           WHERE transfer_id = ? AND host_session_id IS ?
             AND EXISTS (SELECT 1 FROM remote_hosts WHERE host_id = ? AND owner_user_id = to_user_id)`,
        )
        .bind(sessionId, transfer.transfer_id, transfer.host_session_id, issue.hostId)
        .run(),
    );
    if (!d1Wrote(claimed)) return null;
    const [activated] = yield* remoteCall(() =>
      dependencies.database.batch([
        dependencies.database
          .prepare("UPDATE auth_sessions SET expires_at = ? WHERE id = ? AND revoked_at IS NULL AND expires_at = ?")
          .bind(PERSISTENT_SESSION_EXPIRES_AT, sessionId, now),
        sessionDirectoryEntry(dependencies.database, "auth", sessionTokenHash),
      ]),
    );
    return activated ?? null;
  });

  readonly endSession = Effect.fn("RemoteControlPlane.endSession")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      sessionId: string,
      authSessionHash?: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const source = dependencies.truthSource;
      if (source) return yield* this.#endObjectSession(source, userId, sessionId, authSessionHash ?? null);
      const writes = authEventWrites(dependencies);
      const session = yield* remoteCall(() =>
        writes.database
          .prepare(
            "SELECT host_id, user_id, auth_session_hash FROM remote_sessions WHERE session_id = ? AND ended_at IS NULL LIMIT 1",
          )
          .bind(sessionId)
          .first<{ host_id: string; user_id: string; auth_session_hash: string | null }>(),
      );
      if (!session) return;
      if (
        authSessionHash !== undefined &&
        (session.user_id !== userId || session.auth_session_hash !== authSessionHash)
      )
        return yield* new RemoteControlPlaneError(
          403,
          "session_inactive",
          "The remote session does not belong to this browser session.",
        );
      if (session.user_id !== userId) {
        const actor = yield* this.#requireRole(session.host_id, userId, ["owner", "admin"]);
        const target =
          actor.role === "owner"
            ? null
            : yield* remoteCall(() =>
                hostTruthPrimary(dependencies, dependencies.database)
                  .prepare("SELECT role FROM remote_memberships WHERE host_id = ? AND user_id = ? LIMIT 1")
                  .bind(session.host_id, session.user_id)
                  .first<{ role: string }>(),
              );
        if (target?.role === "owner") {
          return yield* new RemoteControlPlaneError(
            409,
            "owner_membership_protected",
            "The owner membership cannot be changed.",
          );
        }
      }
      const now = dependencies.now();
      const event = { type: "remote-session-ended" as const, hostId: session.host_id, sessionId };
      const end = writes.database
        .prepare("UPDATE remote_sessions SET ended_at = ? WHERE session_id = ? AND ended_at IS NULL")
        .bind(now, sessionId);
      if (dependencies.authEventPush) {
        const pushed = yield* this.#pushBeforeCommit([event], writes);
        yield* remoteCall(() => writes.database.batch([...pushed.kept, end]));
        yield* this.#hostChanged(session.host_id, true, "access");
        return yield* this.#pushCommitted(pushed, [event], [session.host_id], false, writes.outbox);
      }
      yield* remoteCall(() => writes.database.batch([end, this.#authEventStatement(event, now, undefined, writes)]));
      yield* this.#hostChanged(session.host_id, true, "access");
      yield* this.#flushAuthEvents([session.host_id]);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly endUserSessions = Effect.fn("RemoteControlPlane.endUserSessions")(
    function* (this: RemoteControlPlane, userId: string): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      if (dependencies.authEventPush) return yield* this.#endUserSessionsPushed(userId, now);
      this.#authEventLeases(writes.outbox).unleased = true;
      const [, ended] = yield* remoteCall(() =>
        writes.database.batch<{ host_id: string }>([
          writes.database
            .prepare(
              outboxSql(
                writes.outbox,
                `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
           SELECT lower(hex(randomblob(16))),
                  json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
                  ?, 0, ?
             FROM remote_sessions
            WHERE user_id = ? AND ended_at IS NULL`,
              ),
            )
            .bind(now, now, userId),
          writes.database
            .prepare("UPDATE remote_sessions SET ended_at = ? WHERE user_id = ? AND ended_at IS NULL RETURNING host_id")
            .bind(now, userId),
        ]),
      );
      const endedHosts = new Set((ended?.results ?? []).map((row) => row.host_id));
      yield* this.#hostTruthChanged([...endedHosts], true);
      yield* Effect.forEach(endedHosts, (hostId) => this.#hostChanged(hostId, false, "access"), {
        concurrency: "unbounded",
        discard: true,
      });
      yield* this.#flushAuthEvents([...endedHosts]);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly endAccountSession = Effect.fn("RemoteControlPlane.endAccountSession")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      authSessionHash: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      const writes = authEventWrites(dependencies);
      if (writes.outbox === "host") return yield* this.#endAccountSessionThenHost(userId, authSessionHash, now, writes);
      if (dependencies.authEventPush) return yield* this.#endAccountSessionPushed(userId, authSessionHash, now);
      this.#authEvents().unleased = true;
      const revoked = yield* remoteCall(() =>
        dependencies.database
          .prepare(END_ACCOUNT_SESSION_SQL)
          .bind(now, authSessionHash, userId)
          .first<{ token_hash: string }>(),
      );
      if (!revoked) {
        return yield* new RemoteControlPlaneError(401, "auth_session_revoked", "The account session has ended.");
      }
      if (dependencies.sessionTruth) yield* dependencies.sessionTruth.changedNow([userId], now);
      yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly validateResumeClaims = Effect.fn("RemoteControlPlane.validateResumeClaims")(
    function* (
      this: RemoteControlPlane,
      claims: RemoteResumeClaims,
    ): Effect.fn.Return<boolean, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      if (!resumeClaimsLive(claims, now)) return false;
      if (claims.role === "peer") return yield* this.#peerClaimsMatch(claims);
      const source = dependencies.truthSource;
      if (source) return (yield* this.#objectClaimsMatch(source, [claims], now))[0] === true;
      const copies = yield* this.#hostCopies(resumeCopyRequests([claims]), now);
      if (copies) {
        const [valid] = yield* this.#copiedClaimsMatch([claims], copies, now);
        return valid === true;
      }
      if (claims.role === "host") {
        const host = yield* this.#host(claims.hostId);
        return hostResumeClaimsMatch(claims, host ?? undefined);
      }
      const session = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(`SELECT ${RESUME_SESSION_COLUMNS} WHERE s.session_id = ? LIMIT 1`)
          .bind(claims.sessionId)
          .first<ResumeSessionRow>(),
      );
      if (!session || !sessionResumeClaimsMatch(claims, session, now)) return false;
      return (yield* sessionsSignedIn(dependencies.database, [session], now)).has(session.session_id);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly authEventsAfter = Effect.fn("RemoteControlPlane.authEventsAfter")(
    function* (
      cursor: RemoteAuthEventCursor,
      limit: number,
    ): Effect.fn.Return<RemoteAuthEventPage, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const pageLimit = Math.min(Math.max(1, Math.floor(limit)), REMOTE_AUTH_EVENT_PAGE_LIMIT);
      const pageOf = (database: D1Database, outbox: AuthEventOutbox) =>
        remoteCall(() =>
          database
            .prepare(
              outboxSql(
                outbox,
                `SELECT event_id, payload, attempted_at FROM remote_auth_events
              WHERE (attempted_at, event_id) > (?, ?)
              ORDER BY attempted_at, event_id LIMIT ?`,
              ),
            )
            .bind(cursor.attemptedAt, cursor.eventId, pageLimit + 1)
            .all<RemoteAuthEventPageRow>(),
        ).pipe(Effect.map((rows) => rows.results ?? []));
      const hostOutbox = dependencies.hostTruthDatabase;
      const page = hostOutbox
        ? mergedAuthEventPage(
            yield* Effect.all([pageOf(dependencies.database, "main"), pageOf(hostOutbox, "host")], {
              concurrency: "unbounded",
            }),
            pageLimit + 1,
          )
        : yield* pageOf(dependencies.database, "main");
      return {
        events: page.slice(0, pageLimit).map((row) => ({
          eventId: row.event_id,
          attemptedAt: row.attempted_at,
          payload: row.payload,
        })),
        more: page.length > pageLimit,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  );

  readonly validateResumeClaimsBatch = Effect.fn("RemoteControlPlane.validateResumeClaimsBatch")(
    function* (
      this: RemoteControlPlane,
      batch: readonly RemoteResumeClaims[],
    ): Effect.fn.Return<boolean[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      if (batch.some((claims) => claims.role === "peer")) {
        const others = batch.filter((claims) => claims.role !== "peer");
        const valid = others.length === 0 ? [] : yield* this.validateResumeClaimsBatch(others);
        const peers = yield* Effect.forEach(
          batch.filter((claims) => claims.role === "peer"),
          (claims) => (resumeClaimsLive(claims, now) ? this.#peerClaimsMatch(claims) : Effect.succeed(false)),
          { concurrency: HOST_TRUTH_READ_CONCURRENCY },
        );
        let other = 0;
        let peer = 0;
        return batch.map((claims) => (claims.role === "peer" ? peers[peer++] : valid[other++]) === true);
      }
      const source = dependencies.truthSource;
      if (source) return yield* this.#objectClaimsMatch(source, batch, now);
      const live = batch.filter((claims) => resumeClaimsLive(claims, now));
      const copies = live.length === 0 ? null : yield* this.#hostCopies(resumeCopyRequests(live), now);
      if (copies) return yield* this.#copiedClaimsMatch(batch, copies, now);
      const hostIds = [...new Set(live.filter((claims) => claims.role === "host").map((claims) => claims.hostId))];
      const sessionIds = [
        ...new Set(live.filter((claims) => claims.role !== "host").map((claims) => claims.sessionId)),
      ];
      const [hostRows, sessionRows] = yield* Effect.all(
        [
          hostIds.length === 0
            ? Effect.succeed([])
            : remoteCall(() =>
                dependencies.hosts
                  .prepare(
                    `SELECT host_id, owner_user_id, auth_epoch FROM remote_hosts
                      WHERE host_id IN (SELECT value FROM json_each(?))`,
                  )
                  .bind(JSON.stringify(hostIds))
                  .all<RemoteResumeHostRow>(),
              ).pipe(Effect.map((result) => result.results)),
          sessionIds.length === 0
            ? Effect.succeed([])
            : remoteCall(() =>
                dependencies.hosts
                  .prepare(
                    `SELECT ${RESUME_SESSION_COLUMNS}
                      WHERE s.session_id IN (SELECT value FROM json_each(?))`,
                  )
                  .bind(JSON.stringify(sessionIds))
                  .all<ResumeSessionRow>(),
              ).pipe(Effect.map((result) => result.results)),
        ],
        { concurrency: "unbounded" },
      );
      const hosts = new Map(hostRows.map((row) => [row.host_id, row]));
      const sessions = new Map(sessionRows.map((row) => [row.session_id, row]));
      const claimed = live.flatMap((claims) => {
        const session = claims.role === "host" ? undefined : sessions.get(claims.sessionId);
        return session && sessionResumeClaimsMatch(claims, session, now) ? [session] : [];
      });
      const signedIn = yield* sessionsSignedIn(dependencies.database, claimed, now);
      return batch.map((claims) => {
        if (!resumeClaimsLive(claims, now)) return false;
        if (claims.role === "host") return hostResumeClaimsMatch(claims, hosts.get(claims.hostId));
        return sessionResumeClaimsMatch(claims, sessions.get(claims.sessionId), now) && signedIn.has(claims.sessionId);
      });
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly signalHostsHomedElsewhere = Effect.fn("RemoteControlPlane.signalHostsHomedElsewhere")(
    function* (
      this: RemoteControlPlane,
      signalId: string,
      hostIds: readonly string[],
    ): Effect.fn.Return<string[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      if (!configuredSignalHome(signal, signalId) || hostIds.length === 0) return [];
      const homedElsewhere = (database: D1Database, candidates: readonly string[]) =>
        remoteCall(() =>
          database
            .prepare(
              `SELECT host_id, signal_home FROM remote_hosts
              WHERE host_id IN (SELECT value FROM json_each(?)) AND signal_home IS NOT NULL AND signal_home <> ?`,
            )
            .bind(JSON.stringify([...new Set(candidates)]), signalId)
            .all<{ host_id: string; signal_home: string }>(),
        ).pipe(
          Effect.map((rows) =>
            rows.results.filter((row) => configuredSignalHome(signal, row.signal_home)).map((row) => row.host_id),
          ),
        );
      const copied = yield* homedElsewhere(replicaD1(dependencies.hosts), hostIds);
      if (copied.length === 0) return [];
      return yield* homedElsewhere(primaryD1(dependencies.hosts), copied);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly ingressHome = Effect.fn("RemoteControlPlane.ingressHome")(
    function* (hostId: string | null): Effect.fn.Return<IngressHome | null, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const signal = dependencies.signal;
      if (!signal) return null;
      const url = signalHttpOrigin(signal.entryUrl);
      const entry = url ? { id: null, url } : null;
      if (hostId === null) return entry;
      const cache = dependencies.routeCache;
      const startedAt = dependencies.now();
      const cached = cache ? yield* cache.lookup<CachedSignalHome>(ingressHomeKey(hostId), startedAt) : null;
      const read = (database: D1Database) =>
        remoteCall(() =>
          database
            .prepare("SELECT ingress_signal_home FROM remote_hosts WHERE host_id = ? LIMIT 1")
            .bind(hostId)
            .first<{ ingress_signal_home: string | null }>(),
        );
      const stored = cached
        ? cached.home
        : (((yield* read(replicaD1(dependencies.hosts))) ?? (yield* read(primaryD1(dependencies.hosts))))
            ?.ingress_signal_home ?? null);
      if (cache && !cached) yield* cache.store<CachedSignalHome>(ingressHomeKey(hostId), { home: stored }, startedAt);
      const home = configuredSignalHome(signal, stored);
      const homeUrl = home ? signalHttpOrigin(home.url) : null;
      return home && homeUrl ? { id: home.id, url: homeUrl } : entry;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueSessionTicket = Effect.fn("RemoteControlPlane.issueSessionTicket")(
    function* (
      this: RemoteControlPlane,
      userId: string,
      sessionId: string,
      clientPublicKey: string,
      authSessionHash?: string,
    ) {
      const dependencies = yield* RemoteDependencies;
      const boundClientPublicKey = yield* remoteValidate(() =>
        requiredText(clientPublicKey, 8_192, "client public key"),
      );
      const now = dependencies.now();
      const source = dependencies.truthSource;
      if (source) {
        const found = yield* this.#objectSessionFor(source, sessionId, userId, authSessionHash ?? null, now);
        return yield* this.#signSessionTicket(userId, found, boundClientPublicKey, now);
      }
      const copy = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT s.session_id, s.user_id AS session_user_id, s.auth_session_hash, s.expires_at, s.ended_at,
                m.membership_id, m.host_id, m.user_id, m.role, m.status, h.auth_epoch, h.signal_home
         FROM remote_sessions s
         JOIN remote_memberships m ON m.membership_id = s.membership_id
         JOIN remote_hosts h ON h.host_id = s.host_id
         WHERE s.session_id = ? AND s.user_id = ? AND (? IS NULL OR s.auth_session_hash = ?) LIMIT 1`,
          )
          .bind(sessionId, userId, authSessionHash ?? null, authSessionHash ?? null)
          .first<SignedInSessionCopy>(),
      );
      const signedIn =
        copy !== null && (yield* sessionsSignedIn(dependencies.database, [copy], now)).has(copy.session_id);
      const session = signedIn ? remoteSessionOfCopy(copy) : null;
      if (session) yield* this.#compareHostTruth(session.host_id, "session-ticket", sessionTicketTruth(session));
      return yield* this.#signSessionTicket(userId, session, boundClientPublicKey, now);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly findSignedInSession = Effect.fn("RemoteControlPlane.findSignedInSession")(
    function* (
      this: RemoteControlPlane,
      input: SignedInAccount & { sessionId: string; boundToAuthSession: boolean },
    ): Effect.fn.Return<SignedInSession | null, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      const source = dependencies.truthSource;
      const tickets = dependencies.ticketTruth;
      const truthInput = {
        account: signedInAccountOf(input),
        sessionId: input.sessionId,
        bound: input.boundToAuthSession,
        now,
      };
      if (source) {
        const truth =
          tickets?.mode === "read" && dependencies.addBackCuts.has("ticket")
            ? yield* tickets.session(truthInput)
            : null;
        if (truth) return yield* this.#truthSessionUsed(truth, now);
        return yield* this.#signedInFromObject(source, input, now);
      }
      const accountSql = signedInAccountSql(input);
      const sessionSignedIn = (
        accounts: Pick<D1Database, "prepare">,
        account: SignedInAccountRow,
        session: SignedInSessionCopy,
      ) =>
        session.auth_session_hash === null || session.auth_session_hash === account.token_hash
          ? Effect.succeed(true)
          : sessionsSignedIn(accounts, [session], now).pipe(Effect.map((signedIn) => signedIn.has(session.session_id)));
      const joined = (
        accounts: Pick<D1Database, "prepare">,
        account: SignedInAccountRow | null,
        session: SignedInSessionCopy | null,
      ) => {
        if (!account) return Effect.succeed(null);
        const owned =
          session !== null &&
          session.session_user_id === account.user_id &&
          (!input.boundToAuthSession || session.auth_session_hash === account.token_hash);
        return (owned ? sessionSignedIn(accounts, account, session) : Effect.succeed(false)).pipe(
          Effect.map((signedIn) => signedInSessionRow(account, signedIn ? session : null)),
        );
      };
      const read = (accounts: Pick<D1Database, "prepare">, hosts: Pick<D1Database, "prepare">) =>
        Effect.all(
          [
            remoteCall(() =>
              accounts
                .prepare(accountSql)
                .bind(...signedInAccountValues(input), now)
                .first<SignedInAccountRow>(),
            ),
            remoteCall(() => hosts.prepare(SIGNED_IN_SESSION_SQL).bind(input.sessionId).first<SignedInSessionCopy>()),
          ],
          { concurrency: "unbounded" },
        ).pipe(Effect.flatMap(([account, session]) => joined(accounts, account, session)));
      const readPrimary = () => read(primaryD1(dependencies.database), primaryD1(dependencies.hosts));
      const select = Effect.gen(function* () {
        const replicaRow = yield* read(
          clientReplicaD1(dependencies.database) ?? replicaD1(dependencies.database),
          clientReplicaD1(dependencies.hosts) ?? replicaD1(dependencies.hosts),
        );
        return replicaRow && remoteSessionSettled(signedInSession(replicaRow).session, now)
          ? replicaRow
          : yield* readPrimary();
      });
      let row: SignedInSessionRow | null;
      if (tickets?.mode === "read") {
        const picked = yield* pickTruth(tickets.session(truthInput), select, tickets.waitMs, () =>
          tickets.count("ticket.slow", now),
        );
        if (picked.truth) {
          const found = picked.truth;
          if (tickets.sampled() && dependencies.schedule) {
            dependencies.schedule(
              readPrimary().pipe(
                Effect.map((verified) => ticketDifferences(signedInTicketRow(verified, now), found)),
                Effect.tap((kinds) => Effect.sync(() => countTicketKinds(tickets, "ticket.verify", kinds, now))),
                Effect.asVoid,
                Effect.catch(() => Effect.sync(() => tickets.count("ticket.verify.failed", now))),
                Effect.provideService(RemoteDependencies, dependencies),
              ),
            );
          }
          return yield* this.#truthSessionUsed(found, now);
        }
        row = picked.row;
      } else {
        row = yield* select;
      }
      if (tickets) {
        rememberSignedInSession(tickets, row);
        if (tickets.mode === "compare" && tickets.sampled() && dependencies.schedule) {
          const expected = signedInTicketRow(row, now);
          dependencies.schedule(
            tickets.session(truthInput).pipe(
              Effect.tap((found) =>
                Effect.sync(() => countTicketKinds(tickets, "ticket.compare", ticketDifferences(expected, found), now)),
              ),
              Effect.asVoid,
            ),
          );
        }
      }
      if (!row) return null;
      const activity = dependencies.sessionTruth?.activity;
      if (activity) {
        activity({
          kind: "auth",
          userId: row.account_user_id,
          sessionId: row.account_session_id,
          lastUsedAt: row.account_last_used_at,
          now,
        });
      } else {
        yield* updateSessionActivity(dependencies.database, row.account_token_hash, row.account_last_used_at, now).pipe(
          Effect.mapError(() => new RemoteOperationError({})),
        );
      }
      return signedInSession(row);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueSignedInSessionTicket = Effect.fn("RemoteControlPlane.issueSignedInSessionTicket")(
    function* (this: RemoteControlPlane, signedIn: SignedInSession, clientPublicKey: string) {
      const dependencies = yield* RemoteDependencies;
      const boundClientPublicKey = yield* remoteValidate(() =>
        requiredText(clientPublicKey, 8_192, "client public key"),
      );
      return yield* this.#signSessionTicket(
        signedIn.userId,
        signedIn.session,
        boundClientPublicKey,
        dependencies.now(),
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #signSessionTicket = Effect.fn("RemoteControlPlane.signSessionTicket")(function* (
    userId: string,
    session: RemoteSessionRow | null,
    clientPublicKey: string,
    now: number,
  ) {
    const dependencies = yield* RemoteDependencies;
    if (!remoteSessionActive(session, now)) {
      return yield* new RemoteControlPlaneError(403, "session_inactive", "The remote session is not active.");
    }
    const signal = dependencies.signal;
    if (!signal) return yield* remoteSignalNotConfigured();
    const home = configuredSignalHome(signal, session.signal_home);
    const issued = yield* dependencies.signer.issue({
      sessionId: session.session_id,
      hostId: session.host_id,
      userId,
      membershipId: session.membership_id,
      role: session.role,
      authEpoch: session.auth_epoch,
      sessionExpiresAt: session.expires_at,
      clientPublicKey,
      ...(home ? { signal: home.id } : {}),
      now,
    });
    return { ...issued, signalUrl: home?.url ?? signal.entryUrl };
  });

  readonly issueWatchTicket = Effect.fn("RemoteControlPlane.issueWatchTicket")(
    function* (
      this: RemoteControlPlane,
      input: {
        watchSessionId: string;
        userId: string;
        hostId: string;
        clientPublicKey: string;
        sessionExpiresAt: number;
      },
    ) {
      const dependencies = yield* RemoteDependencies;
      const membership = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT m.membership_id, m.host_id, m.user_id, m.role, m.status, h.auth_epoch
         FROM remote_memberships m
         JOIN remote_hosts h ON h.host_id = m.host_id
         WHERE m.host_id = ? AND m.user_id = ? AND m.status = 'active' LIMIT 1`,
          )
          .bind(input.hostId, input.userId)
          .first<RemoteMembershipRow & { auth_epoch: number }>(),
      );
      const member = yield* remoteValidate(() => this.#assertRole(membership, ["owner", "admin", "member"]));
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      const issued = yield* dependencies.signer.issueWatch({
        claims: {
          watchSessionId: input.watchSessionId,
          hostId: member.host_id,
          userId: input.userId,
          membershipId: member.membership_id,
          role: member.role,
          authEpoch: member.auth_epoch,
          clientPublicKey: input.clientPublicKey,
        },
        sessionExpiresAt: input.sessionExpiresAt,
        now: dependencies.now(),
      });
      return { ...issued, signalUrl: signal.entryUrl };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly planChanged = Effect.fn("RemoteControlPlane.planChanged")(
    function* (this: RemoteControlPlane, hostId: string): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      yield* this.#hostChanged(hostId, false, "all", "notified-by-caller");
      yield* this.#activeMembersChanged(hostId);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly licenseChanged = Effect.fn("RemoteControlPlane.licenseChanged")(
    function* (
      this: RemoteControlPlane,
      ownerUserId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      yield* this.#ownerHostsChanged(ownerUserId);
      yield* this.#serversChanged(
        `SELECT DISTINCT m.user_id FROM remote_memberships m JOIN remote_hosts h ON h.host_id = m.host_id
          WHERE h.owner_user_id = ? AND m.status = 'active'`,
        ownerUserId,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly removeOwnedHost = Effect.fn("RemoteControlPlane.removeOwnedHost")(
    function* (this: RemoteControlPlane, userId: string, hostId: string) {
      yield* this.#requireRole(hostId, userId, ["owner"]);
      if (yield* this.#isBilled(hostId))
        return yield* new RemoteControlPlaneError(
          409,
          "hosted_server_removal",
          sourceText("error.remote.hostedServerRemoval"),
        );
      yield* this.deleteHost(userId, hostId, true);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly setHostHidden = Effect.fn("RemoteControlPlane.setHostHidden")(
    function* (this: RemoteControlPlane, userId: string, hostId: string, hidden: boolean) {
      const membership = yield* this.#requireRole(hostId, userId, ["owner", "admin", "member"]);
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      yield* remoteCall(() =>
        hostRowWrites(dependencies)
          .prepare(
            `UPDATE remote_memberships SET hidden_at = ?, updated_at = ?
              WHERE membership_id = ? AND status = 'active' AND (hidden_at IS NULL) = ?`,
          )
          .bind(hidden ? now : null, now, membership.membership_id, hidden ? 1 : 0)
          .run(),
      );
      yield* this.#serversChanged("SELECT ? AS user_id", userId);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #moveServerCredits = Effect.fn("RemoteControlPlane.moveServerCredits")(function* (
    this: RemoteControlPlane,
    hosts: D1Database,
    ownerUserId: string,
    hostId: string,
    now: number,
  ): Effect.fn.Return<void, RemoteFailure> {
    const owned = yield* remoteCall(() =>
      hosts
        .prepare("SELECT 1 AS owned FROM remote_hosts WHERE host_id = ?1 AND owner_user_id = ?2")
        .bind(hostId, ownerUserId)
        .first(),
    );
    if (!owned) return;
    const creditMoveId = `server-removed:${crypto.randomUUID()}`;
    const billing = this.#billing;
    yield* remoteCall(() =>
      billing.batch([
        billing
          .prepare(
            `INSERT INTO credit_ledger(
               entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
             )
             SELECT ?1, NULL, ?2, -balance, 'transfer', ?3, ?2, ?4
               FROM (SELECT ${ledgerTenthsSql("server_id", "?2")} AS balance)
              WHERE balance > 0`,
          )
          .bind(`${creditMoveId}:out`, hostId, ownerUserId, now),
        billing
          .prepare(
            `INSERT INTO credit_ledger(
               entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at
             )
             SELECT ?1, ?2, NULL, -amount_tenths, 'transfer', ?2, ?3, ?4 FROM credit_ledger WHERE entry_id = ?5`,
          )
          .bind(`${creditMoveId}:in`, ownerUserId, hostId, now, `${creditMoveId}:out`),
        billing
          .prepare("UPDATE credit_holds SET user_id = ?2, server_id = NULL WHERE server_id = ?1 AND status = 'held'")
          .bind(hostId, ownerUserId),
        billing
          .prepare("UPDATE credit_grants SET user_id = ?2, server_id = NULL WHERE server_id = ?1 AND status = 'active'")
          .bind(hostId, ownerUserId),
      ]),
    );
    billingWalletChanged(ownerUserId);
  });

  readonly deleteHost = Effect.fn("RemoteControlPlane.deleteHost")(
    function* (
      this: RemoteControlPlane,
      ownerUserId: string,
      hostId: string,
      retainIdentity = false,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      yield* this.#moveServerCredits(hostTruthPrimary(dependencies, this.#database), ownerUserId, hostId, now);
      yield* this.#copyObjectSessions(hostId);
      this.#authEventLeases(writes.outbox).unleased = true;
      yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              outboxSql(
                writes.outbox,
                `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
           SELECT lower(hex(randomblob(16))),
                  json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
                  ?, 0, ?
             FROM remote_sessions
            WHERE host_id = ? AND ended_at IS NULL`,
              ),
            )
            .bind(now, now, hostId),
          writes.database
            .prepare(
              outboxSql(
                writes.outbox,
                `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
           SELECT lower(hex(randomblob(16))),
                  json_object('type', 'account-servers-changed', 'userId', user_id),
                  ?, 0, ?
             FROM remote_memberships
            WHERE host_id = ? AND status = 'active'`,
              ),
            )
            .bind(now, now, hostId),
          writes.database
            .prepare(
              "UPDATE remote_hosts SET auth_epoch = auth_epoch + 1, updated_at = ? WHERE host_id = ? AND owner_user_id = ?",
            )
            .bind(now, hostId, ownerUserId),
          this.#authEpochEventStatement(hostId, now, ownerUserId, undefined, undefined, writes),
          writes.outbox === "host"
            ? hostAppsChangeStatement(
                writes,
                { kind: "remove", hostId, fromUserId: ownerUserId, toUserId: null, now },
                { sql: "1 = 1", binds: [] },
              )
            : this.#appsHostChanges
              ? writes.database
                  .prepare(
                    `INSERT INTO apps_host_changes(change_id, kind, host_id, from_user_id, created_at)
                   VALUES (?, 'remove', ?, ?, ?)`,
                  )
                  .bind(crypto.randomUUID(), hostId, ownerUserId, now)
              : writes.database
                  .prepare("UPDATE hosted_sites SET server_id = NULL WHERE server_id = ? AND user_id = ?")
                  .bind(hostId, ownerUserId),
          writes.database
            .prepare(
              "UPDATE webhook_routes SET revoked_at = ? WHERE host_id = ? AND account_id = ? AND revoked_at IS NULL",
            )
            .bind(now, hostId, ownerUserId),
          ...(retainIdentity
            ? [
                writes.database
                  .prepare(
                    "UPDATE remote_hosts SET machine_token_hash = NULL, device_public_key = NULL WHERE host_id = ? AND owner_user_id = ?",
                  )
                  .bind(hostId, ownerUserId),
                writes.database.prepare("DELETE FROM remote_memberships WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM remote_invites WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM slack_workspace_routes WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM discord_guild_routes WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM telegram_chat_routes WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM telegram_link_codes WHERE host_id = ?").bind(hostId),
                writes.database.prepare("DELETE FROM remote_host_key_handovers WHERE host_id = ?").bind(hostId),
              ]
            : [
                writes.database
                  .prepare("DELETE FROM remote_hosts WHERE host_id = ? AND owner_user_id = ?")
                  .bind(hostId, ownerUserId),
              ]),
        ]),
      );
      this.#hostCredentials.forget(hostId);
      yield* this.#purgeRouteCache(hostCacheKeys(hostId));
      yield* this.#hostChanged(hostId, true, "all", "notified-by-caller");
      yield* this.#closeHostSockets(hostId, null);
      yield* this.#moveAppsChanges(writes);
      yield* this.#flushAuthEvents([hostId]);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueHostTicket = Effect.fn("RemoteControlPlane.issueHostTicket")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      placement: {
        signalHome: boolean | null;
        failedSignalUrl: string | null;
        location?: SignalLocation | null;
        country?: string | null;
        preferredSignalHome?: string | null;
      } = {
        signalHome: null,
        failedSignalUrl: null,
      },
    ) {
      const dependencies = yield* RemoteDependencies;
      const host = yield* this.authenticateHost(hostId, machineToken);
      if (!truthCopiedHosts.has(host))
        yield* this.#compareHostTruth(hostId, "host-ticket", {
          host: {
            owner_user_id: host.owner_user_id,
            auth_epoch: host.auth_epoch,
            machine_token_hash: host.machine_token_hash,
            device_public_key: host.device_public_key,
          },
        });
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      if (placement.signalHome === null && host.signal_home !== null)
        yield* remoteCall(() =>
          hostRowWrites(dependencies)
            .prepare("UPDATE remote_hosts SET signal_home = NULL WHERE host_id = ?")
            .bind(hostId)
            .run(),
        ).pipe(
          Effect.andThen(this.#replaceSignalHome(signalHomeKey(hostId), null)),
          Effect.andThen(this.#hostChanged(hostId, true, "access")),
        );
      const home = placement.signalHome
        ? yield* this.#placeHost(host, signal, placement.failedSignalUrl, {
            location: placement.location ?? null,
            country: placement.country ?? null,
            preferred: placement.preferredSignalHome ?? null,
          })
        : null;
      const issued = yield* dependencies.signer.issue({
        sessionId: `host-${hostId}`,
        hostId,
        userId: host.owner_user_id,
        membershipId: `${hostId}:host`,
        role: "host",
        authEpoch: host.auth_epoch,
        sessionExpiresAt: PERSISTENT_SESSION_EXPIRES_AT,
        ...(home ? { signal: home.id } : {}),
        googleMcpDailyUnits: yield* this.#googleMcpDailyUnits(hostId),
        now: dependencies.now(),
      });
      return { ...issued, signalUrl: home?.url ?? signal.entryUrl };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issuePeerTicket = Effect.fn("RemoteControlPlane.issuePeerTicket")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      input: { targetHostId: string; clientPublicKey: string } | { targetHostId: string; keyOnly: true },
    ) {
      const dependencies = yield* RemoteDependencies;
      const host = yield* this.authenticateHost(hostId, machineToken);
      const target = input.targetHostId === hostId ? null : yield* this.#peerHost(input.targetHostId);
      if (!target?.machine_token_hash || target.owner_user_id !== host.owner_user_id)
        return yield* new RemoteControlPlaneError(404, "host_not_found", "The remote host does not exist.");
      if ("keyOnly" in input) return { hostId: target.host_id, hostPublicKey: target.device_public_key ?? null };
      const clientPublicKey = yield* remoteValidate(() =>
        requiredText(input.clientPublicKey, 8_192, "client public key"),
      );
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      const home = configuredSignalHome(signal, target.signal_home);
      const now = dependencies.now();
      const sessionId = `peer-${hostId}-${crypto.randomUUID()}`;
      const expiresAt = now + PEER_SESSION_TTL_MS;
      const issued = yield* dependencies.signer.issue({
        sessionId,
        hostId: target.host_id,
        userId: host.owner_user_id,
        membershipId: `${hostId}:peer`,
        role: "peer",
        authEpoch: target.auth_epoch,
        sessionExpiresAt: expiresAt,
        clientPublicKey,
        peerHostId: hostId,
        ...(home ? { signal: home.id } : {}),
        now,
      });
      return {
        sessionId,
        hostId: target.host_id,
        expiresAt,
        sessionTicket: { ...issued, signalUrl: home?.url ?? signal.entryUrl },
        hostPublicKey: target.device_public_key ?? null,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #peerHost = Effect.fn("RemoteControlPlane.peerHost")(function* (
    this: RemoteControlPlane,
    hostId: string,
  ): Effect.fn.Return<RemoteHostRow | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const row = yield* this.#host(hostId);
    const source = dependencies.truthSource;
    if (!row || !source) return row;
    const answer = yield* source.host(hostId, dependencies.now());
    if (answer.state === "unavailable") return yield* hostTruthUnavailable();
    return answer.state === "valid" ? { ...row, ...answer.host } : null;
  });

  readonly #peerClaimsMatch = Effect.fn("RemoteControlPlane.peerClaimsMatch")(function* (
    this: RemoteControlPlane,
    claims: RemoteResumeClaims,
  ): Effect.fn.Return<boolean, RemoteFailure, RemoteDependencies> {
    if (claims.peerHostId === undefined) return false;
    const [target, peer] = yield* Effect.all([this.#peerHost(claims.hostId), this.#peerHost(claims.peerHostId)], {
      concurrency: 2,
    });
    return peerResumeClaimsMatch(claims, target, peer);
  });

  readonly issueSlackRoute = Effect.fn("RemoteControlPlane.issueSlackRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ ticket: string; teams: string[] }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const signer = dependencies.routeSigner;
      if (!signer) {
        return yield* new RemoteControlPlaneError(503, "slack_not_configured", "Slack routing is not configured.");
      }
      yield* this.assertHostCredential(hostId, machineToken);
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            "SELECT team_id, app_id, connected_at FROM slack_workspace_routes WHERE host_id = ? ORDER BY connected_at DESC LIMIT ?",
          )
          .bind(hostId, SLACK_ROUTE_TEAMS_LIMIT)
          .all<{ team_id: string; app_id: string; connected_at: number }>(),
      );
      const teams = rows.results.map((row) => ({ id: row.team_id, appId: row.app_id, linkedAt: row.connected_at }));
      return {
        ticket: yield* signer.issue({
          audience: SLACK_ROUTE_AUDIENCE,
          claims: { hid: hostId, teams } satisfies Omit<SlackRouteClaims, "aud" | "iat" | "exp">,
          ttlSeconds: SLACK_ROUTE_TTL_SECONDS,
          now: dependencies.now(),
        }),
        teams: teams.map((team) => team.id),
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly validateSlackRoute = Effect.fn("RemoteControlPlane.validateSlackRoute")(
    function* (
      this: RemoteControlPlane,
      input: { hostId: string; teams: SlackRouteTeam[] },
    ): Effect.fn.Return<string[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      if (input.teams.length === 0) return [];
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare("SELECT team_id, app_id, connected_at FROM slack_workspace_routes WHERE host_id = ?")
          .bind(input.hostId)
          .all<{ team_id: string; app_id: string; connected_at: number }>(),
      );
      const linked = new Map(rows.results.map((row) => [row.team_id, row]));
      return input.teams
        .filter((team) => {
          const row = linked.get(team.id);
          return row?.app_id === team.appId && row.connected_at === team.linkedAt;
        })
        .map((team) => team.id);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly routeHost = Effect.fn("RemoteControlPlane.routeHost")(
    function* (
      this: RemoteControlPlane,
      route: IngressRoute,
    ): Effect.fn.Return<string | null, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const cache = dependencies.routeCache;
      const key = routeCacheKey(route);
      const startedAt = dependencies.now();
      const cached = cache ? yield* cache.lookup<CachedRouteHost>(key, startedAt, routeHostPurgedBy) : null;
      if (cached) return cached.hostId;
      const statement = (database: D1Database) =>
        route.platform === "slack"
          ? database
              .prepare("SELECT host_id FROM slack_workspace_routes WHERE team_id = ? AND app_id = ?")
              .bind(route.teamId, route.appId)
          : route.platform === "discord"
            ? database.prepare("SELECT host_id FROM discord_guild_routes WHERE guild_id = ?").bind(route.guildId)
            : route.platform === "telegram"
              ? database
                  .prepare("SELECT host_id FROM telegram_chat_routes WHERE bot_id = ? AND chat_id = ?")
                  .bind(route.botId, route.chatId)
              : database
                  .prepare(
                    `SELECT route.host_id FROM webhook_routes route
                     JOIN remote_hosts host ON host.host_id = route.host_id AND host.owner_user_id = route.account_id
                     WHERE route.route_id = ? AND route.revoked_at IS NULL`,
                  )
                  .bind(route.routeId);
      const read = (database: D1Database) => remoteCall(() => statement(database).first<{ host_id: string }>());
      const row = (yield* read(replicaD1(dependencies.hosts))) ?? (yield* read(primaryD1(dependencies.hosts)));
      if (row) yield* this.#compareHostTruth(row.host_id, "route-host", { host: {} });
      const hostId = row?.host_id ?? null;
      if (cache) yield* cache.store<CachedRouteHost>(key, { hostId }, startedAt);
      return hostId;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly registerWebhookRoute = Effect.fn("RemoteControlPlane.registerWebhookRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      routeId: string,
    ): Effect.fn.Return<{ routeId: string }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const validRouteId = yield* remoteValidate(() => requiredText(routeId, 128, "webhook route ID"));
      if (!WEBHOOK_ROUTE_ID_PATTERN.test(validRouteId))
        return yield* new RemoteControlPlaneError(400, "invalid_webhook_route", "The webhook route is invalid.");
      const host = yield* this.authenticateHost(hostId, machineToken);
      const now = dependencies.now();
      const inserted = yield* remoteCall(() =>
        hostRowWrites(dependencies)
          .prepare(
            `INSERT INTO webhook_routes (route_id, host_id, account_id, connected_at)
             SELECT ?, ?, ?, ?
             WHERE (SELECT COUNT(*) FROM webhook_routes WHERE host_id = ? AND revoked_at IS NULL) < ?
             ON CONFLICT(route_id) DO NOTHING`,
          )
          .bind(validRouteId, hostId, host.owner_user_id, now, hostId, WEBHOOK_ROUTES_LIMIT)
          .run(),
      );
      if (inserted.meta.changes) {
        yield* this.#purgeRouteCache([routeCacheKey({ platform: "webhook", routeId: validRouteId })]);
        return { routeId: validRouteId };
      }
      const existing = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare("SELECT host_id, account_id, revoked_at FROM webhook_routes WHERE route_id = ?")
          .bind(validRouteId)
          .first<{ host_id: string; account_id: string; revoked_at: number | null }>(),
      );
      if (existing) {
        if (existing.revoked_at !== null || existing.host_id !== hostId || existing.account_id !== host.owner_user_id)
          return yield* new RemoteControlPlaneError(
            409,
            "webhook_route_conflict",
            "The webhook route is already registered to another host.",
          );
        return { routeId: validRouteId };
      }
      return yield* new RemoteControlPlaneError(
        409,
        "webhook_route_limit",
        "This host has reached its webhook route limit.",
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly listSignalHomes = Effect.fn("RemoteControlPlane.listSignalHomes")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ homes: RemoteSignalHome[] }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      yield* this.assertHostCredential(hostId, machineToken);
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      return { homes: [...signal.homes].map(([id, url]) => ({ id, url })) };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueWebhookRoute = Effect.fn("RemoteControlPlane.issueWebhookRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ ticket: string; routes: string[] }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      yield* this.assertHostCredential(hostId, machineToken);
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT route_id, connected_at FROM webhook_routes
             WHERE host_id = ? AND revoked_at IS NULL
               AND account_id = (SELECT owner_user_id FROM remote_hosts WHERE host_id = ?)
             ORDER BY connected_at DESC LIMIT ?`,
          )
          .bind(hostId, hostId, WEBHOOK_ROUTES_LIMIT)
          .all<{ route_id: string; connected_at: number }>(),
      );
      const routes = rows.results.map((row) => ({ id: row.route_id, linkedAt: row.connected_at }));
      return {
        ticket: yield* dependencies.signer.issueWebhookRoute({ hostId, routes, now: dependencies.now() }),
        routes: routes.map((route) => route.id),
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueGitHubRoute = Effect.fn("RemoteControlPlane.issueGitHubRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      repositories: Effect.Effect<GitHubRepositoryRoute[], GitHubInstallationTokensError>,
    ): Effect.fn.Return<
      { ticket: string; repositories: GitHubRepositoryRoute[] },
      RemoteFailure | GitHubInstallationTokensError,
      RemoteDependencies
    > {
      const dependencies = yield* RemoteDependencies;
      yield* this.assertHostCredential(hostId, machineToken);
      const routes = yield* repositories;
      return {
        ticket: yield* dependencies.signer.issueGitHubRoute({ hostId, repositories: routes, now: dependencies.now() }),
        repositories: routes,
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly validateWebhookRoute = Effect.fn("RemoteControlPlane.validateWebhookRoute")(
    function* (
      this: RemoteControlPlane,
      input: { hostId: string; routes: WebhookRoute[] },
    ): Effect.fn.Return<string[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      if (input.routes.length === 0) return [];
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            `SELECT route.route_id, route.connected_at FROM webhook_routes route
             JOIN remote_hosts host ON host.host_id = route.host_id AND host.owner_user_id = route.account_id
             WHERE route.host_id = ? AND route.revoked_at IS NULL`,
          )
          .bind(input.hostId)
          .all<{ route_id: string; connected_at: number }>(),
      );
      const linked = new Map(rows.results.map((row) => [row.route_id, row.connected_at]));
      return input.routes.filter((route) => linked.get(route.id) === route.linkedAt).map((route) => route.id);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly disconnectWebhookRoute = Effect.fn("RemoteControlPlane.disconnectWebhookRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      routeId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      yield* this.authenticateHost(hostId, machineToken);
      const validRouteId = yield* remoteValidate(() => requiredText(routeId, 128, "webhook route ID"));
      const now = dependencies.now();
      const [removed] = yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "webhook-route-revoked", routeId: validRouteId, through: now },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM webhook_routes WHERE route_id = ? AND host_id = ? AND revoked_at IS NULL)",
              binds: [validRouteId, hostId],
            },
            writes,
          ),
          writes.database
            .prepare(
              "UPDATE webhook_routes SET revoked_at = ? WHERE route_id = ? AND host_id = ? AND revoked_at IS NULL",
            )
            .bind(now, validRouteId, hostId),
        ]),
      );
      yield* this.#purgeRouteCache([routeCacheKey({ platform: "webhook", routeId: validRouteId })]);
      if (removed?.meta.changes) yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly disconnectSlackWorkspace = Effect.fn("RemoteControlPlane.disconnectSlackWorkspace")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      teamId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      yield* this.authenticateHost(hostId, machineToken);
      const link = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare("SELECT app_id FROM slack_workspace_routes WHERE team_id = ? AND host_id = ?")
          .bind(teamId, hostId)
          .first<{ app_id: string }>(),
      );
      if (!link) return;
      const now = dependencies.now();
      yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "slack-route-revoked", appId: link.app_id, teamId, through: now },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM slack_workspace_routes WHERE team_id = ? AND host_id = ?)",
              binds: [teamId, hostId],
            },
            writes,
          ),
          writes.database
            .prepare("DELETE FROM slack_workspace_routes WHERE team_id = ? AND host_id = ?")
            .bind(teamId, hostId),
        ]),
      );
      yield* this.#purgeRouteCache([routeCacheKey({ platform: "slack", appId: link.app_id, teamId })]);
      yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly removeSlackWorkspace = Effect.fn("RemoteControlPlane.removeSlackWorkspace")(
    function* (
      this: RemoteControlPlane,
      removal: { appId: string; teamId: string; removedAt: number },
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const { appId, teamId, removedAt } = removal;
      const now = dependencies.now();
      const [queued] = yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "slack-route-revoked", appId, teamId, through: removedAt - 1 },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM slack_workspace_routes WHERE team_id = ? AND app_id = ? AND connected_at < ?)",
              binds: [teamId, appId, removedAt],
            },
            writes,
          ),
          writes.database
            .prepare("DELETE FROM slack_workspace_routes WHERE team_id = ? AND app_id = ? AND connected_at < ?")
            .bind(teamId, appId, removedAt),
        ]),
      );
      yield* this.#purgeRouteCache([routeCacheKey({ platform: "slack", appId, teamId })]);
      if (queued?.meta.changes) yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueDiscordRoute = Effect.fn("RemoteControlPlane.issueDiscordRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ ticket: string }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const signer = dependencies.discordRouteSigner;
      if (!signer) {
        return yield* new RemoteControlPlaneError(503, "discord_not_configured", "Discord routing is not configured.");
      }
      yield* this.assertHostCredential(hostId, machineToken);
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            "SELECT guild_id, connected_at FROM discord_guild_routes WHERE host_id = ? ORDER BY connected_at DESC LIMIT ?",
          )
          .bind(hostId, DISCORD_ROUTE_GUILDS_LIMIT)
          .all<{ guild_id: string; connected_at: number }>(),
      );
      const guilds = rows.results.map((row) => ({ id: row.guild_id, linkedAt: row.connected_at }));
      return { ticket: yield* signer.issue({ hostId, guilds, now: dependencies.now() }) };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly validateDiscordRoute = Effect.fn("RemoteControlPlane.validateDiscordRoute")(
    function* (
      this: RemoteControlPlane,
      input: { hostId: string; guilds: DiscordRouteGuild[] },
    ): Effect.fn.Return<string[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      if (input.guilds.length === 0) return [];
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare("SELECT guild_id, connected_at FROM discord_guild_routes WHERE host_id = ?")
          .bind(input.hostId)
          .all<{ guild_id: string; connected_at: number }>(),
      );
      const linked = new Map(rows.results.map((row) => [row.guild_id, row.connected_at]));
      return input.guilds.filter((guild) => linked.get(guild.id) === guild.linkedAt).map((guild) => guild.id);
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly disconnectDiscordGuild = Effect.fn("RemoteControlPlane.disconnectDiscordGuild")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      guildId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      yield* this.authenticateHost(hostId, machineToken);
      const now = dependencies.now();
      const [queued] = yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "discord-route-revoked", guildId, through: now },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM discord_guild_routes WHERE guild_id = ? AND host_id = ?)",
              binds: [guildId, hostId],
            },
            writes,
          ),
          writes.database
            .prepare("DELETE FROM discord_guild_routes WHERE guild_id = ? AND host_id = ?")
            .bind(guildId, hostId),
        ]),
      );
      yield* this.#purgeRouteCache([routeCacheKey({ platform: "discord", guildId })]);
      if (queued?.meta.changes) yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly removeDiscordGuild = Effect.fn("RemoteControlPlane.removeDiscordGuild")(
    function* (this: RemoteControlPlane, guildId: string): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const now = dependencies.now();
      const [queued] = yield* remoteCall(() =>
        writes.database.batch([
          this.#authEventStatement(
            { type: "discord-route-revoked", guildId, through: now },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM discord_guild_routes WHERE guild_id = ?)",
              binds: [guildId],
            },
            writes,
          ),
          writes.database.prepare("DELETE FROM discord_guild_routes WHERE guild_id = ?").bind(guildId),
        ]),
      );
      yield* this.#purgeRouteCache([routeCacheKey({ platform: "discord", guildId })]);
      if (queued?.meta.changes) yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly reconcileDiscordGuilds = Effect.fn("RemoteControlPlane.reconcileDiscordGuilds")(
    function* (
      this: RemoteControlPlane,
      input: { guilds: readonly string[]; before: number },
    ): Effect.fn.Return<number, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      const member = new Set(input.guilds);
      const rows = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare("SELECT guild_id, connected_at FROM discord_guild_routes WHERE connected_at < ?")
          .bind(input.before)
          .all<{ guild_id: string; connected_at: number }>(),
      );
      const stale = rows.results.filter((row) => !member.has(row.guild_id));
      if (stale.length === 0) return 0;
      const now = dependencies.now();
      yield* remoteCall(() =>
        writes.database.batch(
          stale.flatMap((row) => [
            this.#authEventStatement(
              { type: "discord-route-revoked", guildId: row.guild_id, through: now },
              now,
              {
                sql: "EXISTS (SELECT 1 FROM discord_guild_routes WHERE guild_id = ? AND connected_at = ?)",
                binds: [row.guild_id, row.connected_at],
              },
              writes,
            ),
            writes.database
              .prepare("DELETE FROM discord_guild_routes WHERE guild_id = ? AND connected_at = ?")
              .bind(row.guild_id, row.connected_at),
          ]),
        ),
      );
      yield* this.#purgeRouteCache(stale.map((row) => routeCacheKey({ platform: "discord", guildId: row.guild_id })));
      yield* this.#flushAuthEvents();
      return stale.length;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueTelegramLinkCode = Effect.fn("RemoteControlPlane.issueTelegramLinkCode")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ botUsername: string; code: string; expiresAt: number }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const telegram = dependencies.telegram;
      if (!telegram) return yield* telegramNotConfigured();
      const host = yield* this.authenticateHost(hostId, machineToken);
      const now = dependencies.now();
      const code = randomToken();
      const codeHash = yield* sha256(code).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const expiresAt = now + TELEGRAM_LINK_CODE_TTL_SECONDS * 1_000;
      const hostWrites = hostRowWrites(dependencies);
      const [, created] = yield* remoteCall(() =>
        hostWrites.batch([
          hostWrites.prepare("DELETE FROM telegram_link_codes WHERE host_id = ? AND expires_at <= ?").bind(hostId, now),
          hostWrites
            .prepare(
              `INSERT INTO telegram_link_codes(code_hash, bot_id, host_id, account_id, expires_at)
           SELECT ?, ?, ?, ?, ?
           WHERE (SELECT COUNT(*) FROM telegram_link_codes WHERE host_id = ? AND expires_at > ?) < ?`,
            )
            .bind(
              codeHash,
              telegram.botId,
              hostId,
              host.owner_user_id,
              expiresAt,
              hostId,
              now,
              MAX_TELEGRAM_LINK_CODES_PER_HOST,
            ),
        ]),
      );
      if (!d1Wrote(created)) {
        return yield* new RemoteControlPlaneError(
          429,
          "telegram_link_limit",
          "Use an open Telegram link or let it expire before you ask for another one.",
        );
      }
      return { botUsername: telegram.botUsername, code, expiresAt };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly linkTelegramChat = Effect.fn("RemoteControlPlane.linkTelegramChat")(
    function* (
      this: RemoteControlPlane,
      input: { botId: string; chatId: string; code: string },
    ): Effect.fn.Return<TelegramChatLink, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      if (!dependencies.telegram) return yield* telegramNotConfigured();
      if (
        !TELEGRAM_BOT_ID_PATTERN.test(input.botId) ||
        !TELEGRAM_CHAT_ID_PATTERN.test(input.chatId) ||
        !TELEGRAM_LINK_CODE_PATTERN.test(input.code)
      ) {
        return yield* invalid("Telegram link");
      }
      const codeHash = yield* sha256(input.code).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const now = dependencies.now();
      const state = yield* this.#telegramLinkState(codeHash, input, now);
      if ("hostId" in state) return state;
      const hostId = state.host_id;
      const [, used] = yield* remoteCall(() =>
        writes.database.batch([
          writes.database
            .prepare(
              `INSERT INTO telegram_chat_routes(bot_id, chat_id, host_id, account_id, linked_at)
           SELECT ?, ?, ?, ?, ?
           WHERE EXISTS (
               SELECT 1 FROM telegram_link_codes
                WHERE code_hash = ? AND bot_id = ? AND chat_id IS NULL AND expires_at > ?
             )
             AND (
               SELECT COUNT(*) FROM telegram_chat_routes WHERE host_id = ? AND NOT (bot_id = ? AND chat_id = ?)
             ) < ?
           ON CONFLICT(bot_id, chat_id) DO UPDATE SET
             host_id = excluded.host_id, account_id = excluded.account_id, linked_at = excluded.linked_at
           WHERE telegram_chat_routes.account_id = excluded.account_id OR excluded.chat_id NOT LIKE '-%'`,
            )
            .bind(
              input.botId,
              input.chatId,
              hostId,
              state.account_id,
              now,
              codeHash,
              input.botId,
              now,
              hostId,
              input.botId,
              input.chatId,
              TELEGRAM_ROUTE_CHATS_LIMIT,
            ),
          writes.database
            .prepare(
              `UPDATE telegram_link_codes SET chat_id = ?, linked_at = ?
            WHERE code_hash = ? AND chat_id IS NULL
              AND EXISTS (
                SELECT 1 FROM telegram_chat_routes WHERE bot_id = ? AND chat_id = ? AND host_id = ? AND linked_at = ?
              )`,
            )
            .bind(input.chatId, now, codeHash, input.botId, input.chatId, hostId, now),
          this.#authEventStatement(
            { type: "telegram-route-revoked", botId: input.botId, chatId: input.chatId, through: now - 1 },
            now,
            {
              sql: "EXISTS (SELECT 1 FROM telegram_link_codes WHERE code_hash = ? AND chat_id = ? AND linked_at = ?)",
              binds: [codeHash, input.chatId, now],
            },
            writes,
          ),
        ]),
      );
      if (d1Wrote(used)) {
        yield* this.#purgeRouteCache([
          routeCacheKey({ platform: "telegram", botId: input.botId, chatId: input.chatId }),
        ]);
        yield* this.#flushAuthEvents();
        return { hostId, linkedAt: now };
      }
      const current = yield* this.#telegramLinkState(codeHash, input, now);
      if ("hostId" in current) return current;
      return yield* telegramLinkInvalid();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueTelegramRoute = Effect.fn("RemoteControlPlane.issueTelegramRoute")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<{ ticket: string; chats: string[] }, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const signer = dependencies.routeSigner;
      if (!signer || !dependencies.telegram) return yield* telegramNotConfigured();
      yield* this.assertHostCredential(hostId, machineToken);
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare(
            "SELECT bot_id, chat_id, linked_at FROM telegram_chat_routes WHERE host_id = ? ORDER BY linked_at DESC LIMIT ?",
          )
          .bind(hostId, TELEGRAM_ROUTE_CHATS_LIMIT)
          .all<{ bot_id: string; chat_id: string; linked_at: number }>(),
      );
      const chats: TelegramRouteChat[] = rows.results.map((row) => ({
        id: row.chat_id,
        botId: row.bot_id,
        linkedAt: row.linked_at,
      }));
      return {
        ticket: yield* signer.issue({
          audience: TELEGRAM_ROUTE_AUDIENCE,
          claims: { hid: hostId, chats } satisfies Omit<TelegramRouteClaims, "aud" | "iat" | "exp">,
          ttlSeconds: TELEGRAM_ROUTE_TTL_SECONDS,
          now: dependencies.now(),
        }),
        chats: chats.map((chat) => chat.id),
      };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly issueIngressTickets = Effect.fn("RemoteControlPlane.issueIngressTickets")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      wanted: ReadonlySet<IngressTicketRoute>,
      homeRequest: IngressHomeRequest | null = null,
    ) {
      const dependencies = yield* RemoteDependencies;
      const host = yield* this.authenticateHost(hostId, machineToken);
      const signal = dependencies.signal;
      if (!signal) return yield* remoteSignalNotConfigured();
      const routeSigner = dependencies.routeSigner;
      const discordSigner = dependencies.discordRouteSigner;
      const configured: Record<IngressTicketRoute, boolean> = {
        slack: routeSigner !== null,
        discord: discordSigner !== null,
        telegram: routeSigner !== null && dependencies.telegram !== null,
        webhook: true,
      };
      const reads = INGRESS_TICKET_ROUTES.filter((route) => wanted.has(route) && configured[route]);
      const cut = dependencies.addBackCuts.has("ingress");
      const hostWrittenRoutes = reads.every((route) => route === "webhook" || route === "telegram");
      const routeReads: Pick<D1Database, "prepare" | "batch"> =
        cut && hostWrittenRoutes ? (clientReplicaD1(dependencies.hosts) ?? dependencies.hosts) : dependencies.hosts;
      const statements = reads.map((route) =>
        cut
          ? routeReads
              .prepare(INGRESS_OWNER_ROUTE_QUERIES[route])
              .bind(...ingressOwnerRouteBindings(route, hostId, host.owner_user_id))
          : dependencies.hosts.prepare(INGRESS_ROUTE_QUERIES[route]).bind(...ingressRouteBindings(route, hostId)),
      );
      const [results, homeRow] = yield* Effect.all(
        [
          statements.length === 0
            ? Effect.succeed([])
            : remoteCall(() => routeReads.batch<IngressRouteRow>(statements)),
          this.#ingressHomeRow(hostId),
        ],
        { concurrency: "unbounded" },
      );
      const rowsOf = (route: IngressTicketRoute): IngressRouteRow[] => results[reads.indexOf(route)]?.results ?? [];
      const now = dependencies.now();
      const routes: IngressTicketResults = {};
      if (wanted.has("slack"))
        if (!routeSigner) routes.slack = { error: "slack_not_configured" };
        else {
          const teams = rowsOf("slack").map((row) => ({ id: row.id, appId: row.parent_id, linkedAt: row.linked_at }));
          routes.slack = {
            ticket: yield* routeSigner.issue({
              audience: SLACK_ROUTE_AUDIENCE,
              claims: { hid: hostId, teams } satisfies Omit<SlackRouteClaims, "aud" | "iat" | "exp">,
              ttlSeconds: SLACK_ROUTE_TTL_SECONDS,
              now,
            }),
            teams: teams.map((team) => team.id),
          };
        }
      if (wanted.has("discord"))
        if (!discordSigner) routes.discord = { error: "discord_not_configured" };
        else {
          const guilds = rowsOf("discord").map((row) => ({ id: row.id, linkedAt: row.linked_at }));
          routes.discord = { ticket: yield* discordSigner.issue({ hostId, guilds, now }) };
        }
      if (wanted.has("telegram"))
        if (!routeSigner || !dependencies.telegram) routes.telegram = { error: "telegram_not_configured" };
        else {
          const chats: TelegramRouteChat[] = rowsOf("telegram").map((row) => ({
            id: row.id,
            botId: row.parent_id,
            linkedAt: row.linked_at,
          }));
          routes.telegram = {
            ticket: yield* routeSigner.issue({
              audience: TELEGRAM_ROUTE_AUDIENCE,
              claims: { hid: hostId, chats } satisfies Omit<TelegramRouteClaims, "aud" | "iat" | "exp">,
              ttlSeconds: TELEGRAM_ROUTE_TTL_SECONDS,
              now,
            }),
            chats: chats.map((chat) => chat.id),
          };
        }
      if (wanted.has("webhook")) {
        const webhookRoutes = rowsOf("webhook").map((row) => ({ id: row.id, linkedAt: row.linked_at }));
        routes.webhook = {
          ticket: yield* dependencies.signer.issueWebhookRoute({ hostId, routes: webhookRoutes, now }),
          routes: webhookRoutes.map((route) => route.id),
        };
      }
      const home = homeRow ? ingressTicketHome(signal, homeRequest, homeRow) : null;
      const homeId = home?.id ?? null;
      if (homeRow && homeRequest !== "keep" && homeRow.ingress_signal_home !== homeId)
        yield* remoteCall(() =>
          hostRowWrites(dependencies)
            .prepare("UPDATE remote_hosts SET ingress_signal_home = ? WHERE host_id = ?")
            .bind(homeId, hostId)
            .run(),
        ).pipe(Effect.andThen(this.#replaceSignalHome(ingressHomeKey(hostId), homeId)));
      const issued = yield* dependencies.signer.issue({
        sessionId: `host-${hostId}`,
        hostId,
        userId: host.owner_user_id,
        membershipId: `${hostId}:host`,
        role: "host",
        authEpoch: host.auth_epoch,
        sessionExpiresAt: PERSISTENT_SESSION_EXPIRES_AT,
        ...(home ? { signal: home.id } : {}),
        now,
      });
      return { ...issued, signalUrl: home?.url ?? signal.entryUrl, routes };
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly validateTelegramRoute = Effect.fn("RemoteControlPlane.validateTelegramRoute")(
    function* (
      this: RemoteControlPlane,
      input: { hostId: string; chats: TelegramRouteChat[] },
    ): Effect.fn.Return<TelegramRouteChat[], RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      if (input.chats.length === 0) return [];
      const rows = yield* remoteCall(() =>
        dependencies.hosts
          .prepare("SELECT bot_id, chat_id, linked_at FROM telegram_chat_routes WHERE host_id = ?")
          .bind(input.hostId)
          .all<{ bot_id: string; chat_id: string; linked_at: number }>(),
      );
      const linked = new Map(rows.results.map((row) => [`${row.bot_id}:${row.chat_id}`, row.linked_at]));
      return input.chats
        .filter((chat) => linked.get(`${chat.botId}:${chat.id}`) === chat.linkedAt)
        .map((chat) => ({ id: chat.id, botId: chat.botId, linkedAt: chat.linkedAt }));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly disconnectTelegramChat = Effect.fn("RemoteControlPlane.disconnectTelegramChat")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      chatId: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const writes = authEventWrites(dependencies);
      if (!TELEGRAM_CHAT_ID_PATTERN.test(chatId)) return yield* invalid("Telegram chat ID");
      yield* this.authenticateHost(hostId, machineToken);
      const links = yield* remoteCall(() =>
        hostTruthPrimary(dependencies, dependencies.database)
          .prepare("SELECT bot_id FROM telegram_chat_routes WHERE chat_id = ? AND host_id = ?")
          .bind(chatId, hostId)
          .all<{ bot_id: string }>(),
      );
      if (links.results.length === 0) return;
      const now = dependencies.now();
      yield* remoteCall(() =>
        writes.database.batch([
          ...links.results.map((link) =>
            this.#authEventStatement(
              { type: "telegram-route-revoked", botId: link.bot_id, chatId, through: now },
              now,
              {
                sql: "EXISTS (SELECT 1 FROM telegram_chat_routes WHERE bot_id = ? AND chat_id = ? AND host_id = ?)",
                binds: [link.bot_id, chatId, hostId],
              },
              writes,
            ),
          ),
          writes.database
            .prepare("DELETE FROM telegram_chat_routes WHERE chat_id = ? AND host_id = ?")
            .bind(chatId, hostId),
        ]),
      );
      yield* this.#purgeRouteCache(
        links.results.map((link) => routeCacheKey({ platform: "telegram", botId: link.bot_id, chatId })),
      );
      yield* this.#flushAuthEvents();
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly authenticateHost = Effect.fn("RemoteControlPlane.authenticateHost")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<RemoteHostRow, RemoteFailure, RemoteDependencies> {
      const provided = yield* sha256(machineToken).pipe(
        Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
      );
      const source = (yield* RemoteDependencies).truthSource;
      if (source) return yield* this.#objectHost(source, hostId, provided);
      const stored = yield* this.#storedHost(hostId, provided);
      const truth = stored ? null : yield* this.#truthHost(hostId, provided);
      const host = stored ? stored.host : (truth ?? (yield* this.#host(hostId)));
      if (!host) yield* this.#compareHostTruth(hostId, "host-ticket", { host: null });
      if (!host || !machineTokenMatches(host, provided)) {
        return yield* new RemoteControlPlaneError(401, "host_unauthorized", "The host credential is invalid.");
      }
      return host;
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly assertHostCredential = Effect.fn("RemoteControlPlane.assertHostCredential")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      yield* this.#assertHostHash(hostId, yield* hostCredentialHash(machineToken));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly checkHostSession = Effect.fn("RemoteControlPlane.checkHostSession")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      machineToken: string,
      sessionId: string,
    ): Effect.fn.Return<Effect.Effect<boolean, RemoteFailure>, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const provided = yield* hostCredentialHash(machineToken);
      const source = dependencies.truthSource;
      const now = dependencies.now();
      const joined =
        source && !this.#hostCredentials.accepts(hostId, provided, now)
          ? yield* source.hostSessions(
              hostId,
              [sessionId],
              now,
              (host) => host.state === "valid" && machineTokenMatches(host.host, provided),
            )
          : null;
      if (!joined) {
        yield* this.#assertHostHash(hostId, provided);
        return this.sessionOpen(hostId, sessionId);
      }
      yield* this.#acceptObjectHost(hostId, provided, joined.host);
      const session = joined.sessions.get(sessionId) ?? { state: "unavailable" };
      return this.#objectSessionOpen(hostId, sessionId, session, now).pipe(Effect.provide(this.#layer));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #acceptObjectHost = Effect.fn("RemoteControlPlane.acceptObjectHost")(function* (
    this: RemoteControlPlane,
    hostId: string,
    provided: string,
    answer: SourceHost,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    if (answer.state === "unavailable") return yield* hostTruthUnavailable();
    if (answer.state !== "valid" || !machineTokenMatches(answer.host, provided)) {
      return yield* new RemoteControlPlaneError(401, "host_unauthorized", "The host credential is invalid.");
    }
    const dependencies = yield* RemoteDependencies;
    const now = dependencies.now();
    this.#hostCredentials.remember(hostId, provided, now);
    const hostTruth = dependencies.hostTruth;
    if (!hostTruth || answer.recalled) return;
    const kept = hostTruth.keepCredential(hostId, provided, now);
    if (dependencies.schedule) dependencies.schedule(kept);
    else yield* kept;
  });

  readonly #assertHostHash = Effect.fn("RemoteControlPlane.assertHostHash")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      provided: string,
    ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      if (this.#hostCredentials.accepts(hostId, provided, dependencies.now())) return;
      const source = dependencies.truthSource;
      if (source) return yield* this.#objectHostCredential(source, hostId, provided);
      const stored = yield* this.#storedHost(hostId, provided);
      const truth = stored ? null : yield* this.#truthHost(hostId, provided);
      const replica = stored || truth ? null : yield* this.#host(hostId, "replica");
      const host = stored
        ? stored.host
        : (truth ??
          (replica && machineTokenMatches(replica, provided) ? replica : yield* this.#host(hostId, "primary")));
      if (!host || !machineTokenMatches(host, provided)) {
        return yield* new RemoteControlPlaneError(401, "host_unauthorized", "The host credential is invalid.");
      }
      this.#hostCredentials.remember(hostId, provided, dependencies.now());
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly sessionOpen = Effect.fn("RemoteControlPlane.sessionOpen")(
    function* (
      this: RemoteControlPlane,
      hostId: string,
      sessionId: string,
    ): Effect.fn.Return<boolean, RemoteFailure, RemoteDependencies> {
      const dependencies = yield* RemoteDependencies;
      const now = dependencies.now();
      const source = dependencies.truthSource;
      if (source) {
        return yield* this.#objectSessionOpen(hostId, sessionId, yield* source.session(hostId, sessionId, now), now);
      }
      const copies = yield* this.#hostCopies(hostCopyRequest(hostId, { sessions: [sessionId] }), now);
      if (copies) {
        const copy = copies.sessions.get(sessionId);
        if (!copy || !sessionCopyOpen(copy.value, hostId, now)) return false;
        return (yield* this.#signInLive([copy], now)).has(sessionId);
      }
      const open = (database: D1Database) =>
        remoteCall(() =>
          database
            .prepare(
              `SELECT s.session_id, s.user_id AS session_user_id, s.auth_session_hash FROM remote_sessions s
           JOIN remote_memberships m
             ON m.membership_id = s.membership_id AND m.host_id = s.host_id AND m.status = 'active'
          WHERE s.session_id = ? AND s.host_id = ? AND s.ended_at IS NULL AND s.expires_at > ?
          LIMIT 1`,
            )
            .bind(sessionId, hostId, now)
            .first<SessionSignIn>(),
        );
      const openOn = (hosts: D1Database, accounts: D1Database) =>
        Effect.gen(function* () {
          const session = yield* open(hosts);
          return session !== null && (yield* sessionsSignedIn(accounts, [session], now)).has(sessionId);
        });
      if (yield* openOn(replicaD1(dependencies.hosts), replicaD1(dependencies.database))) return true;
      return yield* openOn(primaryD1(dependencies.hosts), primaryD1(dependencies.database));
    },
    (operation) => operation.pipe(Effect.provide(this.#layer)),
  ).bind(this);

  readonly #requireRole = Effect.fn("RemoteControlPlane.requireRole")(function* (
    this: RemoteControlPlane,
    hostId: string,
    userId: string,
    roles: RemoteMemberRole[],
    reads: "request" | "replica" | "written" = "request",
  ): Effect.fn.Return<RemoteMembershipRow, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const truth = dependencies.membershipTruth;
    if (truth?.mode === "read" && reads !== "written") {
      const answer = yield* truth.read(hostId, userId, dependencies.now(), reads === "replica" ? "cache" : "none");
      if (answer.state === "unavailable") return yield* hostTruthUnavailable();
      const found = answer.membership;
      return yield* remoteValidate(() =>
        this.#assertRole(found && { ...found, host_id: hostId, user_id: userId, status: "active" }, roles),
      );
    }
    const compared = <Row extends RemoteMembershipRow | null>(row: Row): Row => {
      if (truth?.mode === "compare") {
        truth.compare(hostId, userId, row && { membership_id: row.membership_id, role: row.role }, dependencies.now());
      }
      return row;
    };
    const membership = (database: D1Database) =>
      remoteCall(() =>
        database
          .prepare(
            `SELECT membership_id, host_id, user_id, role, status
           FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active' LIMIT 1`,
          )
          .bind(hostId, userId)
          .first<RemoteMembershipRow>(),
      );
    const hostTruth = dependencies.hostTruthDatabase;
    if (reads === "replica") {
      const replica = yield* membership(replicaD1(hostTruth ?? dependencies.database));
      if (replica && roles.includes(replica.role)) return compared(replica);
    }
    const row = compared(
      yield* membership(
        hostTruthPrimary(dependencies, reads === "replica" ? primaryD1(dependencies.database) : dependencies.database),
      ),
    );
    return yield* remoteValidate(() => this.#assertRole(row, roles));
  });

  readonly #telegramLinkState = Effect.fn("RemoteControlPlane.telegramLinkState")(function* (
    this: RemoteControlPlane,
    codeHash: string,
    input: { botId: string; chatId: string },
    now: number,
  ): Effect.fn.Return<TelegramChatLink | TelegramLinkCodeRow, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const code = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(
          "SELECT bot_id, host_id, account_id, expires_at, chat_id FROM telegram_link_codes WHERE code_hash = ? LIMIT 1",
        )
        .bind(codeHash)
        .first<TelegramLinkCodeRow>(),
    );
    if (
      !code ||
      code.expires_at <= now ||
      code.bot_id !== input.botId ||
      (code.chat_id !== null && code.chat_id !== input.chatId)
    ) {
      return yield* telegramLinkInvalid();
    }
    const route = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(
          "SELECT host_id, account_id, linked_at FROM telegram_chat_routes WHERE bot_id = ? AND chat_id = ? LIMIT 1",
        )
        .bind(input.botId, input.chatId)
        .first<{ host_id: string; account_id: string; linked_at: number }>(),
    );
    if (code.chat_id !== null) {
      if (route?.host_id === code.host_id) return { hostId: route.host_id, linkedAt: route.linked_at };
      return yield* telegramLinkInvalid();
    }
    if (route && route.account_id !== code.account_id && isTelegramGroupChat(input.chatId)) {
      return yield* new RemoteControlPlaneError(
        409,
        "telegram_chat_taken",
        "Another OpenBot server answers this Telegram chat. Disconnect it there first.",
      );
    }
    if (route?.host_id === code.host_id) {
      yield* remoteCall(() =>
        authEventWrites(dependencies)
          .database.prepare(
            "UPDATE telegram_link_codes SET chat_id = ?, linked_at = ? WHERE code_hash = ? AND chat_id IS NULL",
          )
          .bind(input.chatId, route.linked_at, codeHash)
          .run(),
      );
      return { hostId: route.host_id, linkedAt: route.linked_at };
    }
    const linked = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare("SELECT COUNT(*) AS count FROM telegram_chat_routes WHERE host_id = ?")
        .bind(code.host_id)
        .first<{ count: number }>(),
    );
    if ((linked?.count ?? 0) >= TELEGRAM_ROUTE_CHATS_LIMIT) {
      return yield* new RemoteControlPlaneError(
        409,
        "telegram_chat_limit",
        `A server can link up to ${TELEGRAM_ROUTE_CHATS_LIMIT} Telegram chats.`,
      );
    }
    return code;
  });

  readonly #memberSeat = Effect.fn("RemoteControlPlane.memberSeat")(function* (
    this: RemoteControlPlane,
    hostId: string,
    userId: string,
  ): Effect.fn.Return<MemberSeat, RemoteFailure, RemoteDependencies> {
    const license = yield* this.#ownerLicense(hostId);
    const { limit, fromLicense } = yield* this.#memberLimit(hostId, license);
    const licenseBinds = license ? [license.ownerId, userId, license.ownerId, license.ownerId, license.users] : null;
    if (fromLicense && licenseBinds) {
      return { sql: LICENSE_SEAT_AVAILABLE_SQL, binds: licenseBinds, limit, memberBinds: null, licenseBinds };
    }
    const memberBinds = [hostId, userId, hostId, limit];
    if (!licenseBinds) return { sql: MEMBER_SEAT_AVAILABLE_SQL, binds: memberBinds, limit, memberBinds, licenseBinds };
    return {
      sql: `(${MEMBER_SEAT_AVAILABLE_SQL} AND ${LICENSE_SEAT_AVAILABLE_SQL})`,
      binds: [...memberBinds, ...licenseBinds],
      limit,
      memberBinds,
      licenseBinds,
    };
  });

  readonly #requireMemberSeat = Effect.fn("RemoteControlPlane.requireMemberSeat")(function* (
    this: RemoteControlPlane,
    seat: MemberSeat,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const available = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(
          `SELECT ${seat.memberBinds ? MEMBER_SEAT_AVAILABLE_SQL : "1"} AS member, ${seat.licenseBinds ? LICENSE_SEAT_AVAILABLE_SQL : "1"} AS license`,
        )
        .bind(...(seat.memberBinds ?? []), ...(seat.licenseBinds ?? []))
        .first<{ member: number; license: number }>(),
    );
    if (!available?.member) return yield* memberLimitReached(seat.limit);
    if (!available.license) return yield* licenseUsersFull();
  });

  readonly #activeMembersChanged = Effect.fn("RemoteControlPlane.activeMembersChanged")(function* (
    this: RemoteControlPlane,
    hostId: string,
    hostStateSynced = false,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const truth = dependencies.membershipTruth;
    if (
      hostStateSynced &&
      truth?.mode === "read" &&
      dependencies.addBackCuts.has("members") &&
      pushesServerNotices(dependencies)
    ) {
      const now = dependencies.now();
      const members = yield* truth.members(hostId, now);
      if (members.state === "unavailable") return;
      return yield* this.#sendServersChanged(members.userIds, members.bookmark, now);
    }
    yield* this.#serversChanged(
      "SELECT user_id FROM remote_memberships WHERE host_id = ? AND status = 'active'",
      hostId,
    );
  });

  readonly #hostPictureChanged = Effect.fn("RemoteControlPlane.hostPictureChanged")(function* (
    this: RemoteControlPlane,
    hostId: string,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (!dependencies.accountLive) return;
    yield* this.#activeMembersChanged(hostId).pipe(Effect.ignore);
  });

  readonly #serversChanged = Effect.fn("RemoteControlPlane.serversChanged")(function* (
    this: RemoteControlPlane,
    usersSql: string,
    bind: string,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const now = dependencies.now();
    if (pushesServerNotices(dependencies)) {
      const read = yield* remoteCall(async () => {
        const session = (dependencies.hostTruthDatabase ?? dependencies.database).withSession("first-primary");
        const users = await session.prepare(usersSql).bind(bind).all<{ user_id: string }>();
        return {
          userIds: users.results.map((row) => row.user_id),
          bookmark: dependencies.hostTruthDatabase ? null : session.getBookmark(),
        };
      });
      return yield* this.#sendServersChanged(read.userIds, read.bookmark, now);
    }
    const writes = authEventWrites(dependencies);
    this.#authEventLeases(writes.outbox).unleased = true;
    yield* remoteCall(() =>
      writes.database
        .prepare(
          outboxSql(
            writes.outbox,
            `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
           SELECT lower(hex(randomblob(16))), json_object('type', 'account-servers-changed', 'userId', user_id), ?, 0, ?
             FROM (${usersSql})`,
          ),
        )
        .bind(now, now, bind)
        .run(),
    );
    yield* this.#flushAuthEvents();
  });

  readonly #sendServersChanged = Effect.fn("RemoteControlPlane.sendServersChanged")(function* (
    userIds: readonly string[],
    bookmark: string | null,
    now: number,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const delivery = Effect.suspend(() =>
      pushServersChanged({
        database: dependencies.database,
        webhookUrls: dependencies.webhookUrls,
        webhookSecret: dependencies.webhookSecret,
        accountLive: dependencies.accountLive,
        serverWallets: dependencies.serverWallets,
        fetch: dependencies.fetch,
        now,
        userIds: [...new Set(userIds)],
        bookmark,
      }),
    );
    if (!dependencies.schedule) return yield* delivery;
    dependencies.schedule(delivery);
  });

  readonly #ownerLicense = Effect.fn("RemoteControlPlane.ownerLicense")(function* (
    this: RemoteControlPlane,
    hostId: string,
  ): Effect.fn.Return<OwnerLicense | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    return yield* ownerLicenseForHost(entitlementReads(dependencies), hostId, dependencies.now()).pipe(
      Effect.mapError(() => new RemoteOperationError({})),
    );
  });

  readonly #memberLimit = Effect.fn("RemoteControlPlane.memberLimit")(function* (
    this: RemoteControlPlane,
    hostId: string,
    license: OwnerLicense | null,
  ): Effect.fn.Return<MemberLimit, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const custom = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(SERVER_MEMBER_LIMIT_SQL)
        .bind(hostId)
        .first<{ member_limit: number }>(),
    );
    if (custom) return memberLimitFrom(custom, null, license);
    const plan = yield* getServerEntitlement(entitlementReads(dependencies), hostId, dependencies.now()).pipe(
      Effect.mapError((error) => (error instanceof RemoteControlPlaneError ? error : new RemoteOperationError({}))),
    );
    return memberLimitFrom(null, plan, license);
  });

  readonly #googleMcpDailyUnits = Effect.fn("RemoteControlPlane.googleMcpDailyUnits")(function* (
    hostId: string,
  ): Effect.fn.Return<number | null, never, RemoteDependencies> {
    if (!GOOGLE_MCP_PLANS_RAISE_LIMIT) return null;
    const dependencies = yield* RemoteDependencies;
    const plan = yield* getServerEntitlement(dependencies, hostId, dependencies.now()).pipe(
      Effect.catch(() => Effect.succeed(null)),
    );
    const units = googleMcpDailyUnits(plan?.plan ?? null);
    return units === GOOGLE_MCP_FREE_DAILY_UNITS ? null : units;
  });

  #assertRole<Row extends RemoteMembershipRow>(membership: Row | null, roles: RemoteMemberRole[]): Row {
    if (!membership || !roles.includes(membership.role)) throw remotePermissionDenied();
    return membership;
  }

  readonly #copyObjectSessions = Effect.fn("RemoteControlPlane.copyObjectSessions")(function* (
    this: RemoteControlPlane,
    hostId: string,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const source = (yield* RemoteDependencies).truthSource;
    if (source) yield* source.copy(hostId);
  });

  readonly #authSessionOwners = Effect.fn("RemoteControlPlane.authSessionOwners")(function* (
    this: RemoteControlPlane,
    hashes: readonly string[],
    now: number,
  ): Effect.fn.Return<Map<string, string>, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const objectOwners = dependencies.addBackCuts.has("start") && dependencies.sessionTruth?.source === "object";
    if (dependencies.tokenOwnerReads || objectOwners) return yield* this.#liveTokenOwners(hashes, now);
    const owners = new Map<string, string>();
    const wanted = [...new Set(hashes)];
    const read = (database: D1Database, values: readonly string[]) =>
      remoteCall(() =>
        database
          .prepare(
            `SELECT token_hash, user_id FROM auth_sessions
              WHERE token_hash IN (SELECT value FROM json_each(?)) AND revoked_at IS NULL AND expires_at > ?`,
          )
          .bind(JSON.stringify(values), now)
          .all<{ token_hash: string; user_id: string }>(),
      );
    if (wanted.length === 0) return owners;
    for (const row of (yield* read(replicaD1(dependencies.database), wanted)).results) {
      owners.set(row.token_hash, row.user_id);
    }
    const missed = wanted.filter((hash) => !owners.has(hash));
    if (missed.length === 0) return owners;
    for (const row of (yield* read(primaryD1(dependencies.database), missed)).results) {
      owners.set(row.token_hash, row.user_id);
    }
    return owners;
  });

  readonly #liveTokenOwners = Effect.fn("RemoteControlPlane.liveTokenOwners")(function* (
    this: RemoteControlPlane,
    hashes: readonly string[],
    now: number,
  ): Effect.fn.Return<Map<string, string>, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    return yield* liveTokenOwners({
      database: dependencies.database,
      sessionTruth: dependencies.sessionTruth,
      hashes,
      now,
      ownerSharing: dependencies.addBackCuts.has("owner") ? "colo" : "isolate",
    }).pipe(Effect.mapError(() => new RemoteOperationError({})));
  });

  readonly #replicaTokenOwners = Effect.fn("RemoteControlPlane.replicaTokenOwners")(function* (
    this: RemoteControlPlane,
    hashes: readonly (string | null)[],
    now: number,
  ): Effect.fn.Return<Map<string, string>, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const signedIn = yield* remoteCall(() =>
      readsFrom(dependencies.database, "replica")
        .prepare(
          `SELECT token_hash, user_id FROM auth_sessions
            WHERE token_hash IN (SELECT value FROM json_each(?)) AND revoked_at IS NULL AND expires_at > ?`,
        )
        .bind(JSON.stringify(hashes), now)
        .all<{ token_hash: string; user_id: string }>(),
    );
    return new Map(signedIn.results.map((row) => [row.token_hash, row.user_id]));
  });

  readonly #sessionHost = Effect.fn("RemoteControlPlane.sessionHost")(function* (
    this: RemoteControlPlane,
    sessionId: string,
  ): Effect.fn.Return<string | null, RemoteFailure, RemoteDependencies> {
    const entry = yield* readSessionDirectory(sessionId);
    if (entry) return entry.hostId;
    const dependencies = yield* RemoteDependencies;
    const read = (database: D1Database) =>
      remoteCall(() =>
        database
          .prepare("SELECT host_id FROM remote_sessions WHERE session_id = ? LIMIT 1")
          .bind(sessionId)
          .first<{ host_id: string }>(),
      );
    const row = dependencies.hostTruthDatabase
      ? yield* read(primaryD1(dependencies.hostTruthDatabase))
      : ((yield* read(replicaD1(dependencies.database))) ?? (yield* read(primaryD1(dependencies.database))));
    return row?.host_id ?? null;
  });

  readonly #sessionHostsFor = Effect.fn("RemoteControlPlane.sessionHostsFor")(function* (
    this: RemoteControlPlane,
    sessionId: string,
    userId: string,
  ): Effect.fn.Return<readonly string[], RemoteFailure, RemoteDependencies> {
    const entry = yield* readSessionDirectory(sessionId);
    if (entry) return [entry.hostId];
    const dependencies = yield* RemoteDependencies;
    const read = (database: D1Database) =>
      remoteCall(() =>
        database.prepare(SESSION_HOST_CANDIDATES_SQL).bind(sessionId, userId).all<SessionHostCandidate>(),
      ).pipe(Effect.map(({ results }) => results));
    const copiedHost = (rows: readonly SessionHostCandidate[]) => rows.find((row) => row.copied === 1)?.host_id;
    const replica = yield* read(replicaD1(dependencies.hosts));
    const copied = copiedHost(replica);
    if (copied !== undefined) return [copied];
    const primary = yield* read(primaryD1(dependencies.hosts));
    const copiedOnPrimary = copiedHost(primary);
    if (copiedOnPrimary !== undefined) return [copiedOnPrimary];
    return [...new Set(primary.map((row) => row.host_id))];
  });

  readonly #objectSessionIn = Effect.fn("RemoteControlPlane.objectSessionIn")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    hostIds: readonly string[],
    sessionId: string,
    now: number,
  ): Effect.fn.Return<ObjectSessionRow | null, RemoteFailure> {
    const firstValid = yield* Deferred.make<ObjectSessionRow>();
    const everyAnswer = Effect.forEach(
      hostIds,
      (hostId) =>
        source.session(hostId, sessionId, now).pipe(
          Effect.tap((answer) =>
            answer.state === "valid" ? Deferred.succeed(firstValid, objectSessionRow(hostId, answer)) : Effect.void,
          ),
          Effect.map((answer) => ({ hostId, answer })),
        ),
      { concurrency: HOST_TRUTH_READ_CONCURRENCY },
    ).pipe(
      Effect.flatMap((answers) => {
        for (const { hostId, answer } of answers) {
          if (answer.state === "valid")
            return Effect.succeed<ObjectSessionRow | null>(objectSessionRow(hostId, answer));
        }
        if (answers.some(({ answer }) => answer.state === "unavailable")) return Effect.fail(hostTruthUnavailable());
        return Effect.succeed(null);
      }),
    );
    return yield* Effect.raceFirst(Deferred.await(firstValid), everyAnswer);
  });

  readonly #objectSessionOpen = Effect.fn("RemoteControlPlane.objectSessionOpen")(function* (
    this: RemoteControlPlane,
    hostId: string,
    sessionId: string,
    answer: SourceSession,
    now: number,
  ): Effect.fn.Return<boolean, RemoteFailure, RemoteDependencies> {
    const row = yield* objectSessionAnswerRow(hostId, answer);
    return row !== null && (yield* this.#objectSessionsLive([row], now)).has(sessionId);
  });

  readonly #objectSessionsLive = Effect.fn("RemoteControlPlane.objectSessionsLive")(function* (
    this: RemoteControlPlane,
    rows: readonly ObjectSessionRow[],
    now: number,
  ): Effect.fn.Return<Set<string>, RemoteFailure, RemoteDependencies> {
    const owners = yield* this.#authSessionOwners(
      rows.flatMap((row) => (row.auth_session_hash === null ? [] : [row.auth_session_hash])),
      now,
    );
    return new Set(
      rows
        .filter((row) => row.auth_session_hash === null || owners.get(row.auth_session_hash) === row.user_id)
        .map((row) => row.session_id),
    );
  });

  readonly #objectSessionFor = Effect.fn("RemoteControlPlane.objectSessionFor")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    sessionId: string,
    userId: string,
    authSessionHash: string | null,
    now: number,
  ): Effect.fn.Return<RemoteSessionRow | null, RemoteFailure, RemoteDependencies> {
    const hostIds = yield* this.#sessionHostsFor(sessionId, userId);
    const row = yield* this.#objectSessionIn(source, hostIds, sessionId, now);
    if (!row || row.user_id !== userId) return null;
    if (authSessionHash !== null && row.auth_session_hash !== authSessionHash) return null;
    if (!(yield* this.#objectSessionsLive([row], now)).has(sessionId)) return null;
    const dependencies = yield* RemoteDependencies;
    dependencies.ticketTruth?.remember(sessionId, {
      hostId: row.host_id,
      userId: row.user_id,
      authSessionHash: row.auth_session_hash,
    });
    return remoteSessionOf(row);
  });

  readonly #truthSessionUsed = Effect.fn("RemoteControlPlane.truthSessionUsed")(function* (
    this: RemoteControlPlane,
    found: TicketTruthSession,
    now: number,
  ): Effect.fn.Return<SignedInSession, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const activity = dependencies.sessionTruth?.activity;
    if (activity) {
      activity({ kind: "auth", userId: found.userId, sessionId: found.callerId, lastUsedAt: found.callerUsedAt, now });
    } else {
      if (laterUtcDay(found.callerUsedAt, now)) {
        yield* updateSessionActivity(dependencies.database, found.callerHash, found.callerUsedAt, now).pipe(
          Effect.mapError(() => new RemoteOperationError({})),
        );
      }
      dependencies.sessionTruth?.touched({
        userId: found.userId,
        sessionId: found.callerId,
        lastUsedAt: found.callerUsedAt,
        now,
      });
    }
    return { userId: found.userId, session: found.session };
  });

  readonly #signedInFromObject = Effect.fn("RemoteControlPlane.signedInFromObject")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    input: SignedInAccount & { sessionId: string; boundToAuthSession: boolean },
    now: number,
  ): Effect.fn.Return<SignedInSession | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const sql = signedInAccountSql(input);
    const read = (database: D1Database) =>
      remoteCall(() =>
        database
          .prepare(sql)
          .bind(...signedInAccountValues(input), now)
          .first<SignedInAccountRow>(),
      );
    const caller = (yield* read(replicaD1(dependencies.database))) ?? (yield* read(primaryD1(dependencies.database)));
    if (!caller) return null;
    const session = yield* this.#objectSessionFor(
      source,
      input.sessionId,
      caller.user_id,
      input.boundToAuthSession ? caller.token_hash : null,
      now,
    );
    const activity = dependencies.sessionTruth?.activity;
    if (activity) {
      activity({ kind: "auth", userId: caller.user_id, sessionId: caller.id, lastUsedAt: caller.last_used_at, now });
    } else {
      yield* updateSessionActivity(dependencies.database, caller.token_hash, caller.last_used_at, now).pipe(
        Effect.mapError(() => new RemoteOperationError({})),
      );
    }
    return { userId: caller.user_id, session };
  });

  readonly #objectClaimsMatch = Effect.fn("RemoteControlPlane.objectClaimsMatch")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    batch: readonly RemoteResumeClaims[],
    now: number,
  ): Effect.fn.Return<boolean[], RemoteFailure, RemoteDependencies> {
    const live = batch.filter((claims) => resumeClaimsLive(claims, now));
    const hostIds = [...new Set(live.filter((claims) => claims.role === "host").map((claims) => claims.hostId))];
    const sessionKeys = new Map<string, { hostId: string; sessionId: string }>();
    for (const claims of live) {
      if (claims.role !== "host") sessionKeys.set(claimSessionKey(claims), claims);
    }
    const hosts = new Map<string, RemoteResumeHostRow>();
    const sessions = new Map<string, ObjectSessionRow>();
    const keepHost = (hostId: string, answer: SourceHost) =>
      objectHostRow(hostId, answer).pipe(
        Effect.map((row) => {
          if (row) hosts.set(hostId, row);
          return row;
        }),
        Effect.asVoid,
      );
    const keepSession = (key: string, hostId: string, answer: SourceSession) =>
      objectSessionAnswerRow(hostId, answer).pipe(
        Effect.map((row) => {
          if (row) sessions.set(key, row);
          return row;
        }),
        Effect.asVoid,
      );
    const pendingHosts = new Set(hostIds);
    const pendingSessions = new Map(sessionKeys);
    yield* Effect.forEach(
      joinedClaimReads(hostIds, sessionKeys),
      (read) =>
        source.hostSessions(read.hostId, read.sessionIds, now).pipe(
          Effect.flatMap((joined) => {
            if (!joined) return Effect.void;
            const keeps: Effect.Effect<void, RemoteControlPlaneError>[] = [];
            if (pendingHosts.delete(read.hostId)) keeps.push(keepHost(read.hostId, joined.host));
            for (const [key, claims] of read.sessions) {
              pendingSessions.delete(key);
              keeps.push(
                keepSession(key, read.hostId, joined.sessions.get(claims.sessionId) ?? { state: "unavailable" }),
              );
            }
            return Effect.all(keeps, { discard: true });
          }),
        ),
      { concurrency: HOST_TRUTH_READ_CONCURRENCY, discard: true },
    );
    yield* Effect.forEach(
      pendingHosts,
      (hostId) => source.host(hostId, now).pipe(Effect.flatMap((answer) => keepHost(hostId, answer))),
      { concurrency: HOST_TRUTH_READ_CONCURRENCY, discard: true },
    );
    yield* Effect.forEach(
      pendingSessions,
      ([key, claims]) =>
        source
          .session(claims.hostId, claims.sessionId, now)
          .pipe(Effect.flatMap((answer) => keepSession(key, claims.hostId, answer))),
      { concurrency: HOST_TRUTH_READ_CONCURRENCY, discard: true },
    );
    const signedIn = yield* this.#objectSessionsLive([...sessions.values()], now);
    return batch.map((claims) => {
      if (!resumeClaimsLive(claims, now)) return false;
      if (claims.role === "host") return hostResumeClaimsMatch(claims, hosts.get(claims.hostId));
      const row = sessions.get(claimSessionKey(claims));
      return row !== undefined && signedIn.has(row.session_id) && sessionResumeClaimsMatch(claims, row, now);
    });
  });

  readonly #objectHostCredential = Effect.fn("RemoteControlPlane.objectHostCredential")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    hostId: string,
    providedHash: string,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostTruth = dependencies.hostTruth;
    const now = dependencies.now();
    const checkedAt = hostTruth ? yield* hostTruth.acceptedCredential(hostId, providedHash, now) : null;
    if (checkedAt !== null) {
      this.#hostCredentials.remember(hostId, providedHash, checkedAt);
      return;
    }
    yield* this.#acceptObjectHost(hostId, providedHash, yield* source.host(hostId, now));
  });

  readonly #objectHost = Effect.fn("RemoteControlPlane.objectHost")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    hostId: string,
    providedHash: string,
  ): Effect.fn.Return<RemoteHostRow, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const answer = yield* source.host(hostId, dependencies.now());
    if (answer.state === "unavailable") return yield* hostTruthUnavailable();
    const row =
      answer.state === "valid" && machineTokenMatches(answer.host, providedHash)
        ? ((yield* this.#host(hostId, "replica")) ?? (yield* this.#host(hostId, "primary")))
        : null;
    if (answer.state !== "valid" || !row) {
      return yield* new RemoteControlPlaneError(401, "host_unauthorized", "The host credential is invalid.");
    }
    const host = { ...row, ...answer.host };
    truthCopiedHosts.add(host);
    return host;
  });

  readonly #startObjectSession = Effect.fn("RemoteControlPlane.startObjectSession")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    userId: string,
    hostId: string,
    authSessionHash: string,
    now: number,
  ): Effect.fn.Return<{ sessionId: string; hostId: string; expiresAt: number }, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const owners = yield* this.#authSessionOwners([authSessionHash], now);
    if (owners.get(authSessionHash) !== userId) {
      return yield* new RemoteControlPlaneError(401, "auth_session_revoked", "The account session has ended.");
    }
    const started = yield* source.start({
      host_id: hostId,
      session_id: crypto.randomUUID(),
      user_id: userId,
      auth_session_hash: authSessionHash,
      expires_at: PERSISTENT_SESSION_EXPIRES_AT,
      roles: START_SESSION_ROLES,
      now,
    });
    if (started.state === "unavailable") return yield* hostTruthUnavailable();
    if (started.state !== "valid") return yield* remotePermissionDenied();
    dependencies.ticketTruth?.remember(started.session_id, { hostId, userId, authSessionHash });
    return { sessionId: started.session_id, hostId, expiresAt: started.expires_at };
  });

  readonly #endObjectSession = Effect.fn("RemoteControlPlane.endObjectSession")(function* (
    this: RemoteControlPlane,
    source: HostTruthSourceStore,
    userId: string,
    sessionId: string,
    authSessionHash: string | null,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostId = yield* this.#sessionHost(sessionId);
    if (!hostId) return;
    const now = dependencies.now();
    const ended = yield* source.end({
      host_id: hostId,
      session_id: sessionId,
      actor_user_id: userId,
      auth_session_hash: authSessionHash,
      now,
    });
    switch (ended.state) {
      case "unavailable":
        return yield* hostTruthUnavailable();
      case "missing":
      case "deleted":
        return;
      case "foreign":
        return yield* new RemoteControlPlaneError(
          403,
          "session_inactive",
          "The remote session does not belong to this browser session.",
        );
      case "forbidden":
        return yield* remotePermissionDenied();
      case "protected":
        return yield* new RemoteControlPlaneError(
          409,
          "owner_membership_protected",
          "The owner membership cannot be changed.",
        );
    }
    const event = { type: "remote-session-ended" as const, hostId, sessionId };
    if (dependencies.authEventPush || ended.pushed) {
      yield* this.#hostChanged(hostId, false, "access");
      if (ended.pushed) return;
      return yield* this.#pushAuthEvents([event], [hostId]);
    }
    yield* remoteCall(() => this.#authEventStatement(event, now).run());
    yield* this.#hostChanged(hostId, false, "access");
    yield* this.#flushAuthEvents([hostId]);
  });

  readonly #endUserSessionsPushed = Effect.fn("RemoteControlPlane.endUserSessionsPushed")(function* (
    this: RemoteControlPlane,
    userId: string,
    now: number,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const writes = authEventWrites(yield* RemoteDependencies);
    const { pushed, events, results } = yield* this.#endPushedSessions(userRemoteSessions(userId), now, [], writes);
    const endedHosts = [...new Set(endedRemoteSessionRows(results.at(-1)).map((row) => row.host_id))];
    yield* this.#hostTruthChanged(endedHosts, true);
    yield* Effect.forEach(endedHosts, (hostId) => this.#hostChanged(hostId, false, "access"), {
      concurrency: "unbounded",
      discard: true,
    });
    yield* this.#pushCommitted(pushed, events, endedHosts, missedRemoteSessionEnds(results.at(-2)), writes.outbox);
  });

  readonly #endAccountSessionThenHost = Effect.fn("RemoteControlPlane.endAccountSessionThenHost")(function* (
    this: RemoteControlPlane,
    userId: string,
    authSessionHash: string,
    now: number,
    writes: AuthEventWrites,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const revoked = yield* remoteCall(() =>
      dependencies.database
        .prepare(END_ACCOUNT_SESSION_SQL)
        .bind(now, authSessionHash, userId)
        .first<{ token_hash: string }>(),
    );
    if (!revoked) {
      return yield* new RemoteControlPlaneError(401, "auth_session_revoked", "The account session has ended.");
    }
    if (dependencies.sessionTruth) yield* dependencies.sessionTruth.changedNow([userId], now);
    const scope = revokedAccountRemoteSessions([{ user_id: userId, token_hash: authSessionHash }]);
    yield* this.#endScopedSessions(scope, now, writes).pipe(
      Effect.catch(() =>
        Effect.sync(() => console.warn("Host remote session end failed after account session revoke.")),
      ),
    );
  });

  readonly #endScopedSessions = Effect.fn("RemoteControlPlane.endScopedSessions")(function* (
    this: RemoteControlPlane,
    scope: RemoteSessionScope,
    now: number,
    writes: AuthEventWrites,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (dependencies.authEventPush) {
      const { pushed, events, results } = yield* this.#endPushedSessions(scope, now, [], writes);
      const endedHosts = [...new Set(endedRemoteSessionRows(results.at(-1)).map((row) => row.host_id))];
      yield* this.#hostTruthChanged(endedHosts, true);
      yield* Effect.forEach(endedHosts, (hostId) => this.#hostChanged(hostId, false, "access"), {
        concurrency: "unbounded",
        discard: true,
      });
      return yield* this.#pushCommitted(
        pushed,
        events,
        endedHosts,
        missedRemoteSessionEnds(results.at(-2)),
        writes.outbox,
      );
    }
    this.#authEventLeases(writes.outbox).unleased = true;
    const [, ended] = yield* remoteCall(() =>
      writes.database.batch<EndedRemoteSession>([
        missedRemoteSessionEndsStatement(writes.database, scope, [], now, writes.outbox),
        endRemoteSessionsStatement(writes.database, scope, now),
      ]),
    );
    const endedHosts = [...new Set(endedRemoteSessionRows(ended).map((row) => row.host_id))];
    yield* this.#hostTruthChanged(endedHosts, true);
    yield* Effect.forEach(endedHosts, (hostId) => this.#hostChanged(hostId, false, "access"), {
      concurrency: "unbounded",
      discard: true,
    });
    yield* this.#flushAuthEvents(endedHosts);
  });

  readonly #endAccountSessionPushed = Effect.fn("RemoteControlPlane.endAccountSessionPushed")(function* (
    this: RemoteControlPlane,
    userId: string,
    authSessionHash: string,
    now: number,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const { pushed, events, results } = yield* this.#endPushedSessions(
      boundRemoteSessions("token_hash = ? AND user_id = ?", [authSessionHash, userId]),
      now,
      [
        dependencies.database
          .prepare(
            "UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL",
          )
          .bind(now, authSessionHash, userId),
      ],
    );
    const missed = missedRemoteSessionEnds(results.at(-3));
    if (!results.at(-1)?.meta.changes) {
      yield* this.#pushCommitted(pushed, events, [], missed);
      return yield* new RemoteControlPlaneError(401, "auth_session_revoked", "The account session has ended.");
    }
    if (dependencies.sessionTruth) yield* dependencies.sessionTruth.changedNow([userId], now);
    yield* this.#pushCommitted(pushed, events, [], missed);
  });

  readonly #endPushedSessions = Effect.fn("RemoteControlPlane.endPushedSessions")(function* (
    this: RemoteControlPlane,
    scope: RemoteSessionScope,
    now: number,
    after: readonly D1PreparedStatement[],
    writes?: AuthEventWrites,
  ): Effect.fn.Return<
    { pushed: PushedAuthEvents; events: readonly RemoteAuthEvent[]; results: readonly D1Result<EndedRemoteSession>[] },
    RemoteFailure,
    RemoteDependencies
  > {
    const dependencies = yield* RemoteDependencies;
    const database = writes?.database ?? dependencies.database;
    const outbox = writes?.outbox ?? "main";
    const open = yield* remoteCall(() =>
      openRemoteSessionsStatement(replicaD1(database), scope).all<EndedRemoteSession>(),
    );
    const sessions = open.results ?? [];
    const events = sessions.map(remoteSessionEndedEvent);
    const pushed = yield* this.#pushBeforeCommit(events, writes);
    const results = yield* remoteCall(() =>
      database.batch<EndedRemoteSession>([
        ...pushed.kept,
        missedRemoteSessionEndsStatement(database, scope, sessions, now, outbox),
        endRemoteSessionsStatement(database, scope, now),
        ...after,
      ]),
    );
    return { pushed, events, results };
  });

  readonly #pushBeforeCommit = Effect.fn("RemoteControlPlane.pushBeforeCommit")(function* (
    this: RemoteControlPlane,
    events: readonly RemoteAuthEvent[],
    writes?: AuthEventWrites,
  ): Effect.fn.Return<PushedAuthEvents, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (events.length === 0) return { kept: [], retryAt: null };
    return yield* pushAuthEventPayloads(
      writes?.database ?? dependencies.database,
      {
        webhookUrls: dependencies.webhookUrls,
        webhookSecret: dependencies.webhookSecret,
        fetch: dependencies.fetch,
        now: dependencies.now(),
      },
      events.map((event) => JSON.stringify(event)),
      writes?.outbox,
    );
  });

  readonly #pushCommitted = Effect.fn("RemoteControlPlane.pushCommitted")(function* (
    this: RemoteControlPlane,
    pushed: PushedAuthEvents,
    events: readonly RemoteAuthEvent[],
    truthSynced: readonly string[],
    missed: boolean,
    outbox: AuthEventOutbox = "main",
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (pushed.retryAt !== null) (outbox === "host" ? hostAuthEventRetries : authEventRetries).note(pushed.retryAt);
    if (missed) {
      this.#authEventLeases(outbox).unleased = true;
      yield* this.#flushAuthEvents(truthSynced);
    }
    const hostTruth = dependencies.hostTruth;
    if (!hostTruth) return;
    const hosts = hostTruthSessionEndedHosts(events.map((event) => JSON.stringify(event))).filter(
      (hostId) => !truthSynced.includes(hostId),
    );
    if (hosts.length === 0) return;
    const sync = Effect.suspend(() => hostTruth.sync(hosts, dependencies.now()));
    if (!dependencies.schedule) return yield* sync;
    dependencies.schedule(sync);
  });

  readonly #pushAuthEvents = Effect.fn("RemoteControlPlane.pushAuthEvents")(function* (
    this: RemoteControlPlane,
    events: readonly RemoteAuthEvent[],
    truthSynced: readonly string[],
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (events.length === 0) return;
    const push = Effect.suspend(() =>
      pushRemoteAuthEvents({
        database: dependencies.database,
        webhookUrls: dependencies.webhookUrls,
        webhookSecret: dependencies.webhookSecret,
        hostTruth: dependencies.hostTruth,
        fetch: dependencies.fetch,
        now: dependencies.now(),
        events,
        truthSynced,
      }),
    );
    if (!dependencies.schedule) return yield* push;
    dependencies.schedule(push);
  });

  readonly #host = Effect.fn("RemoteControlPlane.host")(function* (
    this: RemoteControlPlane,
    hostId: string,
    reads: RemoteReads = "request",
  ): Effect.fn.Return<RemoteHostRow | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    return yield* remoteCall(() =>
      readsFrom(dependencies.hosts, reads)
        .prepare(`SELECT ${HOST_CREDENTIAL_COLUMNS} FROM remote_hosts WHERE host_id = ? LIMIT 1`)
        .bind(hostId)
        .first<RemoteHostRow>(),
    );
  });

  readonly #storedHost = Effect.fn("RemoteControlPlane.storedHost")(function* (
    this: RemoteControlPlane,
    hostId: string,
    providedHash: string,
  ): Effect.fn.Return<{ host: RemoteHostRow | null } | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostState = dependencies.hostState;
    if (hostState?.mode !== "read") return null;
    const snapshot = yield* hostState.read(hostId, { credential: true });
    if (!snapshot) return null;
    const checkedAt = dependencies.now();
    const credential = snapshot.credential;
    const fresh = hostCopyFresh(credential, checkedAt);
    if (fresh && machineTokenMatches(credential.value, providedHash)) return { host: credential.value };
    const truth = yield* this.#truthHost(hostId, providedHash);
    if (truth) {
      yield* hostState.fill(hostId, snapshot.generation, checkedAt, { credential: { value: truth, checkedAt } });
      return { host: truth };
    }
    const misses: HostCopyMisses = { hosts: [hostId], sessions: [], listings: [] };
    const stored = snapshotReads(dependencies, snapshot);
    const replica = !fresh && stored ? yield* hostCopyRows(dependencies, stored, misses, checkedAt) : NO_HOST_COPY_ROWS;
    const replicaHost = replica.hosts.find((row) => row.host_id === hostId);
    const read =
      replicaHost && machineTokenMatches(replicaHost, providedHash)
        ? replica
        : yield* hostCopyRows(dependencies, PRIMARY_HOST_COPY_READS, misses, checkedAt);
    const host = read.hosts.find((row) => row.host_id === hostId) ?? null;
    const snapshotBookmarks = { account: snapshot.bookmark ?? null, hosts: snapshot.hostBookmark ?? null };
    if (host)
      yield* hostState.fill(hostId, snapshot.generation, checkedAt, {
        credential: { value: host, checkedAt },
        ...bookmarkFill(dependencies, newerHostCopyBookmarks(snapshotBookmarks, read.bookmarks), checkedAt),
      });
    return { host };
  });

  readonly #truthHosts = Effect.fn("RemoteControlPlane.truthHosts")(function* (
    this: RemoteControlPlane,
    hostIds: readonly string[],
    accepts: (host: HostTruthHost) => boolean = () => true,
  ): Effect.fn.Return<Map<string, RemoteHostRow>, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostTruth = dependencies.hostTruth;
    if (hostTruth?.mode !== "read" || hostIds.length === 0) return new Map();
    const now = dependencies.now();
    const lookups = yield* Effect.forEach(
      hostIds,
      (hostId) => hostTruth.readHost(hostId, now).pipe(Effect.map((lookup) => ({ hostId, ...lookup }))),
      { concurrency: HOST_TRUTH_READ_CONCURRENCY },
    );
    const truths = new Map<string, HostTruthHost>();
    for (const lookup of lookups) {
      if (dependencies.schedule) dependencies.schedule(lookup.background);
      else yield* lookup.background;
      if (lookup.host && accepts(lookup.host)) truths.set(lookup.hostId, lookup.host);
    }
    if (truths.size === 0) return new Map();
    const read = yield* Effect.result(
      remoteCall(() =>
        readsFrom(dependencies.hosts, "replica")
          .prepare(HOST_COPY_CREDENTIALS_SQL)
          .bind(JSON.stringify([...truths.keys()]))
          .all<RemoteHostRow>(),
      ),
    );
    if (Result.isFailure(read)) return new Map();
    return new Map(
      (read.success.results ?? []).flatMap((row): [string, RemoteHostRow][] => {
        const truth = truths.get(row.host_id);
        if (!truth) return [];
        const host = { ...row, ...truth };
        truthCopiedHosts.add(host);
        return [[row.host_id, host]];
      }),
    );
  });

  readonly #truthHost = Effect.fn("RemoteControlPlane.truthHost")(function* (
    this: RemoteControlPlane,
    hostId: string,
    providedHash: string,
  ): Effect.fn.Return<RemoteHostRow | null, never, RemoteDependencies> {
    const matches = (host: HostTruthHost) => machineTokenMatches(host, providedHash);
    return (yield* this.#truthHosts([hostId], matches)).get(hostId) ?? null;
  });

  readonly #hostCopies = Effect.fn("RemoteControlPlane.hostCopies")(function* (
    this: RemoteControlPlane,
    requests: ReadonlyMap<string, HostCopyRequest>,
    now: number,
  ): Effect.fn.Return<HostCopies | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostState = dependencies.hostState;
    if (hostState?.mode !== "read") return null;
    const entries = [...requests];
    const snapshots = yield* Effect.forEach(entries, ([hostId, request]) => hostState.read(hostId, request), {
      concurrency: "unbounded",
    });
    const copies: HostCopies = { hosts: new Map(), sessions: new Map(), listings: new Map() };
    const replicaMisses: HostCopyMisses = { hosts: [], sessions: [], listings: [] };
    const primaryMisses: HostCopyMisses = { hosts: [], sessions: [], listings: [] };
    let replicaReads: JoinedReplicaReads | null = null;
    for (const [index, [hostId, request]] of entries.entries()) {
      const snapshot = snapshots[index];
      const stored = snapshotReads(dependencies, snapshot);
      const misses = stored ? replicaMisses : primaryMisses;
      const missedBefore = misses.hosts.length + misses.sessions.length + misses.listings.length;
      const accountMissedBefore = misses.sessions.length + misses.listings.length;
      const credential = snapshot?.credential;
      if (request.credential && hostCopyFresh(credential, now)) copies.hosts.set(hostId, credential.value);
      else if (request.credential) misses.hosts.push(hostId);
      const listing = snapshot?.listing;
      if (request.listing && listingCopyFresh(listing, now)) copies.listings.set(hostId, listing.value);
      else if (request.listing) misses.listings.push(hostId);
      for (const sessionId of request.sessions) {
        const copy = snapshot?.sessions[sessionId];
        if (hostCopyFresh(copy, now)) copies.sessions.set(sessionId, copy);
        else misses.sessions.push(sessionId);
      }
      const missed = misses.hosts.length + misses.sessions.length + misses.listings.length > missedBefore;
      const accountMissed =
        !dependencies.hostTruthDatabase || misses.sessions.length + misses.listings.length > accountMissedBefore;
      if (stored && missed) replicaReads = newerReplicaReads(replicaReads, stored, accountMissed);
    }
    const truthHosts = yield* this.#truthHosts([...replicaMisses.hosts, ...primaryMisses.hosts]);
    replicaMisses.hosts = replicaMisses.hosts.filter((hostId) => !truthHosts.has(hostId));
    primaryMisses.hosts = primaryMisses.hosts.filter((hostId) => !truthHosts.has(hostId));
    const replica =
      replicaReads === null
        ? NO_HOST_COPY_ROWS
        : yield* hostCopyRows(
            dependencies,
            { account: replicaReads.account ?? "first-primary", hosts: replicaReads.hosts },
            replicaMisses,
            now,
          );
    const recheck = joinedHostCopyMisses(primaryMisses, unreadHostCopies(replicaMisses, replica));
    const primary = hasHostCopyMisses(recheck)
      ? yield* hostCopyRows(dependencies, PRIMARY_HOST_COPY_READS, recheck, now)
      : NO_HOST_COPY_ROWS;
    const read = joinedHostCopyRows(replica, primary);
    const hostRows = [...truthHosts.values(), ...read.hosts];
    const listingRows = read.listings;
    const readHosts = new Map(hostRows.map((host) => [host.host_id, host]));
    const readListings = new Map<string, HostStateListing>();
    for (const { host_id, ...listing } of listingRows) {
      readListings.set(host_id, listing);
      copies.listings.set(host_id, listing);
    }
    for (const host of hostRows) copies.hosts.set(host.host_id, host);
    for (const session of read.sessions) copies.sessions.set(session.session_id, { value: session, checkedAt: now });
    yield* Effect.forEach(
      entries,
      ([hostId, request], index) => {
        const snapshot = snapshots[index];
        const credential = request.credential ? readHosts.get(hostId) : undefined;
        const sessions = read.sessions
          .filter(
            (session) =>
              session.session_host_id === hostId &&
              session.host_id === hostId &&
              request.sessions.includes(session.session_id),
          )
          .map((value) => ({ value, checkedAt: now }));
        const listing = request.listing ? readListings.get(hostId) : undefined;
        if (!snapshot || (!credential && !listing && sessions.length === 0)) return Effect.void;
        return hostState.fill(hostId, snapshot.generation, now, {
          ...(credential ? { credential: { value: credential, checkedAt: now } } : {}),
          ...(sessions.length > 0 ? { sessions } : {}),
          ...(listing ? { listing: { value: listing, checkedAt: now } } : {}),
          ...bookmarkFill(dependencies, read.bookmarks, now),
        });
      },
      { concurrency: "unbounded", discard: true },
    );
    return copies;
  });

  readonly #signInLive = Effect.fn("RemoteControlPlane.signInLive")(function* (
    this: RemoteControlPlane,
    copies: readonly HostStateCopy<HostStateSession>[],
    now: number,
  ): Effect.fn.Return<Set<string>, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const live = new Set<string>();
    const recheck: HostStateSession[] = [];
    for (const copy of copies) {
      const session = copy.value;
      if (session.auth_live !== 1) continue;
      if (session.auth_session_hash === null || hostCopyFresh(copy, now, HOST_STATE_SIGN_IN_RECHECK_MS))
        live.add(session.session_id);
      else recheck.push(session);
    }
    if (recheck.length === 0) return live;
    const hashes = [...new Set(recheck.map((session) => session.auth_session_hash))];
    const owners = dependencies.tokenOwnerReads
      ? yield* this.#liveTokenOwners(
          hashes.flatMap((hash) => (hash === null ? [] : [hash])),
          now,
        )
      : yield* this.#replicaTokenOwners(hashes, now);
    for (const session of recheck) {
      if (session.auth_session_hash !== null && owners.get(session.auth_session_hash) === session.session_user_id)
        live.add(session.session_id);
    }
    return live;
  });

  readonly #copiedClaimsMatch = Effect.fn("RemoteControlPlane.copiedClaimsMatch")(function* (
    this: RemoteControlPlane,
    batch: readonly RemoteResumeClaims[],
    copies: HostCopies,
    now: number,
  ): Effect.fn.Return<boolean[], RemoteFailure, RemoteDependencies> {
    const sessionCopy = (claims: RemoteResumeClaims) => {
      if (claims.role === "host" || !resumeClaimsLive(claims, now)) return undefined;
      const copy = copies.sessions.get(claims.sessionId);
      return copy && sessionResumeClaimsMatch(claims, copy.value, now) ? copy : undefined;
    };
    const matching = batch.flatMap((claims) => sessionCopy(claims) ?? []);
    const live = yield* this.#signInLive(matching, now);
    return batch.map((claims) => {
      if (!resumeClaimsLive(claims, now)) return false;
      if (claims.role === "host") return hostResumeClaimsMatch(claims, copies.hosts.get(claims.hostId));
      const copy = sessionCopy(claims);
      return copy !== undefined && live.has(copy.value.session_id);
    });
  });

  readonly #ownerHostsChanged = Effect.fn("RemoteControlPlane.ownerHostsChanged")(function* (
    this: RemoteControlPlane,
    ownerUserId: string,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (!dependencies.hostState) return;
    const owned = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare("SELECT host_id FROM remote_hosts WHERE owner_user_id = ?")
        .bind(ownerUserId)
        .all<{ host_id: string }>(),
    );
    yield* Effect.forEach(
      owned.results ?? [],
      (host) => this.#hostChanged(host.host_id, false, "all", "notified-by-caller"),
      {
        concurrency: "unbounded",
        discard: true,
      },
    );
  });

  readonly #hostTruthChanged = Effect.fn("RemoteControlPlane.hostTruthChanged")(function* (
    this: RemoteControlPlane,
    hostIds: readonly string[],
    revoking = false,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostTruth = dependencies.hostTruth;
    if (!hostTruth || hostIds.length === 0) return;
    yield* hostTruth.forget(hostIds, dependencies.now());
    const inline =
      revoking &&
      (hostTruth.mode !== "shadow" ||
        dependencies.ticketTruth?.mode === "read" ||
        dependencies.membershipTruth?.mode === "read");
    const sync = Effect.suspend(() => hostTruth.sync(hostIds, dependencies.now(), inline)).pipe(
      Effect.ensuring(Effect.suspend(() => hostTruth.forget(hostIds, dependencies.now()))),
    );
    if (inline || !dependencies.schedule) return yield* sync;
    dependencies.schedule(sync);
  });

  readonly #compareHostTruth = Effect.fn("RemoteControlPlane.compareHostTruth")(function* (
    this: RemoteControlPlane,
    hostId: string,
    place: HostTruthPlace,
    expected: HostTruthExpected,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostTruth = dependencies.hostTruth;
    if (!hostTruth || hostTruth.mode === "shadow") return;
    const comparison = Effect.suspend(() => hostTruth.compare(hostId, place, expected, dependencies.now()));
    if (!dependencies.schedule) return yield* comparison;
    dependencies.schedule(comparison);
  });

  readonly #closeHostSockets = Effect.fn("RemoteControlPlane.closeHostSockets")(function* (
    hostId: string,
    keepCredential: string | null,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (dependencies.hostLive) yield* dependencies.hostLive.close(hostId, keepCredential);
  });

  readonly #hostChanged = Effect.fn("RemoteControlPlane.hostChanged")(function* (
    this: RemoteControlPlane,
    hostId: string,
    truth = true,
    scope: HostStateInvalidation = "all",
    members: "notify" | "notified-by-caller" = "notify",
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (truth) yield* this.#hostTruthChanged([hostId], true);
    if (scope === "all" && members === "notify" && dependencies.hostListCopy)
      yield* this.#activeMembersChanged(hostId, truth).pipe(Effect.ignore);
    const hostState = dependencies.hostState;
    if (!hostState || (yield* hostState.invalidate(hostId, scope))) return;
    const queued = yield* Effect.result(
      remoteCall(() => hostStateRetryStatement(dependencies.database, hostId, dependencies.now()).run()),
    );
    if (Result.isFailure(queued)) {
      console.error("Host state invalidation could not be queued.");
      return;
    }
    dependencies.schedule?.(
      Effect.sleep(HOST_STATE_RETRY_DELAY).pipe(
        Effect.andThen(
          Effect.suspend(() =>
            retryHostStateInvalidations({ database: dependencies.database, hostState, now: dependencies.now() }),
          ),
        ),
      ),
    );
  });

  readonly #placeHost = Effect.fn("RemoteControlPlane.placeHost")(function* (
    this: RemoteControlPlane,
    host: RemoteHostRow,
    signal: RemoteSignalPlan,
    failedSignalUrl: string | null,
    place: SignalHostPlace,
  ): Effect.fn.Return<RemoteSignalHome | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const now = dependencies.now();
    const current = configuredSignalHome(signal, host.signal_home);
    const preferred = configuredSignalHome(signal, place.preferred);
    const reported = signalHomeAtUrl(signal, failedSignalUrl);
    const rebalanced =
      reported !== null &&
      signal.rebalance.has(reported.id) &&
      (yield* signalAnswers(dependencies.fetch, reported.url, SIGNAL_HOME_MOVE_TIMEOUT_MS));
    const failed = rebalanced ? null : reported;
    const avoided = avoidedSignalUrls(signal, host, rebalanced ? null : failedSignalUrl, now);
    const store = (chosen: RemoteSignalHome) =>
      this.#storeSignalHome(
        host,
        signal,
        chosen,
        failed && failed.id !== chosen.id ? { id: failed.id, at: now } : null,
      );
    if (preferred && !avoided.includes(preferred.url)) {
      if (preferred.id === host.signal_home) return preferred;
      if (yield* signalAnswers(dependencies.fetch, preferred.url, SIGNAL_HOME_MOVE_TIMEOUT_MS))
        return yield* store(preferred);
    }
    const candidates = nearSignalHomes(signal, avoided, place);
    if (current && candidates.includes(current.id) && !signal.spread.has(current.id)) return current;
    const chosen = configuredSignalHome(signal, yield* rendezvousSignalHome(host.host_id, candidates));
    if (!chosen || chosen.id === host.signal_home) return chosen;
    if (
      current &&
      !avoided.includes(current.url) &&
      !(yield* signalAnswers(dependencies.fetch, chosen.url, SIGNAL_HOME_MOVE_TIMEOUT_MS))
    )
      return current;
    return yield* store(chosen);
  });

  readonly #storeSignalHome = Effect.fn("RemoteControlPlane.storeSignalHome")(function* (
    this: RemoteControlPlane,
    host: RemoteHostRow,
    signal: RemoteSignalPlan,
    chosen: RemoteSignalHome,
    failed: { id: string; at: number } | null,
  ): Effect.fn.Return<RemoteSignalHome, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const hostWrites = hostRowWrites(dependencies);
    const stored = yield* remoteCall(() =>
      (failed
        ? hostWrites
            .prepare(
              `UPDATE remote_hosts SET signal_home = ?, signal_home_failed = ?, signal_home_failed_at = ?
               WHERE host_id = ? AND signal_home IS ?`,
            )
            .bind(chosen.id, failed.id, failed.at, host.host_id, host.signal_home)
        : hostWrites
            .prepare("UPDATE remote_hosts SET signal_home = ? WHERE host_id = ? AND signal_home IS ?")
            .bind(chosen.id, host.host_id, host.signal_home)
      ).run(),
    );
    if (d1Wrote(stored)) {
      yield* this.#replaceSignalHome(signalHomeKey(host.host_id), chosen.id);
      yield* this.#hostChanged(host.host_id, true, "access");
      return chosen;
    }
    const racedAt = dependencies.now();
    const raced = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare("SELECT signal_home FROM remote_hosts WHERE host_id = ? LIMIT 1")
        .bind(host.host_id)
        .first<{ signal_home: string | null }>(),
    );
    const racedHome = raced?.signal_home ?? null;
    if (dependencies.routeCache)
      yield* dependencies.routeCache.store<CachedSignalHome>(signalHomeKey(host.host_id), { home: racedHome }, racedAt);
    return configuredSignalHome(signal, racedHome) ?? chosen;
  });

  readonly #replaceSignalHome = Effect.fn("RemoteControlPlane.replaceSignalHome")(function* (
    key: SignalRouteCacheKey,
    home: string | null,
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (dependencies.routeCache)
      yield* dependencies.routeCache.replace<CachedSignalHome>(key, { home }, dependencies.now());
  });

  readonly #purgeRouteCache = Effect.fn("RemoteControlPlane.purgeRouteCache")(function* (
    keys: readonly SignalRouteCacheKey[],
  ): Effect.fn.Return<void, never, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    yield* purgeSignalRoutes(dependencies.routeCache, keys, dependencies.now());
  });

  readonly #ingressHomeRow = Effect.fn("RemoteControlPlane.ingressHomeRow")(function* (
    hostId: string,
  ): Effect.fn.Return<IngressHomeRow | null, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const cache = dependencies.routeCache;
    const startedAt = dependencies.now();
    if (cache) {
      const [signalHome, ingressHome] = yield* Effect.all(
        [
          cache.lookup<CachedSignalHome>(signalHomeKey(hostId), startedAt),
          cache.lookup<CachedSignalHome>(ingressHomeKey(hostId), startedAt),
        ],
        { concurrency: "unbounded" },
      );
      if (signalHome && ingressHome) return { signal_home: signalHome.home, ingress_signal_home: ingressHome.home };
    }
    const read = (database: Pick<D1Database, "prepare">) =>
      remoteCall(() => database.prepare(INGRESS_HOME_ROW_SQL).bind(hostId).first<IngressHomeRow>());
    const row = dependencies.hostTruthDatabase
      ? yield* read(primaryD1(dependencies.hostTruthDatabase))
      : dependencies.addBackCuts.has("ingress")
        ? ((yield* read(clientReplicaD1(dependencies.database) ?? replicaD1(dependencies.database))) ??
          (yield* read(primaryD1(dependencies.database))))
        : yield* read(dependencies.database);
    if (cache && row)
      yield* Effect.all(
        [
          cache.store<CachedSignalHome>(signalHomeKey(hostId), { home: row.signal_home }, startedAt),
          cache.store<CachedSignalHome>(ingressHomeKey(hostId), { home: row.ingress_signal_home }, startedAt),
        ],
        { concurrency: "unbounded", discard: true },
      );
    return row;
  });

  readonly #requireHostReservation = Effect.fn("RemoteControlPlane.requireHostReservation")(function* (
    this: RemoteControlPlane,
    hostId: string,
    userId: string,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const now = dependencies.now();
    if (yield* knownReservationFree(dependencies.hostedAbsence, hostId, now)) return;
    const reservation = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare("SELECT owner_user_id, desired_state FROM hosted_servers WHERE server_id = ? LIMIT 1")
        .bind(hostId)
        .first<{ owner_user_id: string; desired_state: string }>(),
    );
    if (!reservation) return yield* rememberReservationFree(dependencies.hostedAbsence, hostId, now);
    if (reservation.owner_user_id !== userId || reservation.desired_state === "deleted") {
      return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
    }
  });

  readonly #requireReadReservation = Effect.fn("RemoteControlPlane.requireReadReservation")(function* (
    this: RemoteControlPlane,
    hostId: string,
    userId: string,
    reservation: RegisterRead["reservation"],
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    if (reservation) {
      if (reservation.owner_user_id !== userId || reservation.desired_state === "deleted") {
        return yield* new RemoteControlPlaneError(403, "host_owner_mismatch", "This host belongs to another account.");
      }
      return;
    }
    const now = dependencies.now();
    if (yield* knownReservationFree(dependencies.hostedAbsence, hostId, now)) return;
    yield* rememberReservationFree(dependencies.hostedAbsence, hostId, now);
  });

  readonly #registeredOwner = Effect.fn("RemoteControlPlane.registeredOwner")(function* (
    this: RemoteControlPlane,
    hostId: string,
    userId: string,
  ): Effect.fn.Return<RegisterRead, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const row = yield* remoteCall(() =>
      hostTruthPrimary(dependencies, dependencies.database)
        .prepare(REGISTER_READ_BACK_SQL)
        .bind(userId, hostId)
        .first<RegisterReadRow>(),
    );
    const read = registerRead(row, hostId, userId);
    const truth = dependencies.membershipTruth;
    if (truth?.mode === "compare") {
      const found = read.membership;
      truth.compare(
        hostId,
        userId,
        found && { membership_id: found.membership_id, role: found.role },
        dependencies.now(),
      );
    }
    return read;
  });

  readonly #keyHandovers = Effect.fn("RemoteControlPlane.keyHandovers")(function* (
    this: RemoteControlPlane,
    database: D1Database,
    hostId: string,
  ): Effect.fn.Return<HostKeyHandover[], RemoteFailure> {
    const result = yield* remoteCall(() =>
      keyHandoversStatement(database, { sql: "host_id = ?", binds: [hostId] }).all<RemoteHostKeyHandoverRow>(),
    );
    return keyHandoversFromRows(result.results ?? []).get(hostId) ?? [];
  });

  readonly #handoverStored = Effect.fn("RemoteControlPlane.handoverStored")(function* (
    this: RemoteControlPlane,
    database: D1Database,
    handover: HostKeyHandover,
  ): Effect.fn.Return<boolean, RemoteFailure> {
    const row = yield* remoteCall(() =>
      database
        .prepare(
          `SELECT 1 AS stored FROM remote_host_key_handovers
         WHERE host_id = ? AND signature = ? AND issued_at = ? AND previous_public_key = ? AND public_key = ?
           AND previous_signature = ?
         LIMIT 1`,
        )
        .bind(
          handover.hostId,
          handover.signature,
          handover.issuedAt,
          handover.previousPublicKey,
          handover.publicKey,
          handover.previousSignature,
        )
        .first<{ stored: number }>(),
    );
    return row !== null;
  });

  #authEvents(): AuthEventLeases {
    return requestAuthEventLeases.getStore() ?? this.#ownAuthEvents;
  }

  #authEventLeases(outbox: AuthEventOutbox): AuthEventLeaseSet {
    const leases = this.#authEvents();
    return outbox === "host" ? leases.host : leases;
  }

  #leaseAuthEvent(now: number, outbox: AuthEventOutbox = "main"): { eventId: string; until: number } {
    const eventId = crypto.randomUUID();
    this.#authEventLeases(outbox).ids.push(eventId);
    return { eventId, until: now + AUTH_EVENT_CLAIM_MS };
  }

  #authEventStatement(
    event: RemoteAuthEvent,
    now: number,
    condition?: SqlCondition,
    writes?: AuthEventWrites,
  ): D1PreparedStatement {
    if (writes?.outbox === "host") {
      return authEventStatement(writes.database, event, now, condition, this.#leaseAuthEvent(now, "host"), "host");
    }
    return authEventStatement(this.#database, event, now, condition, this.#leaseAuthEvent(now));
  }

  #authEpochEventStatement(
    hostId: string,
    now: number,
    ownerUserId?: string,
    condition?: SqlCondition,
    returned = false,
    writes?: AuthEventWrites,
  ): D1PreparedStatement {
    const outbox = writes?.outbox ?? "main";
    const lease = returned
      ? { eventId: crypto.randomUUID(), until: now + AUTH_EVENT_CLAIM_MS }
      : this.#leaseAuthEvent(now, outbox);
    const returning = returned ? " RETURNING event_id, payload, attempts, pending_targets, created_at" : "";
    return (outbox === "host" && writes ? writes.database : this.#database)
      .prepare(
        outboxSql(
          outbox,
          `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at)
         SELECT ?, json_object('type', 'remote-auth-changed', 'hostId', host_id, 'authEpoch', auth_epoch), ?, 0, ?, ?
         FROM remote_hosts WHERE host_id = ? AND (? IS NULL OR owner_user_id = ?)${condition ? ` AND ${condition.sql}` : ""}${returning}`,
        ),
      )
      .bind(
        lease.eventId,
        now,
        lease.until,
        now,
        hostId,
        ownerUserId ?? null,
        ownerUserId ?? null,
        ...(condition?.binds ?? []),
      );
  }

  readonly #flushAuthEvents = Effect.fn("RemoteControlPlane.flushAuthEvents")(function* (
    this: RemoteControlPlane,
    truthSynced: readonly string[] = [],
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    const dependencies = yield* RemoteDependencies;
    const authEvents = this.#authEvents();
    const hostOutbox = dependencies.hostTruthDatabase;
    const drain = (database: D1Database, leases: AuthEventLeaseSet, outbox: AuthEventOutbox) => {
      const leasedEventIds = leases.ids.splice(0);
      const leasedRows = leases.rows.splice(0);
      const claimDue = leases.unleased;
      leases.unleased = false;
      if (dependencies.addBackCuts.has("claim") && !claimDue && leasedEventIds.length + leasedRows.length === 0) {
        return [];
      }
      return [
        Effect.suspend(() =>
          deliverRemoteAuthEvents({
            database,
            webhookUrls: dependencies.webhookUrls,
            webhookSecret: dependencies.webhookSecret,
            accountLive: dependencies.accountLive,
            hostTruth: dependencies.hostTruth,
            serverWallets: dependencies.serverWallets,
            fetch: dependencies.fetch,
            now: dependencies.now(),
            leasedEventIds,
            leasedRows,
            claimDue,
            truthSynced,
            outbox,
          }),
        ),
      ];
    };
    const deliveries = [
      ...drain(dependencies.database, authEvents, "main"),
      ...(hostOutbox ? drain(hostOutbox, authEvents.host, "host") : []),
    ];
    if (deliveries.length === 0) return;
    const [mainDelivery] = deliveries;
    const delivery =
      deliveries.length === 1 && mainDelivery
        ? mainDelivery
        : Effect.all(deliveries, { concurrency: "unbounded", discard: true });
    if (!dependencies.schedule) return yield* delivery;
    dependencies.schedule(delivery);
  });

  readonly #moveAppsChanges = Effect.fn("RemoteControlPlane.moveAppsChanges")(function* (
    this: RemoteControlPlane,
    writes: AuthEventWrites,
  ): Effect.fn.Return<void, RemoteFailure, RemoteDependencies> {
    if (writes.outbox !== "host") return;
    const dependencies = yield* RemoteDependencies;
    const move = Effect.suspend(() => moveHostAppsChanges(writes.database, dependencies.database));
    if (!dependencies.schedule) return yield* move;
    dependencies.schedule(move);
  });
}

function remoteSessionEndedEvent(
  session: EndedRemoteSession,
): Extract<RemoteAuthEvent, { type: "remote-session-ended" }> {
  return { type: "remote-session-ended", hostId: session.host_id, sessionId: session.session_id };
}

export function remoteSessionEndPush(
  bindings: RemoteAuthEventBindings,
  schedule: (work: Effect.Effect<void, RemoteFailure>) => void,
  fetcher: RemoteFetch = (input, init) => fetch(input, init),
): RemoteSessionEndPush | null {
  if (authEventPushMode(bindings) !== "on") return null;
  return {
    push: Effect.fn("RemoteControlPlane.pushSessionEnds")(function* (
      database: D1Database,
      sessions: readonly EndedRemoteSession[],
      now: number,
      outbox: AuthEventOutbox = "main",
    ) {
      const delivery = authEventDelivery(bindings, now, fetcher);
      const payloads = sessions.map((session) => JSON.stringify(remoteSessionEndedEvent(session)));
      const pushed: PushedAuthEvents =
        payloads.length === 0
          ? { kept: [], retryAt: null }
          : yield* pushAuthEventPayloads(database, delivery, payloads, outbox);
      const hostOutbox = outbox === "host" ? { database, outbox } : {};
      const committed = (missed: boolean) =>
        Effect.sync(() => {
          if (pushed.retryAt !== null)
            (outbox === "host" ? hostAuthEventRetries : authEventRetries).note(pushed.retryAt);
          if (missed)
            schedule(
              deliverRemoteAuthEvents({ ...authEventDelivery(bindings, now, fetcher), ...hostOutbox, claimDue: true }),
            );
          const hosts = hostTruthSessionEndedHosts(payloads);
          const hostTruth = delivery.hostTruth;
          if (hostTruth && hosts.length > 0) schedule(hostTruth.sync(hosts, now));
        });
      return { kept: pushed.kept, committed };
    }),
  };
}

export const notifyAccountProfileChanged = Effect.fn("RemoteControlPlane.notifyProfileChanged")(function* (
  bindings: RemoteAuthEventBindings,
  userId: string,
  waitUntil: (delivery: Effect.Effect<void, RemoteFailure>) => void,
  fetcher: RemoteFetch = (input, init) => fetch(input, init),
) {
  const webhooks = remoteAuthWebhookUrls(bindings).length > 0 && Boolean(bindings.REMOTE_AUTH_WEBHOOK_SECRET?.trim());
  if (!webhooks && !accountLiveNamespace(bindings)) return;
  const now = Date.now();
  yield* remoteCall(() => authEventStatement(bindings.DB, { type: "account-profile-changed", userId }, now).run());
  waitUntil(deliverPendingRemoteAuthEvents(bindings, now, fetcher));
});

export function authEventStatement(
  database: D1Database,
  event: RemoteAuthEvent,
  now: number,
  condition?: SqlCondition,
  lease: { eventId: string; until: number } = { eventId: crypto.randomUUID(), until: now },
  outbox: AuthEventOutbox = "main",
): D1PreparedStatement {
  return database
    .prepare(
      outboxSql(
        outbox,
        `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at)
       SELECT ?, ?, ?, 0, ?, ?${condition ? ` WHERE ${condition.sql}` : ""}`,
      ),
    )
    .bind(lease.eventId, JSON.stringify(event), now, lease.until, now, ...(condition?.binds ?? []));
}

function remoteSignalNotConfigured(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(503, "remote_not_configured", "The Remote Signal URL is not configured.");
}

export function remoteSignalPlan(
  bindings: Pick<
    WorkerBindings,
    | "REMOTE_SIGNAL_URL"
    | "REMOTE_SIGNAL_HOMES"
    | "REMOTE_SIGNAL_HOME_LOCATIONS"
    | "REMOTE_SIGNAL_HOME_COUNTRIES"
    | "REMOTE_SIGNAL_SPREAD_HOMES"
    | "REMOTE_SIGNAL_REBALANCE_HOMES"
  >,
): RemoteSignalPlan | null {
  const entryUrl = bindings.REMOTE_SIGNAL_URL?.trim();
  if (!entryUrl) return null;
  const entryProtocol = urlProtocol(entryUrl);
  if (entryProtocol !== "wss:" && entryProtocol !== "ws:") return null;
  const permitsWs = entryProtocol === "ws:";
  const homes = new Map<string, string>();
  for (const entry of (bindings.REMOTE_SIGNAL_HOMES ?? "").split(",")) {
    if (!entry.trim()) continue;
    const separator = entry.indexOf("=");
    if (separator < 0) return null;
    const id = entry.slice(0, separator).trim();
    const url = entry.slice(separator + 1).trim();
    const protocol = urlProtocol(url);
    if (!isSignalHomeId(id) || homes.has(id)) return null;
    if (protocol !== "wss:" && !(permitsWs && protocol === "ws:")) return null;
    homes.set(id, url);
  }
  if (homes.size === 0)
    return {
      entryUrl,
      homes,
      locations: new Map(),
      countries: new Map(),
      spread: new Set(),
      rebalance: new Set(),
    };
  const locations = signalHomeLocations(bindings.REMOTE_SIGNAL_HOME_LOCATIONS ?? "", homes);
  const countries = signalHomeCountries(bindings.REMOTE_SIGNAL_HOME_COUNTRIES ?? "", homes);
  const spread = knownSignalHomeIds(bindings.REMOTE_SIGNAL_SPREAD_HOMES ?? "", homes);
  const rebalance = knownSignalHomeIds(bindings.REMOTE_SIGNAL_REBALANCE_HOMES ?? "", homes);
  return locations && countries ? { entryUrl, homes, locations, countries, spread, rebalance } : null;
}

function knownSignalHomeIds(value: string, homes: ReadonlyMap<string, string>): ReadonlySet<string> {
  return new Set(
    value
      .split(",")
      .map((id) => id.trim())
      .filter((id) => homes.has(id)),
  );
}

function signalHomeCountries(
  value: string,
  homes: ReadonlyMap<string, string>,
): ReadonlyMap<string, readonly string[]> | null {
  const countries = new Map<string, readonly string[]>();
  for (const entry of value.split(",")) {
    if (!entry.trim()) continue;
    const separator = entry.indexOf("=");
    if (separator < 0) return null;
    const country = entry.slice(0, separator).trim();
    const ids = entry
      .slice(separator + 1)
      .split("+")
      .map((id) => id.trim());
    if (!SIGNAL_COUNTRY_PATTERN.test(country) || countries.has(country)) return null;
    if (ids.some((id) => !homes.has(id)) || new Set(ids).size !== ids.length) return null;
    countries.set(country, ids);
  }
  return countries;
}

function signalHomeLocations(
  value: string,
  homes: ReadonlyMap<string, string>,
): ReadonlyMap<string, SignalLocation> | null {
  const locations = new Map<string, SignalLocation>();
  for (const entry of value.split(",")) {
    if (!entry.trim()) continue;
    const separator = entry.indexOf("=");
    if (separator < 0) return null;
    const id = entry.slice(0, separator).trim();
    const [latitude, longitude, ...rest] = entry.slice(separator + 1).split(":");
    const location = signalLocation(latitude, longitude);
    if (!homes.has(id) || locations.has(id) || rest.length > 0 || !location) return null;
    locations.set(id, location);
  }
  return locations.size === 0 || locations.size === homes.size ? locations : null;
}

export function signalLocation(latitude: unknown, longitude: unknown): SignalLocation | null {
  if (typeof latitude !== "string" || typeof longitude !== "string") return null;
  if (!latitude.trim() || !longitude.trim()) return null;
  const location = { latitude: Number(latitude), longitude: Number(longitude) };
  return Math.abs(location.latitude) <= 90 && Math.abs(location.longitude) <= 180 ? location : null;
}

function urlProtocol(value: string): string | null {
  try {
    return new URL(value).protocol;
  } catch {
    return null;
  }
}

function signalHttpOrigin(signalUrl: string): string | null {
  try {
    const url = new URL(signalUrl);
    if (url.protocol === "wss:") return `https://${url.host}`;
    if (url.protocol === "ws:") return `http://${url.host}`;
    return null;
  } catch {
    return null;
  }
}

function configuredSignalHome(signal: RemoteSignalPlan, id: string | null): RemoteSignalHome | null {
  const url = id === null ? undefined : signal.homes.get(id);
  return id !== null && url !== undefined ? { id, url } : null;
}

function signalHomeAtUrl(signal: RemoteSignalPlan, url: string | null): RemoteSignalHome | null {
  if (url === null) return null;
  for (const [id, homeUrl] of signal.homes) if (homeUrl === url) return { id, url };
  return null;
}

function avoidedSignalUrls(
  signal: RemoteSignalPlan,
  host: RemoteHostRow,
  failedSignalUrl: string | null,
  now: number,
): string[] {
  const failedRecently =
    host.signal_home_failed_at !== null && now - host.signal_home_failed_at < SIGNAL_HOME_FAILURE_HOLD_MS
      ? configuredSignalHome(signal, host.signal_home_failed)
      : null;
  return [failedSignalUrl, failedRecently?.url ?? null].filter((url): url is string => url !== null);
}

function nearSignalHomes(signal: RemoteSignalPlan, avoided: readonly string[], place: SignalHostPlace): string[] {
  const homes = [...signal.homes];
  const available = homes.filter(([, url]) => !avoided.includes(url));
  const ids = (available.length > 0 ? available : homes).map(([id]) => id);
  const countryHomes = place.country === null ? undefined : signal.countries.get(place.country);
  const inCountry = ids.filter((id) => countryHomes?.includes(id));
  if (inCountry.length > 0) return inCountry;
  const location = place.location;
  if (!location || signal.locations.size === 0) return ids;
  const distances = new Map(
    ids.map((id) => {
      const home = signal.locations.get(id);
      return [id, home ? distanceKm(location, home) : Number.POSITIVE_INFINITY];
    }),
  );
  const nearest = Math.min(...distances.values());
  return ids.filter((id) => (distances.get(id) ?? Number.POSITIVE_INFINITY) <= nearest + NEAR_SIGNAL_HOME_MARGIN_KM);
}

function signalHealthUrl(signalUrl: string): string {
  const parsed = new URL(signalUrl);
  return `${parsed.protocol === "ws:" ? "http:" : "https:"}//${parsed.host}/health/ready`;
}

export function signalAnswers(
  fetcher: (input: string, init: RequestInit) => Promise<Response>,
  signalUrl: string,
  timeoutMs: number,
): Effect.Effect<boolean> {
  return Effect.tryPromise({
    try: (signal) =>
      fetcher(signalHealthUrl(signalUrl), {
        method: "GET",
        signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
      }),
    catch: () => null,
  }).pipe(
    Effect.map((response) => response.ok),
    Effect.orElseSucceed(() => false),
  );
}

function distanceKm(from: SignalLocation, to: SignalLocation): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitude = radians(to.latitude - from.latitude);
  const longitude = radians(to.longitude - from.longitude);
  const a =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(longitude / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const rendezvousSignalHome = Effect.fn("RemoteControlPlane.rendezvousSignalHome")(function* (
  hostId: string,
  candidates: readonly string[],
) {
  let chosen: { id: string; score: bigint } | null = null;
  for (const id of candidates) {
    const digest = yield* remoteCall(() =>
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}\n${hostId}`)),
    );
    const score = new DataView(digest).getBigUint64(0);
    if (!chosen || score > chosen.score) chosen = { id, score };
  }
  return chosen?.id ?? null;
});

const decodeAuthEventTargets = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(Schema.String)));

function pendingAuthEventTargets(stored: string | null, targets: readonly string[]): readonly string[] {
  if (stored === null) return targets;
  const pending = Option.getOrUndefined(decodeAuthEventTargets(stored));
  return pending ? targets.filter((target) => pending.includes(target)) : targets;
}

const decodeAccountLiveEvent = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      type: Schema.Literals(["account-servers-changed", "account-profile-changed"]),
      userId: Schema.String,
    }),
  ),
);

function accountLiveChange(payload: string): { userId: string; topic: AccountLiveTopic } | null {
  const event = Option.getOrUndefined(decodeAccountLiveEvent(payload));
  if (!event) return null;
  return { userId: event.userId, topic: event.type === "account-servers-changed" ? "servers" : "profile" };
}

function serversChangedUsers(events: readonly RemoteAuthEventRow[]): string[] {
  return events.flatMap((event) => {
    const change = accountLiveChange(event.payload);
    return change?.topic === "servers" ? [change.userId] : [];
  });
}

function telegramNotConfigured(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(503, "telegram_not_configured", "Telegram is not configured.");
}

function isTelegramGroupChat(chatId: string): boolean {
  return chatId.startsWith("-");
}

function telegramLinkInvalid(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(404, "telegram_link_invalid", "The Telegram link is invalid or expired.");
}

function memberLimitReached(limit: number): RemoteControlPlaneError {
  return new RemoteControlPlaneError(409, "member_limit_reached", `A host can have up to ${limit} members.`);
}

function handoverConflict(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(
    409,
    "host_key_handover_conflict",
    "The host key handover does not start at the current host key.",
  );
}

function licenseUsersFull(): RemoteControlPlaneError {
  return new RemoteControlPlaneError(
    409,
    "license_users_full",
    "The owner's license has no free user. The owner can add users to the license.",
  );
}

function authEventDelivery(bindings: RemoteAuthEventBindings, now: number, fetcher: RemoteFetch) {
  return {
    database: bindings.DB,
    webhookUrls: remoteAuthWebhookUrls(bindings),
    webhookSecret: remoteAuthWebhookSecret(bindings),
    accountLive: accountLiveStore(bindings),
    hostTruth: hostTruthStore(bindings),
    serverWallets: serverWalletCache(bindings),
    fetch: fetcher,
    now,
  };
}

export function deliverPendingRemoteAuthEvents(
  bindings: RemoteAuthEventBindings,
  now: number,
  fetcher: RemoteFetch = (input, init) => fetch(input, init),
  hostOutbox: D1Database | null = null,
) {
  const delivery = authEventDelivery(bindings, now, fetcher);
  if (!hostOutbox) return deliverRemoteAuthEvents(delivery);
  return deliverBothOutboxes(delivery, hostOutbox, false);
}

export function deliverDueRemoteAuthEvents(
  bindings: RemoteAuthEventBindings,
  now: number,
  fetcher: RemoteFetch = (input, init) => fetch(input, init),
  hostOutbox: D1Database | null = null,
) {
  const delivery = authEventDelivery(bindings, now, fetcher);
  if (!hostOutbox) return deliverRemoteAuthEvents({ ...delivery, claimOnlyWhenReplicaShowsDue: true });
  return deliverBothOutboxes(delivery, hostOutbox, true, true);
}

function deliverBothOutboxes(
  delivery: ReturnType<typeof authEventDelivery>,
  hostOutbox: D1Database,
  claimOnlyWhenReplicaShowsDue: boolean,
  sweepRevokedAccounts = false,
) {
  const host = Effect.gen(function* () {
    const moved = yield* Effect.exit(moveHostAppsChanges(hostOutbox, delivery.database));
    const swept = yield* Effect.exit(
      sweepRevokedAccounts
        ? sweepRevokedAccountRemoteSessions(hostOutbox, delivery.database, delivery.now)
        : Effect.void,
    );
    yield* deliverRemoteAuthEvents({ ...delivery, database: hostOutbox, claimOnlyWhenReplicaShowsDue, outbox: "host" });
    yield* moved;
    yield* swept;
  });
  return Effect.all([deliverRemoteAuthEvents({ ...delivery, claimOnlyWhenReplicaShowsDue }), host], {
    concurrency: "unbounded",
    discard: true,
  });
}

interface OpenAccountRemoteSession {
  readonly session_id: string;
  readonly user_id: string;
  readonly auth_session_hash: string | null;
}

const sweepRevokedAccountRemoteSessions = Effect.fn("RemoteControlPlane.sweepRevokedAccountRemoteSessions")(function* (
  host: D1Database,
  main: D1Database,
  now: number,
) {
  const state = yield* remoteCall(() =>
    host.prepare("SELECT cursor FROM host_account_revoke_sweep WHERE id = 1").first<{ cursor: string }>(),
  );
  const listed = yield* remoteCall(() =>
    host
      .prepare(
        `SELECT session_id, user_id, auth_session_hash FROM remote_sessions
            WHERE ended_at IS NULL AND session_id > ? ORDER BY session_id LIMIT ?`,
      )
      .bind(state?.cursor ?? "", ACCOUNT_REVOKE_SWEEP_LIMIT)
      .all<OpenAccountRemoteSession>(),
  );
  const open = listed.results ?? [];
  const hashes = [
    ...new Set(open.flatMap((session) => (session.auth_session_hash ? [session.auth_session_hash] : []))),
  ];
  const live =
    hashes.length === 0
      ? []
      : ((yield* remoteCall(() =>
          primaryD1(main)
            .prepare(ACCOUNT_SESSION_OWNERS_SQL)
            .bind(JSON.stringify(hashes), now)
            .all<AccountSessionOwner>(),
        )).results ?? []);
  const owners = new Map(live.map((session) => [session.token_hash, session.user_id]));
  const ended = open.flatMap((session) =>
    session.auth_session_hash !== null && owners.get(session.auth_session_hash) !== session.user_id
      ? [session.session_id]
      : [],
  );
  const cursor = open.length < ACCOUNT_REVOKE_SWEEP_LIMIT ? "" : (open.at(-1)?.session_id ?? "");
  const saved = host
    .prepare(
      `INSERT INTO host_account_revoke_sweep(id, cursor, swept_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET cursor = excluded.cursor, swept_at = excluded.swept_at`,
    )
    .bind(cursor, now);
  if (ended.length === 0) {
    yield* remoteCall(() => saved.run());
    return { checked: open.length, ended: 0 };
  }
  const scope = listedRemoteSessions(ended);
  const [, endedRows] = yield* remoteCall(() =>
    host.batch<EndedRemoteSession>([
      missedRemoteSessionEndsStatement(host, scope, [], now, "host"),
      endRemoteSessionsStatement(host, scope, now),
      saved,
    ]),
  );
  return { checked: open.length, ended: endedRows?.results?.length ?? 0 };
});

interface HostAppsChangeRow {
  readonly change_id: string;
  readonly kind: string;
  readonly host_id: string;
  readonly from_user_id: string | null;
  readonly to_user_id: string | null;
  readonly created_at: number;
}

const moveHostAppsChanges = Effect.fn("RemoteControlPlane.moveHostAppsChanges")(function* (
  host: D1Database,
  main: D1Database,
) {
  const listed = yield* remoteCall(() =>
    host
      .prepare(
        `SELECT change_id, kind, host_id, from_user_id, to_user_id, created_at FROM host_apps_changes
          ORDER BY created_at, change_id LIMIT ?`,
      )
      .bind(HOST_APPS_CHANGES_PER_MOVE)
      .all<HostAppsChangeRow>(),
  );
  const changes = listed.results ?? [];
  if (changes.length === 0) return;
  yield* remoteCall(() =>
    main.batch(
      changes.map((change) =>
        main
          .prepare(
            `INSERT INTO apps_host_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(change_id) DO NOTHING`,
          )
          .bind(
            change.change_id,
            change.kind,
            change.host_id,
            change.from_user_id,
            change.to_user_id,
            change.created_at,
          ),
      ),
    ),
  );
  yield* remoteCall(() =>
    host
      .prepare("DELETE FROM host_apps_changes WHERE change_id IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify(changes.map((change) => change.change_id)))
      .run(),
  );
});

export function retryPendingHostStateInvalidations(bindings: RemoteAuthEventBindings, now: number) {
  return retryHostStateInvalidations({
    database: bindings.DB,
    hostState: hostStateStore(bindings.HOST_STATE, bindings.HOST_STATE_MODE),
    now,
  });
}

function hostStateRetryStatement(database: D1Database, hostId: string, now: number): D1PreparedStatement {
  return database
    .prepare(
      `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, pending_targets)
       VALUES (?, json_object('type', 'host-state-invalidate', 'hostId', ?), ?, 0, ?, ?)`,
    )
    .bind(crypto.randomUUID(), hostId, now, now, HOST_STATE_RETRY_TARGETS);
}

const decodeHostStateRetry = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ type: Schema.Literal("host-state-invalidate"), hostId: Schema.String })),
);

const retryHostStateInvalidations = Effect.fn("RemoteControlPlane.retryHostStateInvalidations")(function* (input: {
  database: D1Database;
  hostState: HostStateStore | null;
  now: number;
}) {
  const { database, hostState, now } = input;
  if (!hostState) return;
  const claimed = yield* remoteCall(() =>
    database
      .prepare(
        `UPDATE remote_auth_events SET attempts = attempts + 1, next_attempt_at = ?
           WHERE event_id IN (
             SELECT event_id FROM remote_auth_events
              WHERE next_attempt_at <= ? AND pending_targets = ? ORDER BY created_at LIMIT 50
           )
           RETURNING event_id, payload, created_at`,
      )
      .bind(now + HOST_STATE_RETRY_MS, now, HOST_STATE_RETRY_TARGETS)
      .all<{ event_id: string; payload: string; created_at: number }>(),
  );
  const byHost = new Map<string, string[]>();
  const done: string[] = [];
  for (const event of claimed.results ?? []) {
    const retry = Option.getOrUndefined(decodeHostStateRetry(event.payload));
    if (!retry || event.created_at <= now - HOST_STATE_RECHECK_MS) done.push(event.event_id);
    else byHost.set(retry.hostId, [...(byHost.get(retry.hostId) ?? []), event.event_id]);
  }
  const applied = yield* Effect.forEach(
    [...byHost],
    ([hostId, events]) => hostState.invalidate(hostId).pipe(Effect.map((ok) => (ok ? events : []))),
    { concurrency: AUTH_EVENT_SEND_CONCURRENCY },
  );
  const deleted = [...done, ...applied.flat()];
  if (deleted.length === 0) return;
  yield* remoteCall(() =>
    database
      .prepare("DELETE FROM remote_auth_events WHERE event_id IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify(deleted))
      .run(),
  );
});

const authEventRetries = authEventRetryHints();
const hostAuthEventRetries = authEventRetryHints();

function authEventRetryHints() {
  let dueTimes: number[] = [];
  return {
    note(dueAt: number) {
      dueTimes.push(dueAt);
      if (dueTimes.length <= AUTH_EVENT_RETRY_HINTS_KEPT) return;
      dueTimes = dueTimes.sort((left, right) => left - right).slice(0, AUTH_EVENT_RETRY_HINTS_KEPT);
    },
    due: (now: number) => dueTimes.some((dueAt) => dueAt <= now),
    forget(now: number) {
      dueTimes = dueTimes.filter((dueAt) => dueAt > now);
    },
  };
}

function pushesServerNotices(dependencies: { addBackCuts: ReadonlySet<TruthAddBackCut>; authEventPush: boolean }) {
  return dependencies.addBackCuts.has("notices") && dependencies.authEventPush;
}

const pushServersChanged = Effect.fn("RemoteControlPlane.pushServersChanged")(function* (input: {
  database: D1Database;
  webhookUrls: readonly string[];
  webhookSecret: string | null;
  accountLive: AccountLiveStore | null;
  serverWallets: ServerWalletCache | null;
  fetch: RemoteFetch;
  now: number;
  userIds: readonly string[];
  bookmark: string | null;
}) {
  if (input.userIds.length === 0) return;
  if (input.serverWallets) yield* purgeServerWallets(input.serverWallets, input.userIds, input.now);
  const payloads = input.userIds.map((userId) => JSON.stringify({ type: "account-servers-changed", userId }));
  const accountLive = input.accountLive;
  const live = yield* Effect.forkChild(
    accountLive
      ? accountLive.changed(
          input.userIds.map((userId) => ({ userId, topics: ["servers" as const] })),
          input.bookmark,
        )
      : Effect.succeed<ReadonlySet<string>>(new Set()),
    { startImmediately: true },
  );
  const pushed = yield* pushAuthEventPayloads(input.database, input, payloads);
  const reached = yield* Fiber.join(live).pipe(Effect.orElseSucceed((): ReadonlySet<string> => new Set()));
  const retryAt = input.now + AUTH_EVENT_RETRY_MS;
  const missed = accountLive
    ? input.userIds.flatMap((userId, index) => (reached.has(userId) ? [] : [payloads[index]]))
    : [];
  const liveRetries = missed.map((payload) =>
    input.database
      .prepare(
        `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at, pending_targets)
           VALUES (?, ?, ?, 1, ?, ?, ?)`,
      )
      .bind(crypto.randomUUID(), payload, input.now, retryAt, input.now, JSON.stringify([ACCOUNT_LIVE_TARGET])),
  );
  const rows = [...pushed.kept, ...liveRetries];
  if (rows.length > 0) yield* remoteCall(() => input.database.batch(rows));
  if (pushed.retryAt !== null || liveRetries.length > 0) authEventRetries.note(retryAt);
});

const deliverRemoteAuthEvents = Effect.fn("RemoteControlPlane.deliverAuthEvents")(function* (input: {
  database: D1Database;
  webhookUrls: readonly string[];
  webhookSecret: string | null;
  accountLive: AccountLiveStore | null;
  hostTruth?: HostTruthStore | null;
  serverWallets?: ServerWalletCache | null;
  fetch: RemoteFetch;
  now: number;
  leasedEventIds?: readonly string[];
  leasedRows?: readonly LeasedAuthEventRow[];
  claimDue?: boolean;
  truthSynced?: readonly string[];
  claimOnlyWhenReplicaShowsDue?: boolean;
  outbox?: AuthEventOutbox;
}) {
  const { webhookSecret, accountLive } = input;
  const outbox = input.outbox ?? "main";
  const retries = outbox === "host" ? hostAuthEventRetries : authEventRetries;
  const webhookUrls = webhookSecret ? input.webhookUrls : [];
  const hostTruth = input.hostTruth ?? null;
  if (webhookUrls.length === 0 && !accountLive && !hostTruth) return;
  const leasedEventIds = input.leasedEventIds ?? [];
  const leasedRows = input.leasedRows ?? [];
  const selected =
    leasedEventIds.length === 0
      ? []
      : ((yield* remoteCall(() =>
          input.database
            .prepare(
              outboxSql(
                outbox,
                `SELECT event_id, payload, attempts, pending_targets, created_at FROM remote_auth_events
               WHERE event_id IN (SELECT value FROM json_each(?)) ORDER BY created_at`,
              ),
            )
            .bind(JSON.stringify(leasedEventIds))
            .all<LeasedAuthEventRow>(),
        )).results ?? []);
  const leased = [...leasedRows, ...selected];
  const claimDirectly =
    input.claimDue === true ||
    (leasedEventIds.length === 0 && leasedRows.length === 0 && !input.claimOnlyWhenReplicaShowsDue);
  const pollReplica = !claimDirectly && (input.claimOnlyWhenReplicaShowsDue === true || retries.due(input.now));
  if (claimDirectly || pollReplica) retries.forget(input.now);
  const due =
    claimDirectly ||
    (pollReplica &&
      (yield* remoteCall(() =>
        replicaD1(input.database)
          .prepare(
            outboxSql(
              outbox,
              "SELECT 1 FROM remote_auth_events WHERE next_attempt_at <= ? AND pending_targets IS NOT ? AND pending_targets IS NOT ? LIMIT 1",
            ),
          )
          .bind(input.now, HOST_STATE_RETRY_TARGETS, HOST_TRUTH_RETRY_TARGETS)
          .first(),
      )) !== null);
  const claimed = due
    ? ((yield* remoteCall(() =>
        input.database
          .prepare(
            outboxSql(
              outbox,
              `UPDATE remote_auth_events SET next_attempt_at = ?, attempted_at = ?
             WHERE event_id IN (
               SELECT event_id FROM remote_auth_events
                WHERE next_attempt_at <= ? AND pending_targets IS NOT ? AND pending_targets IS NOT ?
                ORDER BY created_at LIMIT ?
             )
             RETURNING event_id, payload, attempts, pending_targets, created_at`,
            ),
          )
          .bind(
            input.now + AUTH_EVENT_CLAIM_MS,
            input.now,
            input.now,
            HOST_STATE_RETRY_TARGETS,
            HOST_TRUTH_RETRY_TARGETS,
            AUTH_EVENT_CLAIM_LIMIT,
          )
          .all<RemoteAuthEventRow & { created_at: number }>(),
      )).results ?? [])
    : [];
  if (claimed.length >= AUTH_EVENT_CLAIM_LIMIT) retries.note(input.now);
  const events = [...claimed, ...leased].sort((left, right) => left.created_at - right.created_at);
  if (input.serverWallets) yield* purgeServerWallets(input.serverWallets, serversChangedUsers(events), input.now);
  const plans = events.map((event) => {
    const change = accountLive ? accountLiveChange(event.payload) : null;
    const targets = pendingAuthEventTargets(
      event.pending_targets,
      change ? [...webhookUrls, ACCOUNT_LIVE_TARGET] : webhookUrls,
    );
    return { event, change: targets.includes(ACCOUNT_LIVE_TARGET) ? change : null, targets };
  });
  const liveChanges = plans.flatMap((plan) =>
    plan.change ? [{ userId: plan.change.userId, topics: [plan.change.topic] }] : [],
  );
  const liveDelivery = yield* Effect.forkChild(
    accountLive && liveChanges.length > 0
      ? (outbox === "host" ? Effect.succeed(null) : primaryBookmark(input.database)).pipe(
          Effect.flatMap((bookmark) => accountLive.changed(liveChanges, bookmark)),
        )
      : Effect.succeed<ReadonlySet<string>>(new Set()),
    { startImmediately: true },
  );
  const retry = Effect.fn("RemoteControlPlane.retryAuthEvent")(function* (
    event: RemoteAuthEventRow,
    failed: readonly string[],
  ) {
    const delay = Math.min(AUTH_EVENT_RETRY_MS * 2 ** Math.min(event.attempts, 6), 60 * 60_000);
    yield* remoteCall(() =>
      input.database
        .prepare(
          outboxSql(
            outbox,
            "UPDATE remote_auth_events SET attempts = attempts + 1, next_attempt_at = ?, attempted_at = ?, pending_targets = ? WHERE event_id = ?",
          ),
        )
        .bind(input.now + delay, input.now, JSON.stringify(failed), event.event_id)
        .run(),
    );
    retries.note(input.now + delay);
  });
  const markDelivered = Effect.fn("RemoteControlPlane.markAuthEventDelivered")(function* (event: RemoteAuthEventRow) {
    const marked = yield* Effect.result(
      remoteCall(() =>
        input.database
          .prepare(
            outboxSql(
              outbox,
              "UPDATE remote_auth_events SET next_attempt_at = ?, pending_targets = NULL WHERE event_id = ?",
            ),
          )
          .bind(REMOTE_AUTH_EVENT_DELIVERED, event.event_id)
          .run(),
      ),
    );
    if (Result.isFailure(marked)) yield* retry(event, []);
  });
  yield* Effect.forEach(
    plans,
    ({ event, change, targets }) =>
      Effect.gen(function* () {
        const sent = yield* Effect.forEach(
          targets.filter((target) => target !== ACCOUNT_LIVE_TARGET),
          (url) =>
            Effect.result(sendAuthEvent(input, url, event.payload, false)).pipe(
              Effect.map((delivery) => ({ url, delivery })),
            ),
          { concurrency: "unbounded" },
        );
        const failed = sent.filter((target) => Result.isFailure(target.delivery)).map((target) => target.url);
        if (change && !(yield* Fiber.join(liveDelivery)).has(change.userId)) failed.push(ACCOUNT_LIVE_TARGET);
        if (failed.length === 0) yield* markDelivered(event);
        else yield* retry(event, failed);
      }),
    { concurrency: AUTH_EVENT_SEND_CONCURRENCY, discard: true },
  ).pipe(
    Effect.ensuring(
      hostTruth
        ? Effect.suspend(() =>
            hostTruth.sync(
              hostTruthSessionEndedHosts(
                events.filter((event) => event.attempts === 0).map((event) => event.payload),
              ).filter((hostId) => !input.truthSynced?.includes(hostId)),
              input.now,
            ),
          )
        : Effect.void,
    ),
  );
});

const pushRemoteAuthEvents = Effect.fn("RemoteControlPlane.pushAuthEvents")(function* (input: {
  database: D1Database;
  webhookUrls: readonly string[];
  webhookSecret: string | null;
  hostTruth: HostTruthStore | null;
  fetch: RemoteFetch;
  now: number;
  events: readonly RemoteAuthEvent[];
  truthSynced: readonly string[];
}) {
  const payloads = input.events.map((event) => JSON.stringify(event));
  const pushed = yield* pushAuthEventPayloads(input.database, input, payloads);
  const keep = keepPushedAuthEvents(input.database, pushed).pipe(
    Effect.tapError(() => Effect.sync(() => console.error("Pushed auth events could not be kept in D1."))),
  );
  const hostTruth = input.hostTruth;
  yield* keep.pipe(
    Effect.ensuring(
      hostTruth
        ? Effect.suspend(() =>
            hostTruth.sync(
              hostTruthSessionEndedHosts(payloads).filter((hostId) => !input.truthSynced.includes(hostId)),
              input.now,
            ),
          )
        : Effect.void,
    ),
  );
});

function keepPushedAuthEvents(database: D1Database, pushed: PushedAuthEvents): Effect.Effect<void, RemoteFailure> {
  if (pushed.kept.length === 0) return Effect.void;
  return remoteCall(() => database.batch([...pushed.kept])).pipe(
    Effect.tap(() => Effect.sync(() => (pushed.retryAt === null ? undefined : authEventRetries.note(pushed.retryAt)))),
    Effect.asVoid,
  );
}

function missedRemoteSessionEnds(result: D1Result | undefined): boolean {
  return (result?.meta.changes ?? 0) > 0;
}

function endedRemoteSessionRows(result: D1Result<EndedRemoteSession> | undefined): readonly EndedRemoteSession[] {
  return result?.results ?? [];
}

const PUBLIC_KEY_HEADER = "-----BEGIN PUBLIC KEY-----";
const PUBLIC_KEY_FOOTER = "-----END PUBLIC KEY-----";

const verifyEd25519 = Effect.fn("RemoteControlPlane.verifyEd25519")(function* (
  publicKeyPem: string,
  signature: string,
  message: Uint8Array<ArrayBuffer>,
) {
  const verified = yield* Effect.result(
    Effect.tryPromise(async () => {
      const key = await crypto.subtle.importKey("spki", spkiFromPem(publicKeyPem), { name: "Ed25519" }, false, [
        "verify",
      ]);
      return crypto.subtle.verify({ name: "Ed25519" }, key, decodeBase64Url(signature), message);
    }),
  );
  return Result.isSuccess(verified) && verified.success;
});

function spkiFromPem(pem: string): Uint8Array<ArrayBuffer> {
  const trimmed = pem.trim();
  if (!trimmed.startsWith(PUBLIC_KEY_HEADER) || !trimmed.endsWith(PUBLIC_KEY_FOOTER)) throw invalid("host public key");
  const encoded = trimmed.slice(PUBLIC_KEY_HEADER.length, -PUBLIC_KEY_FOOTER.length).replace(/\s/gu, "");
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) throw invalid("host public key");
  return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
}

function requiredIdentifier(value: string, name: string): string {
  if (!/^[A-Za-z0-9:_-]{1,128}$/u.test(value)) throw invalid(name);
  return value;
}

function requiredText(value: string, maximum: number, name: string): string {
  const text = value.trim();
  if (!text || text.length > maximum) throw invalid(name);
  return text;
}

function storedAppearance(shape: string | null, color: string | null): ServerAppearance | null {
  if (!isServerAppearanceShape(shape)) return null;
  return { shape, color: isServerAppearanceColor(color) ? color : null };
}

function invalid(name: string): RemoteControlPlaneError {
  return new RemoteControlPlaneError(400, "invalid_remote_request", `The ${name} is invalid.`);
}

export const verifyRemoteServiceSignature = Effect.fn("RemoteControlPlane.verifyServiceSignature")(function* (
  secret: string,
  body: string,
  timestamp: string,
  signature: string,
  now = Date.now(),
) {
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(now - timestampSeconds * 1_000) > 5 * 60_000) return false;
  const result = yield* Effect.result(
    Effect.gen(function* () {
      const key = yield* remoteCall(() => sharedHmacSha256Key(secret, "verify"));
      const signatureBytes = yield* remoteValidate(() => decodeBase64Url(signature));
      return yield* remoteCall(() =>
        crypto.subtle.verify("HMAC", key, signatureBytes, new TextEncoder().encode(`${timestamp}.${body}`)),
      );
    }),
  );
  return Result.isSuccess(result) && result.success;
});

function parseJwk(value: string): JWK {
  const parsed = JSON.parse(value);
  if (!isDynamicRecord(parsed) || parsed.kty !== "EC") {
    throw new Error("REMOTE_TICKET_PRIVATE_JWK is invalid.");
  }
  return { ...parsed, kty: "EC" };
}

function parseJwks(value: string, keyId: string): RemotePublicJwks {
  const parsed = JSON.parse(value);
  if (!isDynamicRecord(parsed) || !Array.isArray(parsed.keys)) {
    throw new Error("REMOTE_TICKET_PUBLIC_JWKS is invalid.");
  }
  const keys = parsed.keys.map(parsePublicJwk);
  if (!keys.some((key) => key.kid === keyId && key.kty === "EC"))
    throw new Error("The public JWKS does not contain the active key.");
  return { keys };
}

const PRIVATE_JWK_MEMBERS = new Set(["d", "p", "q", "dp", "dq", "qi", "oth", "k"]);

function parsePublicJwk(value: unknown): RemotePublicJwk {
  if (!isDynamicRecord(value) || !isString(value.kid) || !isString(value.kty)) {
    throw new Error("REMOTE_TICKET_PUBLIC_JWKS is invalid.");
  }
  const publicMembers = Object.entries(value).filter(([name]) => !PRIVATE_JWK_MEMBERS.has(name));
  return { ...Object.fromEntries(publicMembers), kid: value.kid, kty: value.kty };
}
