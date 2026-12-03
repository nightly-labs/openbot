import { createHmac } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { redactText } from "@openbot/logging";
import { Schema } from "effect";
import { connectClickHouse, credentials, type QueryResult, runQuery } from "./openpanel-sql";
import { readScriptArguments } from "./script-arguments";

const USAGE = `Usage:
  bun scripts/release-health.ts <version | latest> [options]
Options:
  --previous <version>  compare with this release (default: the release before <version>)
  --hours <n>           compare the first n hours after each release (default: all hours, at most 72)
  --quiet               print one line with no data (for public CI logs)
  --discord             when a row is worse or the check fails, post to RELEASE_REGRESSION_WEBHOOK_URL
  --state <file>        with --discord: post the same worse rows of a release only once
  --max-age <hours>     stop with code 0 when <version> is older than this (for the scheduled run)`;

const REPOSITORY = "nightly-labs/openbot";
const MAX_WINDOW_HOURS = 72;
const MIN_STARTS = 200;
const MIN_COMPUTERS = 200;
const MIN_INSTALLS = 50;
const ARRIVAL_MARGIN_MINUTES = 15;
const BRICK_SHARE = 0.5;
const BRICK_MIN_INSTALLS = 20;
const WORSE_Z = 3.09;
const WATCH_Z = 1.645;
const GROUPS = ["all", "darwin", "win32", "linux", "server"] as const;
const DESKTOP_GROUPS = new Set(["all", "darwin", "win32", "linux"]);
const VERSION = /^v?(\d+\.\d+\.\d+)$/u;
const DISCORD_WEBHOOK = /^https:\/\/(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/u;
const NETWORK_TIMEOUT_MS = 30_000;
const LOOKBACK_DAYS = 60;
const MIN_EXPOSURE_HOURS = 1;
const MAX_EXPOSURE_HOURS = 12;

type Status = "worse" | "watch" | "ok" | "waiting" | "info";
type Unit = "count" | "share" | "per100" | "ms";

interface Limit {
  readonly floor: number;
  readonly ratio: number;
  readonly z: number;
}

interface MetricSpec {
  readonly metric: string;
  readonly unit: Unit;
  readonly lowerIsWorse: boolean;
  readonly worse: Limit;
  readonly watch: Limit;
  readonly minN: number;
  readonly gates: boolean;
}

const METRICS = {
  finished: {
    metric: "finished starts",
    unit: "share",
    lowerIsWorse: true,
    worse: { floor: 0.03, ratio: 1, z: WORSE_Z },
    watch: { floor: 0.015, ratio: 1, z: WATCH_Z },
    minN: MIN_STARTS,
    gates: true,
  },
  crashes: {
    metric: "computers with a crash",
    unit: "share",
    lowerIsWorse: false,
    worse: { floor: 0.01, ratio: 1.5, z: WORSE_Z },
    watch: { floor: 0.005, ratio: 1.2, z: WATCH_Z },
    minN: MIN_COMPUTERS,
    gates: true,
  },
  startupCrashes: {
    metric: "computers with a startup crash (< 1 min)",
    unit: "share",
    lowerIsWorse: false,
    worse: { floor: 0.005, ratio: 1.5, z: WORSE_Z },
    watch: { floor: 0.0025, ratio: 1.2, z: WATCH_Z },
    minN: MIN_COMPUTERS,
    gates: true,
  },
  quitHangs: {
    metric: "computers with a quit hang",
    unit: "share",
    lowerIsWorse: false,
    worse: { floor: 0.03, ratio: 1.25, z: WORSE_Z },
    watch: { floor: 0.015, ratio: 1.1, z: WATCH_Z },
    minN: MIN_COMPUTERS,
    gates: true,
  },
  arrivals: {
    metric: "update arrivals",
    unit: "share",
    lowerIsWorse: true,
    worse: { floor: 0.05, ratio: 1, z: WORSE_Z },
    watch: { floor: 0.025, ratio: 1, z: WATCH_Z },
    minN: MIN_INSTALLS,
    gates: true,
  },
  newInstallCrashes: {
    metric: "new installs with a crash",
    unit: "share",
    lowerIsWorse: false,
    worse: { floor: 0.01, ratio: 1.5, z: WORSE_Z },
    watch: { floor: 0.005, ratio: 1.2, z: WATCH_Z },
    minN: MIN_COMPUTERS,
    gates: false,
  },
} as const satisfies Record<string, MetricSpec>;

interface Release {
  readonly version: string;
  readonly publishedAt: string;
}

interface Window {
  readonly version: string;
  readonly from: string;
  readonly to: string;
  readonly installsTo: string;
}

interface Row {
  readonly group: string;
  readonly metric: string;
  readonly unit: Unit;
  readonly previous: number | null;
  readonly next: number | null;
  readonly previousN: number;
  readonly nextN: number;
  readonly z: number | null;
  readonly status: Status;
}

interface Report {
  readonly generatedAt: string;
  readonly next: Release;
  readonly previous: Release;
  readonly hours: number;
  readonly exposureHours: number;
  readonly windows: { readonly previous: Window; readonly next: Window };
  readonly thresholds: typeof METRICS;
  readonly rows: readonly Row[];
  readonly worse: readonly Row[];
  readonly result: "pass" | "worse" | "waiting";
  readonly exitCode: 0 | 1 | 3;
}

const decodeReleases = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        tag_name: Schema.String,
        published_at: Schema.NullOr(Schema.String),
        draft: Schema.Boolean,
        prerelease: Schema.Boolean,
      }),
    ),
  ),
);

function compareVersions(a: string, b: string): number {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

async function publishedReleases(): Promise<Release[]> {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases?per_page=50`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "openbot-release-health",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(NETWORK_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Cannot reach the GitHub API to read the release times.");
  }
  if (!response.ok) throw new Error(`The GitHub API returned HTTP ${response.status} for the releases.`);
  let releases: ReturnType<typeof decodeReleases>;
  try {
    releases = decodeReleases(await response.text());
  } catch {
    throw new Error("The GitHub API returned no release list.");
  }
  return releases.flatMap((item) => {
    if (item.draft || item.prerelease) return [];
    const version = /^v(\d+\.\d+\.\d+)$/u.exec(item.tag_name)?.[1];
    const publishedAt = item.published_at ?? "";
    if (!version || Number.isNaN(Date.parse(publishedAt))) return [];
    return [{ version, publishedAt: new Date(publishedAt).toISOString() }];
  });
}

interface Pair {
  readonly next: Release;
  readonly previous: Release;
  readonly nextFollowedAt: string | undefined;
  readonly previousFollowedAt: string | undefined;
}

function pickReleases(releases: readonly Release[], wanted: string, wantedPrevious: string | undefined): Pair {
  const sorted = [...releases].sort((a, b) => compareVersions(b.version, a.version));
  const next = wanted === "latest" ? sorted[0] : sorted.find((release) => release.version === wanted);
  if (!next) throw new Error(`No published GitHub Release has the version ${wanted}.`);
  const previous = wantedPrevious
    ? sorted.find((release) => release.version === wantedPrevious)
    : sorted.find((release) => compareVersions(release.version, next.version) < 0);
  if (!previous) throw new Error(`No published GitHub Release comes before ${next.version}.`);
  if (compareVersions(previous.version, next.version) >= 0) {
    throw new Error(`--previous must be older than ${next.version}.`);
  }
  const followedAt = (release: Release) =>
    sorted.findLast((other) => compareVersions(other.version, release.version) > 0)?.publishedAt;
  return { next, previous, nextFollowedAt: followedAt(next), previousFollowedAt: followedAt(previous) };
}

const environment = "properties['environment'] = 'production'";
const group = "if(properties['host_kind'] = 'server', 'server', properties['platform'])";
const number = (key: string) => `toFloat64OrNull(properties['${key}'])`;

function at(iso: string): string {
  return `toDateTime('${iso.slice(0, 19).replace("T", " ")}', 'UTC')`;
}

function inWindow(window: Window, versionColumn: string, end = window.to): string {
  return `(${versionColumn} = '${window.version}' AND created_at >= ${at(window.from)} AND created_at < ${at(end)})`;
}

const knownDesktopStart = "properties['host_kind'] != 'server' AND properties['start_kind'] != 'unknown'";

const startsSql = (windows: readonly Window[]) => `SELECT
  properties['app_version'] AS version,
  ${group} AS grp,
  count() AS starts,
  uniqExact(profile_id) AS computers,
  uniqExactIf(profile_id, properties['start_kind'] = 'updated') AS updated_computers,
  quantileExactIf(0.5)(${number("workspace_ready_ms")}, properties['host_kind'] != 'server') AS ready_p50
FROM events
WHERE name = 'system_startup' AND ${environment}
  AND (${windows.map((window) => inWindow(window, "properties['app_version']")).join(" OR ")})
GROUP BY version, grp WITH ROLLUP`;

const crash =
  "properties['phase'] = 'running' AND properties['os_restarted'] != 'true' AND properties['ended_asleep'] != 'true'";

const startupCrash = `${crash} AND properties['uptime_class'] = 'lt1m'`;
const quitHang = "properties['phase'] IN ('quitting', 'quit_timeout')";
const sameVersion = "properties['app_version'] = properties['previous_app_version']";

const exitsSql = (windows: readonly Window[]) => `SELECT
  properties['previous_app_version'] AS version,
  ${group} AS grp,
  countIf(${crash}) AS crashes,
  countIf(${startupCrash}) AS startup_crashes,
  countIf(${quitHang}) AS quit_hangs,
  uniqExactIf(profile_id, ${crash}) AS crashed_computers,
  uniqExactIf(profile_id, ${startupCrash}) AS startup_crashed_computers,
  uniqExactIf(profile_id, ${quitHang}) AS quit_hung_computers
FROM events
WHERE name = 'system_unclean_exit' AND ${environment}
  AND ${sameVersion}
  AND (${windows.map((window) => inWindow(window, "properties['previous_app_version']")).join(" OR ")})
GROUP BY version, grp WITH ROLLUP`;

function releaseStart(windows: readonly Window[], versionColumn: string): string {
  return `multiIf(${windows.map((window) => `${versionColumn} = '${window.version}', ${at(window.from)}`).join(", ")}, toDateTime(0, 'UTC'))`;
}

function firstSeenSql(windows: readonly Window[], profiles: string): string {
  const earliest = windows.map((window) => window.from).sort()[0] ?? "";
  const latest =
    windows
      .map((window) => window.to)
      .sort()
      .at(-1) ?? "";
  return `SELECT profile_id, min(created_at) AS first_seen
  FROM events
  WHERE name IN ('system_startup', 'desktop_app_opened', 'system_unclean_exit') AND ${environment}
    AND created_at >= ${at(earliest)} - INTERVAL ${LOOKBACK_DAYS} DAY AND created_at < ${at(latest)}
    AND profile_id IN (SELECT profile_id FROM ${profiles})
  GROUP BY profile_id`;
}

const exposureSql = (windows: readonly Window[], exposureHours: number) =>
  windows
    .map((window) => {
      const exposure = `INTERVAL ${Math.round(exposureHours * 3600)} SECOND`;
      return `SELECT '${window.version}' AS version, role, grp, cohort, count() AS computers,
  countIf(crashed > 0) AS crashed_computers,
  countIf(startup_crashed > 0) AS startup_crashed_computers,
  countIf(quit_hung > 0) AS quit_hung_computers
FROM (
  WITH activity AS (
    SELECT profile_id, created_at,
      toUInt8(properties['host_kind'] = 'server') AS server, properties['platform'] AS platform,
      toUInt8(if(name = 'system_unclean_exit', properties['previous_app_version'], properties['app_version']) = '${window.version}') AS tested,
      toUInt8(name = 'system_unclean_exit' AND ${sameVersion} AND ${crash}) AS crashed,
      toUInt8(name = 'system_unclean_exit' AND ${sameVersion} AND ${startupCrash}) AS startup_crashed,
      toUInt8(name = 'system_unclean_exit' AND ${sameVersion} AND ${quitHang}) AS quit_hung
    FROM events
    WHERE name IN ('system_startup', 'desktop_app_opened', 'system_unclean_exit') AND ${environment}
      AND created_at >= ${at(window.from)} AND created_at < ${at(window.to)}
  ),
  computers AS (
    SELECT profile_id,
      multiIf(max(server) = 1, 'server', anyIf(platform, platform != '') = '', 'unknown', anyIf(platform, platform != '')) AS grp,
      max(tested) AS ran_tested,
      if(ran_tested = 1, minIf(created_at, tested = 1), min(created_at)) AS started_at
    FROM activity
    GROUP BY profile_id
    HAVING started_at < ${at(window.to)} - ${exposure}
  ),
  earlier AS (
    SELECT DISTINCT profile_id FROM events
    WHERE name IN ('system_startup', 'desktop_app_opened', 'system_unclean_exit') AND ${environment}
      AND created_at >= ${at(window.from)} - INTERVAL ${LOOKBACK_DAYS} DAY AND created_at < ${at(window.from)}
  ),
  exits AS (
    SELECT activity.profile_id AS profile_id,
      max(activity.crashed) AS crashed, max(activity.startup_crashed) AS startup_crashed, max(activity.quit_hung) AS quit_hung
    FROM activity INNER JOIN computers ON activity.profile_id = computers.profile_id
    WHERE activity.tested = computers.ran_tested
      AND activity.created_at >= computers.started_at AND activity.created_at < computers.started_at + ${exposure}
    GROUP BY activity.profile_id
  )
  SELECT computers.grp AS grp,
    if(computers.ran_tested = 1, 'release', 'other') AS role,
    if(computers.profile_id IN (SELECT profile_id FROM earlier), 'existing', 'new') AS cohort,
    exits.crashed AS crashed, exits.startup_crashed AS startup_crashed, exits.quit_hung AS quit_hung
  FROM computers LEFT JOIN exits ON computers.profile_id = exits.profile_id
)
GROUP BY GROUPING SETS ((role, grp, cohort), (role, cohort))`;
    })
    .join("\nUNION ALL\n");

const finishedSql = (windows: readonly Window[]) => `WITH starts AS (
  SELECT properties['app_version'] AS version, profile_id, properties['platform'] AS grp,
    properties['start_kind'] AS kind, isNotNull(${number("workspace_ready_ms")}) AS finished
  FROM events
  WHERE name = 'system_startup' AND ${environment} AND ${knownDesktopStart}
    AND (${windows.map((window) => inWindow(window, "properties['app_version']")).join(" OR ")})
),
seen AS (${firstSeenSql(windows, "starts")})
SELECT starts.version AS version, starts.grp AS grp, starts.kind AS kind, count() AS starts, countIf(starts.finished) AS finished
FROM starts INNER JOIN seen ON starts.profile_id = seen.profile_id
WHERE seen.first_seen < ${releaseStart(windows, "starts.version")}
GROUP BY GROUPING SETS ((version, grp, kind), (version, kind))`;

const arrivalsSql = (windows: readonly Window[]) => {
  const target = `multiIf(${windows
    .map((window) => `created_at >= ${at(window.from)} AND created_at < ${at(window.installsTo)}, '${window.version}'`)
    .join(", ")}, '')`;
  const deadline = `multiIf(${windows
    .map((window) => `installs.version = '${window.version}', ${at(window.to)}`)
    .join(", ")}, ${at(windows[0]?.from ?? "")})`;
  const firstFrom = at(windows.map((window) => window.from).sort()[0] ?? "");
  const lastTo = at(
    windows
      .map((window) => window.to)
      .sort()
      .at(-1) ?? "",
  );
  return `SELECT version, grp, count() AS installs, countIf(arrived) AS arrived
FROM (
  SELECT
    installs.version AS version,
    installs.grp AS grp,
    max(
      starts.started_at >= installs.installed_at
      AND starts.started_at < ${deadline}
      AND starts.version != installs.from_version
    ) AS arrived
  FROM (
  SELECT
    profile_id,
    ${target} AS version,
    any(properties['platform']) AS grp,
    min(created_at) AS installed_at,
    argMin(properties['app_version'], created_at) AS from_version
  FROM events
  WHERE name = 'update_action' AND ${environment}
    AND properties['action'] = 'install' AND properties['result'] = 'succeeded'
    AND created_at >= ${firstFrom}
    AND created_at < ${at(
      windows
        .map((window) => window.installsTo)
        .sort()
        .at(-1) ?? "",
    )}
    AND version != '' AND properties['app_version'] != version
  GROUP BY profile_id, version
  ) AS installs
  LEFT JOIN (
    SELECT profile_id, properties['app_version'] AS version, created_at AS started_at
    FROM events
    WHERE name = 'system_startup' AND ${environment}
      AND created_at >= ${firstFrom} AND created_at < ${lastTo}
  ) AS starts ON installs.profile_id = starts.profile_id
  GROUP BY installs.profile_id, installs.version, installs.grp
)
GROUP BY version, grp WITH ROLLUP`;
};

type ResultRow = QueryResult["data"][number];

function value(row: ResultRow | undefined, column: string): number {
  const raw = row?.[column];
  const parsed = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function inGroup(row: ResultRow, groupName: string): boolean {
  return groupName === "all" ? row.grp === "" : row.grp === groupName;
}

function find(result: QueryResult, version: string, groupName: string): ResultRow | undefined {
  return result.data.find((row) => row.version === version && inGroup(row, groupName));
}

function findExposed(
  result: QueryResult,
  version: string,
  groupName: string,
  role: "release" | "other",
  cohort: "existing" | "new",
): ResultRow | undefined {
  return result.data.find(
    (row) => row.version === version && inGroup(row, groupName) && row.role === role && row.cohort === cohort,
  );
}

function shareDropZ(previous: number, previousN: number, next: number, nextN: number): number {
  const pooled = (previous * previousN + next * nextN) / (previousN + nextN);
  const error = Math.sqrt(pooled * (1 - pooled) * (1 / previousN + 1 / nextN));
  if (error === 0) return previous > next ? Number.POSITIVE_INFINITY : 0;
  return (previous - next) / error;
}

function judge(spec: MetricSpec, previous: number, next: number, z: number): Status {
  const meets = (limit: Limit) => {
    if (z < limit.z) return false;
    if (spec.lowerIsWorse) return previous - next >= limit.floor;
    return next - previous >= limit.floor && next >= previous * limit.ratio;
  };
  if (meets(spec.worse)) return spec.gates ? "worse" : "watch";
  return meets(spec.watch) ? "watch" : "ok";
}

interface KindCounts {
  readonly previousStarts: number;
  readonly previousFinished: number;
  readonly nextStarts: number;
  readonly nextFinished: number;
}

function adjustedVariance(successes: number, total: number): number {
  const share = (successes + 1) / (total + 2);
  return (share * (1 - share)) / total;
}

function kindWeightedFinishedRow(groupName: string, kinds: readonly KindCounts[]): Row {
  const spec = METRICS.finished;
  const shared = kinds.filter((kind) => kind.previousStarts > 0 && kind.nextStarts > 0);
  const previousN = shared.reduce((total, kind) => total + kind.previousStarts, 0);
  const nextN = shared.reduce((total, kind) => total + kind.nextStarts, 0);
  const base = { group: groupName, metric: spec.metric, unit: spec.unit, previousN, nextN };
  if (previousN === 0 || nextN === 0) return { ...base, previous: null, next: null, z: null, status: "waiting" };
  const previousFinished = shared.reduce((total, kind) => total + kind.previousFinished, 0);
  const previous = previousFinished / previousN;
  let next = 0;
  let nextVariance = 0;
  for (const kind of shared) {
    const weight = kind.previousStarts / previousN;
    next += weight * (kind.nextFinished / kind.nextStarts);
    nextVariance += weight * weight * adjustedVariance(kind.nextFinished, kind.nextStarts);
  }
  if (previousN < spec.minN || nextN < spec.minN) return { ...base, previous, next, z: null, status: "waiting" };
  const error = Math.sqrt(adjustedVariance(previousFinished, previousN) + nextVariance);
  const z = (previous - next) / error;
  return { ...base, previous, next, z, status: judge(spec, previous, next, z) };
}

function shareRow(groupName: string, spec: MetricSpec, counts: ShareCounts, brick = false): Row {
  const previous = counts.previousN > 0 ? Math.min(1, counts.previous / counts.previousN) : null;
  const next = counts.nextN > 0 ? Math.min(1, counts.next / counts.nextN) : null;
  const base = { group: groupName, metric: spec.metric, unit: spec.unit, previous, next };
  const sizes = { previousN: counts.previousN, nextN: counts.nextN };
  if (brick && next !== null && counts.nextN >= BRICK_MIN_INSTALLS && next < BRICK_SHARE) {
    return { ...base, ...sizes, z: null, status: "worse" };
  }
  if (previous === null || next === null || counts.previousN < spec.minN || counts.nextN < spec.minN) {
    return { ...base, ...sizes, z: null, status: "waiting" };
  }
  const drop = shareDropZ(previous, counts.previousN, next, counts.nextN);
  const z = spec.lowerIsWorse ? drop : -drop;
  return { ...base, ...sizes, z, status: judge(spec, previous, next, z) };
}

interface ShareCounts {
  readonly previous: number;
  readonly previousN: number;
  readonly next: number;
  readonly nextN: number;
}

function smoothedShare(count: number, total: number): number {
  return (count + 0.5) / (total + 1);
}

function logVariance(count: number, total: number): number {
  const share = smoothedShare(count, total);
  return (1 - share) / ((total + 1) * share);
}

function calendarAdjustedRow(groupName: string, spec: MetricSpec, counts: ShareCounts, reference: ShareCounts): Row {
  if (
    counts.previousN < spec.minN ||
    counts.nextN < spec.minN ||
    reference.previousN < MIN_COMPUTERS ||
    reference.nextN < MIN_COMPUTERS
  ) {
    return shareRow(groupName, spec, counts);
  }
  const factor =
    smoothedShare(reference.next, reference.nextN) / smoothedShare(reference.previous, reference.previousN);
  const previous = Math.min(1, (counts.previous / counts.previousN) * factor);
  const next = Math.min(1, counts.next / counts.nextN);
  const logChange =
    Math.log(smoothedShare(counts.next, counts.nextN)) -
    Math.log(smoothedShare(counts.previous, counts.previousN)) -
    Math.log(factor);
  const error = Math.sqrt(
    logVariance(counts.next, counts.nextN) +
      logVariance(counts.previous, counts.previousN) +
      logVariance(reference.next, reference.nextN) +
      logVariance(reference.previous, reference.previousN),
  );
  const z = logChange / error;
  return {
    group: groupName,
    metric: spec.metric,
    unit: spec.unit,
    previous,
    next,
    previousN: counts.previousN,
    nextN: counts.nextN,
    z,
    status: judge(spec, previous, next, z),
  };
}

function perStartRow(groupName: string, metric: string, events: Counts, starts: Counts): Row {
  const per100 = (count: number, total: number) => (total > 0 ? (count / total) * 100 : 0);
  return infoRow(
    groupName,
    metric,
    "per100",
    per100(events.previous, starts.previous),
    per100(events.next, starts.next),
  );
}

function infoRow(groupName: string, metric: string, unit: Unit, previous: number, next: number): Row {
  return { group: groupName, metric, unit, previous, next, previousN: 0, nextN: 0, z: null, status: "info" };
}

interface Counts {
  readonly previous: number;
  readonly next: number;
}

interface Results {
  readonly starts: QueryResult;
  readonly exits: QueryResult;
  readonly arrivals: QueryResult;
  readonly exposed: QueryResult;
  readonly finished: QueryResult;
}

function finishedKinds(
  finished: QueryResult,
  versions: { previous: string; next: string },
  groupName: string,
): KindCounts[] {
  const kinds = new Set(finished.data.filter((row) => inGroup(row, groupName)).map((row) => String(row.kind)));
  return [...kinds].map((kind) => {
    const pick = (version: string) =>
      finished.data.find((row) => row.version === version && inGroup(row, groupName) && row.kind === kind);
    return {
      previousStarts: value(pick(versions.previous), "starts"),
      previousFinished: value(pick(versions.previous), "finished"),
      nextStarts: value(pick(versions.next), "starts"),
      nextFinished: value(pick(versions.next), "finished"),
    };
  });
}

function compare(versions: { previous: string; next: string }, results: Results): Row[] {
  const { starts, exits, arrivals, exposed } = results;
  return GROUPS.flatMap((groupName) => {
    const pick = (result: QueryResult, column: string) => ({
      previous: value(find(result, versions.previous, groupName), column),
      next: value(find(result, versions.next, groupName), column),
    });
    const ofExposed = (role: "release" | "other", cohort: "existing" | "new", column: string): ShareCounts => {
      const previousRow = findExposed(exposed, versions.previous, groupName, role, cohort);
      const nextRow = findExposed(exposed, versions.next, groupName, role, cohort);
      return {
        previous: value(previousRow, column),
        previousN: value(previousRow, "computers"),
        next: value(nextRow, column),
        nextN: value(nextRow, "computers"),
      };
    };
    const startCount = pick(starts, "starts");
    const existing = ofExposed("release", "existing", "computers");
    const fresh = ofExposed("release", "new", "computers");
    const rows: Row[] = [
      infoRow(groupName, "starts", "count", startCount.previous, startCount.next),
      infoRow(groupName, "computers", "count", existing.previousN + fresh.previousN, existing.nextN + fresh.nextN),
      infoRow(groupName, "new installs", "count", fresh.previousN, fresh.nextN),
      infoRow(
        groupName,
        "update installs",
        "count",
        pick(starts, "updated_computers").previous,
        pick(starts, "updated_computers").next,
      ),
    ];
    if (DESKTOP_GROUPS.has(groupName)) {
      const ready = pick(starts, "ready_p50");
      rows.push(infoRow(groupName, "start time p50", "ms", ready.previous, ready.next));
      rows.push(kindWeightedFinishedRow(groupName, finishedKinds(results.finished, versions, groupName)));
    }
    const referenceCrashes = ofExposed("other", "existing", "crashed_computers");
    const adjusted = (spec: MetricSpec, column: string) =>
      calendarAdjustedRow(
        groupName,
        spec,
        ofExposed("release", "existing", column),
        ofExposed("other", "existing", column),
      );
    rows.push(
      infoRow(
        groupName,
        "other versions: computers with a crash",
        "share",
        referenceCrashes.previousN > 0 ? referenceCrashes.previous / referenceCrashes.previousN : 0,
        referenceCrashes.nextN > 0 ? referenceCrashes.next / referenceCrashes.nextN : 0,
      ),
      adjusted(METRICS.crashes, "crashed_computers"),
      perStartRow(groupName, "crashes per 100 starts", pick(exits, "crashes"), startCount),
      adjusted(METRICS.startupCrashes, "startup_crashed_computers"),
      perStartRow(groupName, "startup crashes per 100 starts", pick(exits, "startup_crashes"), startCount),
      adjusted(METRICS.quitHangs, "quit_hung_computers"),
      perStartRow(groupName, "quit hangs per 100 starts", pick(exits, "quit_hangs"), startCount),
      shareRow(groupName, METRICS.newInstallCrashes, ofExposed("release", "new", "crashed_computers")),
    );
    if (DESKTOP_GROUPS.has(groupName)) {
      const installs = pick(arrivals, "installs");
      const arrived = pick(arrivals, "arrived");
      rows.push(
        shareRow(
          groupName,
          METRICS.arrivals,
          { previous: arrived.previous, previousN: installs.previous, next: arrived.next, nextN: installs.next },
          true,
        ),
      );
    }
    return rows;
  });
}

function exposureHours(hours: number): number {
  return Math.min(MAX_EXPOSURE_HOURS, Math.max(MIN_EXPOSURE_HOURS, hours / 2));
}

function windows(pair: Pair, hours: number): { previous: Window; next: Window } {
  const span = hours * 3_600_000;
  const margin = ARRIVAL_MARGIN_MINUTES * 60_000;
  const window = (release: Release, followedAt: string | undefined): Window => {
    const from = Date.parse(release.publishedAt);
    const to = from + span;
    const installsTo = Math.min(to, followedAt === undefined ? to : Date.parse(followedAt)) - margin;
    return {
      version: release.version,
      from: release.publishedAt,
      to: new Date(to).toISOString(),
      installsTo: new Date(Math.max(from, installsTo)).toISOString(),
    };
  };
  return { next: window(pair.next, pair.nextFollowedAt), previous: window(pair.previous, pair.previousFollowedAt) };
}

async function buildReport(releases: Pair, requestedHours: number | undefined, now: number): Promise<Report> {
  const { next, previous } = releases;
  const sinceRelease = (now - Date.parse(next.publishedAt)) / 3_600_000;
  const hours = Math.max(0, Math.min(sinceRelease, requestedHours ?? MAX_WINDOW_HOURS, MAX_WINDOW_HOURS));
  const pair = windows(releases, hours);
  const both = [pair.previous, pair.next];
  const { user, password } = await credentials();
  const connection = await connectClickHouse();
  let results: Results;
  try {
    const query = (sql: string) => runQuery(connection, { user, password, sql, showIdentifiers: false });
    const starts = await query(startsSql(both));
    const exits = await query(exitsSql(both));
    const arrivals = await query(arrivalsSql(both));
    const exposed = await query(exposureSql(both, exposureHours(hours)));
    const finished = await query(finishedSql(both));
    results = { starts, exits, arrivals, exposed, finished };
  } finally {
    connection.close();
  }
  const rows = compare({ previous: previous.version, next: next.version }, results);
  const worse = rows.filter((row) => row.status === "worse");
  const gating = new Set<string>(
    Object.values(METRICS)
      .filter((spec) => spec.gates)
      .map((spec) => spec.metric),
  );
  const allWaiting = rows.some((row) => row.group === "all" && row.status === "waiting" && gating.has(row.metric));
  const result = worse.length > 0 ? "worse" : allWaiting ? "waiting" : "pass";
  return {
    generatedAt: new Date(now).toISOString(),
    next,
    previous,
    hours,
    exposureHours: exposureHours(hours),
    windows: pair,
    thresholds: METRICS,
    rows,
    worse,
    result,
    exitCode: result === "worse" ? 1 : result === "waiting" ? 3 : 0,
  };
}

function shareDigits(amount: number): 1 | 2 {
  return amount < 0.1 ? 2 : 1;
}

function format(unit: Unit, amount: number | null): string {
  if (amount === null) return "-";
  if (unit === "share") return `${(amount * 100).toFixed(shareDigits(amount))}%`;
  if (unit === "per100") return amount.toFixed(2);
  if (unit === "ms") return amount === 0 ? "-" : `${(amount / 1000).toFixed(1)} s`;
  return String(Math.round(amount));
}

function change(row: Row): string {
  if (row.previous === null || row.next === null) return "-";
  if (row.unit === "share") {
    const points = (row.next - row.previous) * 100;
    const digits = shareDigits(Math.max(row.previous, row.next));
    return `${points > 0 ? "+" : ""}${points.toFixed(digits)} pp`;
  }
  if (row.unit === "per100") {
    const difference = row.next - row.previous;
    return `${difference > 0 ? "+" : ""}${difference.toFixed(2)}`;
  }
  return "";
}

const MARKS: Record<Status, string> = { worse: "!", watch: "?", ok: "", waiting: "~", info: "" };

function table(report: Report): string[] {
  const header = ["", "group", "metric", report.previous.version, report.next.version, "change", "n"];
  const rows = report.rows.map((row) => [
    MARKS[row.status],
    row.group,
    row.metric,
    format(row.unit, row.previous),
    format(row.unit, row.next),
    change(row),
    row.status === "info" ? "" : `${row.previousN}/${row.nextN}`,
  ]);
  const widths = header.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index]?.length ?? 0)));
  const line = (cells: readonly string[]) =>
    cells
      .map((cell, index) => (index >= 3 ? cell.padStart(widths[index] ?? 0) : cell.padEnd(widths[index] ?? 0)))
      .join("  ")
      .trimEnd();
  return [line(header), line(widths.map((width) => "-".repeat(width))), ...rows.map(line)];
}

function verdict(report: Report): string {
  if (report.result === "worse") {
    return `WORSE: ${report.worse.map((row) => `${row.metric} (${row.group})`).join(", ")}. Do not raise the rollout.`;
  }
  if (report.result === "waiting") return "WAITING: group `all` does not have enough data yet. Run again later.";
  return "PASS: no metric is clearly worse.";
}

function summary(report: Report): string {
  return `Release health: ${report.next.version} against ${report.previous.version}, the first ${report.hours.toFixed(1)} h after each release (production)
${verdict(report)}
"!" worse, "?" to watch, "~" not enough data. A new install is a computer first seen in the window (${LOOKBACK_DAYS} days back); new installs only show "?", because their number and mix change with each release. n is starts of computers that are not new, with a known start kind, for finished starts (the new release weighted by the start kinds of the previous one); computers that are not new for crash and hang shares, each measured for the ${report.exposureHours.toFixed(1)} h after its first start of the release, with the previous release scaled by how much the same share changed for the computers that are not new and did not run the release ("other versions", measured from their first start in the window), so a change that hits all versions at that time does not count; new installs for their crash share; and installs for arrivals. Rows per 100 starts are for information only.`;
}

function buildDirectory(): string {
  const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
  return join(projectRoot, ".openbot-build", "release-health");
}

async function writeReport(report: Report): Promise<string> {
  const path = join(buildDirectory(), "report.json");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  return path;
}

async function sendDiscord(title: string, description: string): Promise<void> {
  const url = process.env.RELEASE_REGRESSION_WEBHOOK_URL ?? "";
  if (!DISCORD_WEBHOOK.test(url)) throw new Error("RELEASE_REGRESSION_WEBHOOK_URL is not a Discord webhook URL.");
  let response: Response;
  try {
    response = await fetch(`${url}?wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{ title, description: description.slice(0, 4000), color: 0xed4245 }],
      }),
      signal: AbortSignal.timeout(NETWORK_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Cannot reach the Discord webhook, or it did not answer in time.");
  }
  if (!response.ok) throw new Error(`The Discord webhook returned HTTP ${response.status}.`);
}

function discordText(report: Report): string {
  const lines = report.worse.map(
    (row) =>
      `🔴 **${row.group}** ${row.metric} · ${format(row.unit, row.previous)} → ${format(row.unit, row.next)} (${change(row)}, n ${row.previousN}/${row.nextN})`,
  );
  return [
    ...lines,
    "",
    `The first ${report.hours.toFixed(1)} h after each release. Keep the staged rollout where it is. Run \`bun scripts/release-health.ts ${report.next.version}\` for the full table.`,
  ].join("\n");
}

function fingerprint(report: Report): string {
  const rows = report.worse.map((row) => `${row.group}|${row.metric}`).sort();
  return createHmac("sha256", process.env.RELEASE_REGRESSION_WEBHOOK_URL ?? "")
    .update([`${report.previous.version}>${report.next.version}`, ...rows].join("\n"))
    .digest("hex");
}

async function main(): Promise<void> {
  const parsed = readScriptArguments({
    usage: USAGE,
    maxPositionals: 1,
    options: {
      previous: { type: "string" },
      hours: { type: "string" },
      quiet: { type: "boolean" },
      discord: { type: "boolean" },
      state: { type: "string" },
      "max-age": { type: "string" },
    },
  });
  if (!parsed) return;
  const quiet = parsed.values.quiet === true;
  const discord = parsed.values.discord === true;
  const fail = (message: string) => {
    process.stderr.write(`${message}\n\n${USAGE}\n`);
    process.exit(2);
  };
  const positional = parsed.positionals[0];
  const wanted = positional === "latest" ? "latest" : VERSION.exec(positional ?? "")?.[1];
  if (!wanted) return fail("Give a version such as 0.67.0, or latest.");
  const wantedPrevious = parsed.values.previous === undefined ? undefined : VERSION.exec(parsed.values.previous)?.[1];
  if (parsed.values.previous !== undefined && !wantedPrevious) return fail("--previous must be a version.");
  const positiveNumber = (text: string | undefined, name: string) => {
    if (text === undefined) return undefined;
    const amount = Number(text);
    if (!Number.isFinite(amount) || amount <= 0) fail(`${name} must be a positive number of hours.`);
    return amount;
  };
  const hours = positiveNumber(parsed.values.hours, "--hours");
  const maxAge = positiveNumber(parsed.values["max-age"], "--max-age");
  try {
    const now = Date.now();
    const releases = pickReleases(await publishedReleases(), wanted, wantedPrevious);
    const { next, previous } = releases;
    if (maxAge !== undefined && now - Date.parse(next.publishedAt) > maxAge * 3_600_000) {
      process.stdout.write(`The release is older than ${maxAge} h; nothing to check.\n`);
      return;
    }
    const report = await buildReport(releases, hours, now);
    const path = await writeReport(report);
    let sent = false;
    if (discord && report.result !== "worse" && parsed.values.state) {
      await mkdir(dirname(parsed.values.state), { recursive: true });
      await writeFile(parsed.values.state, "\n");
    }
    if (discord && report.result === "worse") {
      const statePath = parsed.values.state;
      const current = fingerprint(report);
      const last = statePath ? (await readFile(statePath, "utf8").catch(() => "")).trim() : "";
      if (last !== current) {
        await sendDiscord(`🔴 Release ${next.version} is worse than ${previous.version}`, discordText(report));
        sent = true;
        if (statePath) {
          await mkdir(dirname(statePath), { recursive: true });
          await writeFile(statePath, `${current}\n`);
        }
      }
    }
    if (quiet) {
      process.stdout.write(`Release health: ${report.result}${sent ? "; sent to Discord" : ""}.\n`);
    } else {
      process.stdout.write(`${summary(report)}\n\n${table(report).join("\n")}\n\n${path}\n`);
    }
    process.exitCode = report.exitCode;
  } catch (error) {
    const detail = redactText(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
    process.stderr.write(quiet ? "The release health check failed.\n" : `${detail}\n`);
    if (discord) {
      await sendDiscord("🔴 Release health check failed", detail).catch(() => {
        process.stderr.write("The failure could not be sent to Discord.\n");
      });
    }
  }
}

if (import.meta.main) await main();
