import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { AgentEvent, AgentRuntimeSnapshot } from "@openbot/contracts/ipc";
import type { LiveActivityRelayPush } from "@openbot/contracts/live-activity-relay";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import {
  encodeLiveActivityBytes,
  LIVE_ACTIVITY_SECRET_BYTES,
  type LiveActivityKeys,
  liveActivityKeys,
} from "@openbot/team-client/live-activity-seal";
import { Effect } from "effect";
import { openSealedLiveActivity } from "../apps/mobile/src/features/live-activity/model/live-activity-open";
import { LiveActivityPushService, LiveActivitySendFailure } from "../src/main/live-activity-push";

const HARNESS = resolve(import.meta.dirname, "../apps/auth-api/scripts/live-activity-relay-harness.ts");
const OUT = resolve(import.meta.dirname, "../.openbot-build/live-activity-send-window-e2e");
const CHANGE_WINDOW_MS = 30_000;
const STEP_DEADLINE_MS = CHANGE_WINDOW_MS + 15_000;
const RETRY_DEADLINE_MS = 30_000;
const WINDOW_SPAN_MS = CHANGE_WINDOW_MS - 1_000;
const BURST_CHANGES = 40;
const BURST_GAP_MS = 50;
const MEMBER = "fixture-member";
const TIME = "2026-12-01T00:00:00.000Z";
const logger = createOpenBotLogger("live-activity-send-window-e2e");

interface ShownProps {
  mode: string;
  texts: string[];
}

interface ApnsRequest {
  token: string;
  at: number;
  status: number;
  priority: number;
  pushType: string;
  event: string;
  props: ShownProps | null;
}

const requests: ApnsRequest[] = [];
const failNext = new Map<string, number>();
const openKeys = new Map<string, LiveActivityKeys[]>();
const waiters = new Set<() => void>();

function shownProps(props: unknown): ShownProps | null {
  if (!isDynamicRecord(props) || typeof props.mode !== "string") return null;
  const rows = Array.isArray(props.rows) ? props.rows : [];
  return {
    mode: props.mode,
    texts: [String(props.detail ?? ""), ...rows.map((row) => (isDynamicRecord(row) ? String(row.text ?? "") : ""))],
  };
}

function openProps(token: string, contentState: unknown): ShownProps | null {
  if (!isDynamicRecord(contentState) || typeof contentState.props !== "string") return null;
  const outer = JSON.parse(contentState.props);
  if (!isDynamicRecord(outer) || typeof outer.sealed !== "string" || !outer.sealed) return null;
  const sealed = outer.sealed;
  for (const keys of openKeys.get(token) ?? []) {
    const opened = openSealedLiveActivity(
      sealed,
      encodeLiveActivityBytes(keys.seal),
      encodeLiveActivityBytes(keys.tag),
    );
    if (!opened) continue;
    return shownProps(JSON.parse(opened));
  }
  return null;
}

const apns = Bun.serve({
  port: 0,
  async fetch(request) {
    const token = new URL(request.url).pathname.split("/").at(-1) ?? "";
    const body = await request.json();
    const aps = isDynamicRecord(body) && isDynamicRecord(body.aps) ? body.aps : {};
    const failures = failNext.get(token) ?? 0;
    const status = failures > 0 ? 503 : 200;
    if (failures > 0) failNext.set(token, failures - 1);
    requests.push({
      token,
      at: Date.now(),
      status,
      priority: Number(request.headers.get("apns-priority")),
      pushType: request.headers.get("apns-push-type") ?? "",
      event: String(aps.event),
      props: openProps(token, aps["content-state"]),
    });
    wake();
    if (status === 200) return new Response(null, { status });
    return Response.json({ reason: "ServiceUnavailable" }, { status });
  },
});

const routeStatuses = new Map<string, number[]>();

const worker = Bun.spawn(["bun", HARNESS], {
  env: { ...process.env, APNS_ORIGIN: apns.url.origin },
  stdout: "pipe",
  stderr: "pipe",
});
let workerLog = "";
void (async () => {
  for await (const chunk of worker.stderr.pipeThrough(new TextDecoderStream())) {
    workerLog += chunk;
    wake();
  }
})();

async function workerPort(): Promise<string> {
  let output = "";
  for await (const chunk of worker.stdout.pipeThrough(new TextDecoderStream())) {
    output += chunk;
    const line = output.split("\n")[0];
    if (output.includes("\n") && line) return line.trim();
  }
  throw new Error("The Worker relay harness stopped before it gave its port.");
}

const workerOrigin = `http://127.0.0.1:${await workerPort()}`;

function workerRoute(push: LiveActivityRelayPush): Effect.Effect<"sent" | "gone", LiveActivitySendFailure> {
  return Effect.tryPromise({
    try: () =>
      fetch(workerOrigin, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(push),
      }),
    catch: (cause) => new LiveActivitySendFailure({ cause }),
  }).pipe(
    Effect.flatMap((response) => {
      routeStatuses.set(push.token, [...(routeStatuses.get(push.token) ?? []), response.status]);
      wake();
      if (response.status === 204) return Effect.succeed("sent" as const);
      if (response.status === 410) return Effect.succeed("gone" as const);
      return Effect.fail(new LiveActivitySendFailure({ cause: new Error(`live_activity_${response.status}`) }));
    }),
  );
}

function sentTo(token: string): ApnsRequest[] {
  return requests.filter((request) => request.token === token);
}

function wake(): void {
  for (const waiter of waiters) waiter();
}

function until<T>(read: () => T | undefined, what: string, deadlineMs: number): Promise<T> {
  return new Promise((resolveValue, reject) => {
    const deadline = setTimeout(() => {
      waiters.delete(check);
      reject(new Error(`${what} did not happen in ${deadlineMs} ms.`));
    }, deadlineMs);
    function check() {
      const value = read();
      if (value === undefined) return;
      clearTimeout(deadline);
      waiters.delete(check);
      resolveValue(value);
    }
    waiters.add(check);
    check();
  });
}

function requestNumber(token: string, count: number, deadlineMs: number): Promise<ApnsRequest> {
  return until(() => sentTo(token)[count - 1], `APNs request ${count} for ${token.slice(0, 6)}`, deadlineMs);
}

interface FixtureAgent {
  id: string;
  task: string;
}

class FixtureHost {
  readonly events = new EventEmitter<{ event: [AgentEvent] }>();
  readonly working = new Map<string, FixtureAgent>();
  readonly approvals: string[] = [];
  readonly service: LiveActivityPushService;
  readonly warnings: unknown[] = [];

  constructor(
    readonly serverId: string,
    agentIds: readonly string[],
  ) {
    for (const id of agentIds) this.working.set(id, { id, task: "Step 0" });
    const agents = [...agentIds];
    this.service = new LiveActivityPushService({
      agents: {
        on: (event, listener) => this.events.on(event, listener),
        off: (event, listener) => this.events.off(event, listener),
        listAgents: () => [],
        getRuntimeSnapshot: () => this.snapshot(agents),
        listConversationReads: () =>
          Object.fromEntries(
            agents.map((id) => [id, { unreadCount: 0, firstUnreadMessageId: null, throughMessageId: null }]),
          ),
      },
      send: workerRoute,
      memberActive: (memberId) => memberId === MEMBER,
      randomBytes,
      logger: { warn: (message) => this.warnings.push(message) },
    });
  }

  snapshot(agents: readonly string[]): AgentRuntimeSnapshot {
    const working = [...this.working.values()];
    return {
      agents: agents.map((id) => ({
        id,
        name: `Agent ${id}`,
        notifications: true,
        preview: "",
        updatedAt: TIME,
        avatarSeed: id,
        avatarHue: null,
        avatarUrl: null,
      })),
      activeTurns: working.map((agent) => ({ agentId: agent.id, threadId: agent.id, turnId: `turn-${agent.id}` })),
      work: working.map((agent) => ({
        id: `work-${agent.id}`,
        agentId: agent.id,
        turnId: `turn-${agent.id}`,
        status: "running",
        text: agent.task,
        error: null,
      })),
      latestMessages: [],
      attentionComplete: true,
      pendingPrompts: [],
      pendingApprovals: this.approvals.map((agentId) => ({
        requestId: `approval-${agentId}`,
        agentId,
        threadId: agentId,
        turnId: `turn-${agentId}`,
        kind: "command",
        command: "bun run deploy",
        cwd: null,
        reason: null,
        grantRoot: null,
        permissions: null,
        truncated: false,
      })),
      pendingBrowserTakeovers: [],
      failedTurns: [],
    };
  }

  changed(agentId: string): void {
    this.events.emit("event", {
      type: "turn-started",
      agentId,
      threadId: agentId,
      turnId: `turn-${agentId}`,
    });
  }

  register(sessionId: string, token: string): void {
    const secret = randomBytes(LIVE_ACTIVITY_SECRET_BYTES);
    openKeys.set(token, [...(openKeys.get(token) ?? []), liveActivityKeys(secret)]);
    this.service.register(
      sessionId,
      {
        memberId: MEMBER,
        hiddenAgentIds: () => new Set<string>(),
        readOptions: {
          excludeRoutineEvents: true,
          excludeRoutineRunEvents: true,
          excludeHostedSiteEvents: true,
          excludeRoutineQuietAnswers: true,
        },
      },
      {
        serverId: this.serverId,
        token,
        environment: "development",
        secret: encodeLiveActivityBytes(secret),
        locale: "en",
        away: true,
        photos: [],
      },
    );
  }

  async burst(changes: number): Promise<string> {
    const ids = [...this.working.keys()];
    let last = "";
    for (let index = 1; index <= changes; index += 1) {
      const agentId = ids[index % ids.length] ?? "";
      const agent = this.working.get(agentId);
      if (!agent) continue;
      agent.task = `Step ${index}`;
      last = agent.task;
      this.changed(agentId);
      await Bun.sleep(BURST_GAP_MS);
    }
    return last;
  }
}

function deviceToken(fill: string): string {
  return fill.repeat(64);
}

function shownTexts(request: ApnsRequest | undefined): string[] {
  return request?.props?.texts ?? [];
}

function mostSendsInOneWindow(token: string): number {
  const sent = sentTo(token).filter((request) => request.status === 200 && request.priority === 5);
  return Math.max(
    0,
    ...sent.map(
      (start) => sent.filter((request) => request.at >= start.at && request.at - start.at < WINDOW_SPAN_MS).length,
    ),
  );
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown): void {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

interface BurstMeasure {
  changes: number;
  apnsSendsInFirstWindow: number;
  mostSendsInOneWindow: number;
  trailingAfterMs: number;
  trailingPriority: number;
  trailingShows: string[];
}

interface SentRequest {
  status: number;
  event: string;
  priority: number;
}

const measurements: {
  oneHostOneThread?: BurstMeasure;
  oneHostTwoThreads?: BurstMeasure;
  signedInAgain?: { changes: number; sends: number; sendsBetweenRegistrationAndWindowEnd: number };
  twoHostsOnePhone?: {
    note: string;
    changesPerHost: number;
    mostSendsInOneWindow: number;
    sendsAfterBurstStart: number;
  };
  endWith503?: {
    first: SentRequest;
    retry: SentRequest;
    retryAfterMs: number;
    hostWarnings: number;
    routeStatuses: number[];
    workerFailureLogs: number;
  };
} = {};

const oneThread = new FixtureHost("server-one-thread", ["agent-a"]);
const twoThreads = new FixtureHost("server-two-threads", ["agent-a", "agent-b"]);
const resignedIn = new FixtureHost("server-signed-in-again", ["agent-a"]);
const staleHost = new FixtureHost("server-stale", ["agent-a"]);
const activeHost = new FixtureHost("server-active", ["agent-a"]);
const hosts = [oneThread, twoThreads, resignedIn, staleHost, activeHost];

const ONE_THREAD = deviceToken("1");
const TWO_THREADS = deviceToken("2");
const RESIGNED = deviceToken("3");
const SHARED = deviceToken("4");

async function streamedTurn(host: FixtureHost, token: string, name: "oneHostOneThread" | "oneHostTwoThreads") {
  host.register("session-1", token);
  const leading = await requestNumber(token, 1, STEP_DEADLINE_MS);
  const last = await host.burst(BURST_CHANGES);
  const trailing = await requestNumber(token, 2, STEP_DEADLINE_MS);
  const between = trailing.at - leading.at;
  const inWindow = sentTo(token).filter((request) => request.at - leading.at < WINDOW_SPAN_MS).length;
  const most = mostSendsInOneWindow(token);
  measurements[name] = {
    changes: BURST_CHANGES,
    apnsSendsInFirstWindow: inWindow,
    mostSendsInOneWindow: most,
    trailingAfterMs: between,
    trailingPriority: trailing.priority,
    trailingShows: shownTexts(trailing),
  };
  check(
    `${name}: one APNs send in the first ${CHANGE_WINDOW_MS / 1000} s for ${BURST_CHANGES} changes`,
    inWindow === 1 && most === 1,
    { inWindow, most },
  );
  check(
    `${name}: the last state arrives at the end of the window without a new change`,
    between >= WINDOW_SPAN_MS && shownTexts(trailing).includes(last),
    { between, last, shown: shownTexts(trailing) },
  );
  return trailing;
}

async function signedInAgain() {
  resignedIn.register("session-1", RESIGNED);
  await requestNumber(RESIGNED, 1, STEP_DEADLINE_MS);
  resignedIn.register("session-2", RESIGNED);
  const registered = await requestNumber(RESIGNED, 2, STEP_DEADLINE_MS);
  const last = await resignedIn.burst(BURST_CHANGES);
  const trailing = await requestNumber(RESIGNED, 3, STEP_DEADLINE_MS);
  const extra = sentTo(RESIGNED).filter((request) => request.at > registered.at && request !== trailing).length;
  measurements.signedInAgain = {
    changes: BURST_CHANGES,
    sends: sentTo(RESIGNED).length,
    sendsBetweenRegistrationAndWindowEnd: extra,
  };
  check(
    "a phone that signs in again on the same host gets one send per window, not one for each session",
    extra === 0 && shownTexts(trailing).includes(last),
    { extra, shown: shownTexts(trailing) },
  );
}

async function twoHostsOnePhone() {
  staleHost.register("session-stale", SHARED);
  activeHost.register("session-active", SHARED);
  await requestNumber(SHARED, 2, STEP_DEADLINE_MS);
  const started = Date.now();
  await Promise.all([staleHost.burst(BURST_CHANGES), activeHost.burst(BURST_CHANGES)]);
  await requestNumber(SHARED, 4, STEP_DEADLINE_MS);
  const most = mostSendsInOneWindow(SHARED);
  measurements.twoHostsOnePhone = {
    note: "A host keeps the registration of a phone that moved to another server until the phone removes it or 12 h pass.",
    changesPerHost: BURST_CHANGES,
    mostSendsInOneWindow: most,
    sendsAfterBurstStart: sentTo(SHARED).filter((request) => request.at >= started).length,
  };
  check("two hosts with one phone token send at most one update each per window", most <= 2, { most });
}

let passed = false;
try {
  await Promise.all([
    streamedTurn(oneThread, ONE_THREAD, "oneHostOneThread"),
    streamedTurn(twoThreads, TWO_THREADS, "oneHostTwoThreads"),
    signedInAgain(),
    twoHostsOnePhone(),
  ]);

  const beforeApproval = sentTo(ONE_THREAD).length;
  const windowStart = sentTo(ONE_THREAD).at(-1)?.at ?? Date.now();
  oneThread.approvals.push("agent-a");
  oneThread.changed("agent-a");
  const approval = await requestNumber(ONE_THREAD, beforeApproval + 1, STEP_DEADLINE_MS);
  check(
    "an urgent change in an open window goes at once with priority 10",
    approval.priority === 10 && approval.at - windowStart < CHANGE_WINDOW_MS / 2 && approval.props?.mode === "approval",
    { afterMs: approval.at - windowStart, priority: approval.priority, mode: approval.props?.mode },
  );

  const beforeEnd = sentTo(ONE_THREAD).length;
  const statusesBefore = beforeEnd;
  const warningsBefore = oneThread.warnings.length;
  failNext.set(ONE_THREAD, 1);
  oneThread.approvals.length = 0;
  oneThread.working.clear();
  oneThread.changed("agent-a");
  const refused = await requestNumber(ONE_THREAD, beforeEnd + 1, STEP_DEADLINE_MS);
  const retried = await requestNumber(ONE_THREAD, beforeEnd + 2, RETRY_DEADLINE_MS);
  const endStatuses = await until(
    () => {
      const statuses = routeStatuses.get(ONE_THREAD) ?? [];
      return statuses.length >= statusesBefore + 2 ? statuses.slice(statusesBefore) : undefined;
    },
    "The Worker answer to the retried end event",
    STEP_DEADLINE_MS,
  );
  const failureLogs = await until(
    () => {
      const count = workerLog.split("APNs push failed.").length - 1;
      return count > 0 ? count : undefined;
    },
    "The Worker log of the refused APNs push",
    STEP_DEADLINE_MS,
  );
  measurements.endWith503 = {
    first: { status: refused.status, event: refused.event, priority: refused.priority },
    retry: { status: retried.status, event: retried.event, priority: retried.priority },
    retryAfterMs: retried.at - refused.at,
    hostWarnings: oneThread.warnings.length - warningsBefore,
    routeStatuses: endStatuses,
    workerFailureLogs: failureLogs,
  };
  check(
    "the end event goes at once and is not held by the window",
    refused.event === "end" && refused.at - approval.at < CHANGE_WINDOW_MS / 2,
    { event: refused.event, afterMs: refused.at - approval.at },
  );
  check(
    "a 503 from APNs is reported to the host, which retries the end event with backoff",
    refused.status === 503 &&
      retried.status === 200 &&
      retried.event === "end" &&
      retried.at - refused.at >= 14_000 &&
      oneThread.warnings.length - warningsBefore === 1,
    measurements.endWith503,
  );
  check(
    "the Worker answers 503 and logs the refused APNs push, then answers 204 for the retry",
    measurements.endWith503.routeStatuses.join() === "503,204" && measurements.endWith503.workerFailureLogs === 1,
    measurements.endWith503,
  );

  const pushTypes = new Set(requests.map((request) => request.pushType));
  check("every APNs request is a liveactivity push", pushTypes.size === 1 && pushTypes.has("liveactivity"), [
    ...pushTypes,
  ]);
  passed = checks.every((item) => item.passed);
} catch (error) {
  check("the scenario finished", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const host of hosts) await Effect.runPromise(host.service.dispose());
  worker.kill();
  await worker.exited;
  apns.stop(true);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, "report.json"),
    `${JSON.stringify(
      {
        passed,
        surface:
          "LiveActivityPushService -> HTTP -> Worker ApnsRelaySender (route status mapping) -> fake APNs -> widget open",
        changeWindowMs: CHANGE_WINDOW_MS,
        durableObjectRowsWritten: 0,
        checks,
        measurements,
        apnsRequests: requests.length,
        timeline: requests.map((request) => ({
          token: request.token.slice(0, 4),
          atMs: request.at - (requests[0]?.at ?? 0),
          status: request.status,
          priority: request.priority,
          event: request.event,
          mode: request.props?.mode ?? null,
        })),
      },
      null,
      2,
    )}\n`,
  );
}
for (const item of checks) logger.info(`${item.passed ? "PASS" : "FAIL"} ${item.name}`);
logger.info(`live-activity-send-window-e2e: ${passed ? "passed" : "failed"} (${join(OUT, "report.json")})`);
process.exit(passed ? 0 : 1);
