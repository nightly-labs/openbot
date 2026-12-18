import {
  analyticsRange,
  type ClientAgentSummary,
  type HostAnalytics,
  type HostAnalyticsInput,
  LOCAL_SERVER_ID,
} from "@openbot/contracts/ipc";
import { usagePeriodDays } from "@openbot/ui/features/usage/usage-format";
import type { UsagePort } from "./usage-port";

const KEPT_REPORTS = 12;
const PREFETCH_FRESH_MS = 10_000;
export const USAGE_WARM_UP_DELAY_MS = 3_000;

export interface UsageReport {
  readonly result: HostAnalytics | null;
  readonly agents: ClientAgentSummary[];
}

interface KeptReport {
  readonly serverId: string;
  readonly report: UsageReport;
  readonly request: number;
  readonly fetchedAt: number;
}

interface PendingRequest {
  readonly serverId: string;
  readonly promise: Promise<UsageReport>;
}

const reports = new Map<string, KeptReport>();
const requests = new Map<string, PendingRequest>();
const forgottenAt = new Map<string, number>();
let cacheAccount: string | null = null;
let keptServers: ReadonlySet<string> | null = null;
let clearedAt = 0;
let lastRequest = 0;

export function keepUsageReports(accountId: string | null, keepServerIds: readonly string[] = []): void {
  if (accountId === null || accountId !== cacheAccount) {
    clearedAt = ++lastRequest;
    forgottenAt.clear();
    reports.clear();
    requests.clear();
    cacheAccount = accountId;
    keptServers = accountId === null ? null : new Set([LOCAL_SERVER_ID, ...keepServerIds]);
    return;
  }
  const kept = new Set([LOCAL_SERVER_ID, ...keepServerIds]);
  if (keptServers) {
    for (const serverId of keptServers) if (!kept.has(serverId)) forgottenAt.set(serverId, ++lastRequest);
  }
  keptServers = kept;
  for (const [key, entry] of reports) if (!kept.has(entry.serverId)) reports.delete(key);
  for (const [key, entry] of requests) {
    if (kept.has(entry.serverId)) continue;
    forgottenAt.set(entry.serverId, ++lastRequest);
    requests.delete(key);
  }
}

export function forgetUsageReports(serverId: string): void {
  forgottenAt.set(serverId, ++lastRequest);
  for (const [key, entry] of reports) if (entry.serverId === serverId) reports.delete(key);
  for (const [key, entry] of requests) if (entry.serverId === serverId) requests.delete(key);
}

export function usageRange(days: number, agentId: string | undefined): HostAnalyticsInput {
  const { startDate, endDate, timeZone } = analyticsRange("", days);
  return agentId === undefined ? { startDate, endDate, timeZone } : { startDate, endDate, timeZone, agentId };
}

function reportKey(serverId: string, range: HostAnalyticsInput): string {
  return JSON.stringify([serverId, range.startDate, range.endDate, range.timeZone, range.agentId ?? null]);
}

function keep(key: string, serverId: string, report: UsageReport, request: number): void {
  const kept = reports.get(key);
  if (kept && kept.request > request) return;
  reports.delete(key);
  reports.set(key, { serverId, report, request, fetchedAt: Date.now() });
  for (const oldest of reports.keys()) {
    if (reports.size <= KEPT_REPORTS) break;
    reports.delete(oldest);
  }
}

export function cachedUsageReport(serverId: string, range: HostAnalyticsInput): UsageReport | undefined {
  return reports.get(reportKey(serverId, range))?.report;
}

export function fetchUsageReport(
  port: UsagePort,
  serverId: string,
  range: HostAnalyticsInput,
  fresh: boolean,
): Promise<UsageReport> {
  const key = reportKey(serverId, range);
  const running = requests.get(key);
  if (running && !fresh) return running.promise;
  const request = ++lastRequest;
  const reading = Promise.all([
    port.agent.getHostAnalytics({ ...range }, serverId),
    port.agent.listAgents(serverId),
  ]).then(([result, agents]) => {
    const report = { result, agents };
    const forgotten = Math.max(clearedAt, forgottenAt.get(serverId) ?? 0);
    if (request > forgotten && (!keptServers || keptServers.has(serverId))) keep(key, serverId, report, request);
    return report;
  });
  requests.set(key, { serverId, promise: reading });
  const forget = () => {
    if (requests.get(key)?.promise === reading) requests.delete(key);
  };
  reading.then(forget, forget);
  return reading;
}

export function prefetchUsageReport(
  port: UsagePort,
  serverId: string,
  range = usageRange(usagePeriodDays["30d"], undefined),
): void {
  const key = reportKey(serverId, range);
  const kept = reports.get(key);
  if (requests.has(key) || (kept && Date.now() - kept.fetchedAt < PREFETCH_FRESH_MS)) return;
  fetchUsageReport(port, serverId, range, false).catch(() => undefined);
}
