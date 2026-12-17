import {
  analyticsRange,
  type ClientAgentSummary,
  type HostAnalytics,
  type HostAnalyticsInput,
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
  readonly report: UsageReport;
  readonly request: number;
  readonly fetchedAt: number;
}

const reports = new Map<string, KeptReport>();
const requests = new Map<string, Promise<UsageReport>>();
let lastRequest = 0;

export function usageRange(days: number, agentId: string | undefined): HostAnalyticsInput {
  const { startDate, endDate, timeZone } = analyticsRange("", days);
  return agentId === undefined ? { startDate, endDate, timeZone } : { startDate, endDate, timeZone, agentId };
}

function reportKey(serverId: string, range: HostAnalyticsInput): string {
  return JSON.stringify([serverId, range.startDate, range.endDate, range.timeZone, range.agentId ?? null]);
}

function keep(key: string, report: UsageReport, request: number): void {
  const kept = reports.get(key);
  if (kept && kept.request > request) return;
  reports.delete(key);
  reports.set(key, { report, request, fetchedAt: Date.now() });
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
  if (running && !fresh) return running;
  const request = ++lastRequest;
  const reading = Promise.all([
    port.agent.getHostAnalytics({ ...range }, serverId),
    port.agent.listAgents(serverId),
  ]).then(([result, agents]) => {
    const report = { result, agents };
    keep(key, report, request);
    return report;
  });
  requests.set(key, reading);
  const forget = () => {
    if (requests.get(key) === reading) requests.delete(key);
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
