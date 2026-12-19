import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect, Schema } from "effect";
import { accountActivityDay } from "./account-activity";
import {
  type AccountAnalytics,
  MAX_SERVER_USAGE_AI_TASKS,
  MAX_SERVER_USAGE_MEMBERS,
  MAX_SERVER_USAGE_MESSAGES,
  SERVER_USAGE_CLIENTS,
  type ServerUsageClients,
  type ServerUsageKind,
} from "./account-analytics";
import { sha256 } from "./crypto";

const SERVER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/u;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const DAY_MS = 24 * 60 * 60_000;
const MAX_SERVER_USAGE_AGE_DAYS = 15;
const SERVER_USAGE_REPORT_ID_LENGTH = 16;

class ServerUsageError extends Schema.TaggedError<ServerUsageError>()("ServerUsageError", {}) {}

export interface ServerUsageReport {
  serverId: string;
  day: string;
  aiTasks: number;
  activeMembers: number;
  clients: ServerUsageClients;
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

function isReportableDay(day: string, now: number): boolean {
  if (!DAY_PATTERN.test(day)) return false;
  const today = accountActivityDay(now);
  const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - MAX_SERVER_USAGE_AGE_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
  return day <= today && day >= oldest;
}

function readClients(value: unknown): ServerUsageClients | null {
  if (value === undefined) return {};
  if (!isDynamicRecord(value)) return null;
  const clients: ServerUsageClients = {};
  for (const kind of SERVER_USAGE_CLIENTS) {
    const counts = value[kind];
    if (counts === undefined) continue;
    if (
      !isDynamicRecord(counts) ||
      !isCount(counts.activeMembers, MAX_SERVER_USAGE_MEMBERS) ||
      !isCount(counts.messages, MAX_SERVER_USAGE_MESSAGES)
    )
      return null;
    clients[kind] = { activeMembers: counts.activeMembers, messages: counts.messages };
  }
  return clients;
}

export function readServerUsageReport(body: DynamicRecord, now: number): ServerUsageReport | null {
  const { serverId, day, aiTasks, activeMembers } = body;
  if (!isString(serverId) || !SERVER_ID_PATTERN.test(serverId)) return null;
  if (!isString(day) || !isReportableDay(day, now)) return null;
  if (!isCount(aiTasks, MAX_SERVER_USAGE_AI_TASKS) || !isCount(activeMembers, MAX_SERVER_USAGE_MEMBERS)) return null;
  const clients = readClients(body.clients);
  if (!clients) return null;
  return { serverId, day, aiTasks, activeMembers, clients };
}

const serverUsageReportId = Effect.fn("ServerUsage.reportId")(function* (report: ServerUsageReport) {
  const digest = yield* sha256(`server-usage:${report.serverId}:${report.day}`).pipe(
    Effect.mapError(() => new ServerUsageError({})),
  );
  return digest.slice(0, SERVER_USAGE_REPORT_ID_LENGTH);
});

const SERVER_USAGE_HOST_SQL = `SELECT EXISTS(SELECT 1 FROM hosted_servers s WHERE s.server_id = h.host_id) AS hosted
   FROM remote_hosts h
  WHERE h.host_id = ? AND h.owner_user_id = ?`;

const SERVER_USAGE_OWNER_SQL = "SELECT analytics_enabled FROM users WHERE id = ?";

const serverUsageRead = <Row>(statement: D1PreparedStatement) =>
  Effect.tryPromise({ try: () => statement.first<Row>(), catch: () => new ServerUsageError({}) });

export const recordServerUsage = Effect.fn("ServerUsage.record")(function* (
  databases: { readonly database: D1Database; readonly hosts: D1Database },
  analytics: AccountAnalytics,
  ownerId: string,
  report: ServerUsageReport,
) {
  const [server, owner] = yield* Effect.all(
    [
      serverUsageRead<{ hosted: number }>(
        databases.hosts.prepare(SERVER_USAGE_HOST_SQL).bind(report.serverId, ownerId),
      ),
      serverUsageRead<{ analytics_enabled: number | null }>(
        databases.database.prepare(SERVER_USAGE_OWNER_SQL).bind(ownerId),
      ),
    ],
    { concurrency: "unbounded" },
  );
  if (!server || !owner || owner.analytics_enabled === 0) return { recorded: false };
  const kind: ServerUsageKind = server.hosted ? "hosted" : "self";
  const reportId = yield* serverUsageReportId(report);
  analytics.track(ownerId, {
    name: "server_usage_day",
    reportId,
    day: report.day,
    kind,
    aiTasks: report.aiTasks,
    activeMembers: report.activeMembers,
    clients: report.clients,
  });
  return { recorded: true };
});
