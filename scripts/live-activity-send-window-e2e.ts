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
import {
  decodeLiveActivityRegistrations,
  HOST_REGISTRATION_LIFETIME_MS,
  type LiveActivityHostView,
  type LiveActivityRegistrationState,
  LiveActivityRemovals,
} from "../apps/mobile/src/features/live-activity/model/live-activity-removals";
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
  host: string | null;
}

const requests: ApnsRequest[] = [];
const failNext = new Map<string, number>();
const openKeys = new Map<string, { serverId: string; keys: LiveActivityKeys }[]>();
const waiters = new Set<() => void>();

function shownProps(props: unknown): ShownProps | null {
  if (!isDynamicRecord(props) || typeof props.mode !== "string") return null;
  const rows = Array.isArray(props.rows) ? props.rows : [];
  return {
    mode: props.mode,
    texts: [String(props.detail ?? ""), ...rows.map((row) => (isDynamicRecord(row) ? String(row.text ?? "") : ""))],
  };
}

function openProps(token: string, contentState: unknown): { props: ShownProps | null; host: string | null } {
  const unopened = { props: null, host: null };
  if (!isDynamicRecord(contentState) || typeof contentState.props !== "string") return unopened;
  const outer = JSON.parse(contentState.props);
  if (!isDynamicRecord(outer) || typeof outer.sealed !== "string" || !outer.sealed) return unopened;
  const sealed = outer.sealed;
  for (const { serverId, keys } of openKeys.get(token) ?? []) {
    const opened = openSealedLiveActivity(
      sealed,
      encodeLiveActivityBytes(keys.seal),
      encodeLiveActivityBytes(keys.tag),
    );
    if (!opened) continue;
    return { props: shownProps(JSON.parse(opened)), host: serverId };
  }
  return unopened;
}

const apns = Bun.serve({
  hostname: "127.0.0.1",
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
      ...openProps(token, aps["content-state"]),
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
    openKeys.set(token, [...(openKeys.get(token) ?? []), { serverId: this.serverId, keys: liveActivityKeys(secret) }]);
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

  async burst(changes: number, label = "Step"): Promise<string> {
    const ids = [...this.working.keys()];
    let last = "";
    for (let index = 1; index <= changes; index += 1) {
      const agentId = ids[index % ids.length] ?? "";
      const agent = this.working.get(agentId);
      if (!agent) continue;
      agent.task = `${label} ${index}`;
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

function mostSendsInOneWindow(token: string, since = 0): number {
  const sent = sentTo(token).filter(
    (request) => request.status === 200 && request.priority === 5 && request.at >= since,
  );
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

interface PhoneRetryRules {
  offline: { pending: number; calls: number };
  returnedOnline: { gone: number; timerFirst: string | null };
  timerRetryAfterMs: number;
  timerRetryResult: string;
  expiredBefore: number;
  expiredCalls: number;
  offlineAfterExpiry: number;
  pendingAfterAll: readonly string[];
  removedServerCalls: number;
  signedOut: LiveActivityRegistrationState;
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
    changesPerHost: number;
    failedRemoveSaved: LiveActivityRegistrationState;
    beforeRetry: { mostSendsInOneWindow: number; sendsFromOldHost: number };
    afterRetry: {
      retryAfterRestartMs: number;
      savedAfterRetry: LiveActivityRegistrationState;
      mostSendsInOneWindow: number;
      sendsFromOldHost: number;
      sendsFromNewHost: number;
    };
    removeCalls: { serverId: string; atMs: number; result: string }[];
  };
  phoneRetryRules?: PhoneRetryRules;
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

class PhoneStorage {
  saved = "{}";
  load(): LiveActivityRegistrationState {
    return decodeLiveActivityRegistrations(JSON.parse(this.saved));
  }
  save(state: LiveActivityRegistrationState): void {
    this.saved = JSON.stringify(state);
    wake();
  }
}

interface RemoveCall {
  serverId: string;
  at: number;
  result: "removed" | "connection dropped" | "http/404";
}

class FakeHostLink {
  readonly calls: RemoveCall[] = [];
  readonly refuse = new Map<string, number>();
  readonly gone = new Set<string>();

  constructor(readonly removeOnHost: (serverId: string) => void) {}

  remove = (serverId: string): Promise<void> => {
    const refusals = this.refuse.get(serverId) ?? 0;
    const at = Date.now();
    if (refusals > 0) {
      this.refuse.set(serverId, refusals - 1);
      this.calls.push({ serverId, at, result: "connection dropped" });
      wake();
      return Promise.reject(new Error("The connection to the server dropped."));
    }
    if (this.gone.has(serverId)) {
      this.calls.push({ serverId, at, result: "http/404" });
      wake();
      return Promise.reject(Object.assign(new Error("The server request failed."), { reference: "http/404" }));
    }
    this.removeOnHost(serverId);
    this.calls.push({ serverId, at, result: "removed" });
    wake();
    return Promise.resolve();
  };

  to(serverId: string): RemoveCall[] {
    return this.calls.filter((call) => call.serverId === serverId);
  }
}

function sentBy(token: string, host: FixtureHost, since: number): ApnsRequest[] {
  return sentTo(token).filter((request) => request.host === host.serverId && request.at >= since);
}

async function twoHostsOnePhone() {
  const sessions = new Map([
    [staleHost.serverId, { host: staleHost, sessionId: "session-stale" }],
    [activeHost.serverId, { host: activeHost, sessionId: "session-active" }],
  ]);
  const link = new FakeHostLink((serverId) => {
    const session = sessions.get(serverId);
    session?.host.service.remove(session.sessionId);
  });
  const storage = new PhoneStorage();
  const servers = new Set(sessions.keys());
  const view: LiveActivityHostView = { known: servers, online: servers, retryNow: true };
  let phone = new LiveActivityRemovals({ storage, remove: link.remove });
  await phone.observe(view);

  phone.register(staleHost.serverId);
  staleHost.register("session-stale", SHARED);
  await requestNumber(SHARED, 1, STEP_DEADLINE_MS);

  link.refuse.set(staleHost.serverId, 1);
  phone.register(activeHost.serverId);
  activeHost.register("session-active", SHARED);
  await until(() => link.to(staleHost.serverId)[0], "The first remove request to the old host", STEP_DEADLINE_MS);
  const failedRemoveSaved = await until(
    () => {
      const saved = storage.load();
      return saved.hosts.some((host) => host.serverId === staleHost.serverId && host.attempts === 1)
        ? saved
        : undefined;
    },
    "The saved failed removal",
    STEP_DEADLINE_MS,
  );
  await phone.observe({ known: servers, online: new Set([activeHost.serverId]), retryNow: false });
  check(
    "a failed remove is saved on the phone with the old host as pending",
    failedRemoveSaved.hosts.some(
      (host) => host.serverId === staleHost.serverId && host.removing && host.retryAt > Date.now(),
    ) && failedRemoveSaved.hosts.some((host) => host.serverId === activeHost.serverId && !host.removing),
    failedRemoveSaved,
  );

  await requestNumber(SHARED, 2, STEP_DEADLINE_MS);
  const started = Date.now();
  await Promise.all([staleHost.burst(BURST_CHANGES), activeHost.burst(BURST_CHANGES)]);
  await until(
    () => (sentBy(SHARED, staleHost, started)[0] && sentBy(SHARED, activeHost, started)[0] ? true : undefined),
    "The trailing sends of both hosts before the retry",
    STEP_DEADLINE_MS,
  );
  const beforeRetry = {
    mostSendsInOneWindow: mostSendsInOneWindow(SHARED),
    sendsFromOldHost: sentBy(SHARED, staleHost, started).length,
  };
  check(
    "before the retry the old host still sends to the phone (the case that the retry fixes)",
    beforeRetry.sendsFromOldHost > 0,
    beforeRetry,
  );

  phone.dispose();
  const restartedAt = Date.now();
  phone = new LiveActivityRemovals({ storage, remove: link.remove });
  await phone.observe(view);
  const retry = link.to(staleHost.serverId)[1];
  const savedAfterRetry = storage.load();
  check(
    "after an app restart the phone retries the saved removal at once and the old host confirms it",
    retry?.result === "removed" &&
      retry.at - restartedAt < 5_000 &&
      phone.pending().length === 0 &&
      savedAfterRetry.hosts.every((host) => host.serverId === activeHost.serverId && !host.removing),
    { retry, pending: phone.pending(), savedAfterRetry },
  );

  const retriedAt = Date.now();
  const lastActive = sentBy(SHARED, activeHost, 0).length;
  await Promise.all([staleHost.burst(BURST_CHANGES, "Again"), activeHost.burst(BURST_CHANGES, "Again")]);
  await until(
    () => sentBy(SHARED, activeHost, 0)[lastActive],
    "The next send of the active host after the retry",
    STEP_DEADLINE_MS,
  );
  const afterRetry = {
    retryAfterRestartMs: (retry?.at ?? restartedAt) - restartedAt,
    savedAfterRetry,
    mostSendsInOneWindow: mostSendsInOneWindow(SHARED, retriedAt),
    sendsFromOldHost: sentBy(SHARED, staleHost, retriedAt).length,
    sendsFromNewHost: sentBy(SHARED, activeHost, retriedAt).length,
  };
  measurements.twoHostsOnePhone = {
    changesPerHost: BURST_CHANGES,
    failedRemoveSaved,
    beforeRetry,
    afterRetry,
    removeCalls: link.calls.map((call) => ({
      serverId: call.serverId,
      atMs: call.at - started,
      result: call.result,
    })),
  };
  check(
    "after the retry the old host sends nothing and the phone gets at most one send per window",
    afterRetry.sendsFromOldHost === 0 && afterRetry.sendsFromNewHost > 0 && afterRetry.mostSendsInOneWindow <= 1,
    afterRetry,
  );
  phone.dispose();
}

async function phoneRetryRules() {
  const removed: string[] = [];
  const link = new FakeHostLink((serverId) => removed.push(serverId));
  const storage = new PhoneStorage();
  let offset = 0;
  const phone = new LiveActivityRemovals({ storage, remove: link.remove, now: () => Date.now() + offset });
  const all = new Set([
    "server-offline",
    "server-gone",
    "server-removed",
    "server-expired",
    "server-timer",
    "server-new",
  ]);
  await phone.observe({ known: all, online: new Set(), retryNow: true });
  for (const serverId of all) phone.register(serverId);
  link.gone.add("server-gone");
  link.refuse.set("server-timer", 1);
  link.refuse.set("server-expired", Number.POSITIVE_INFINITY);
  phone.register("server-new");
  const offlinePending = phone.pending().length;
  const offlineCalls = link.calls.length;

  const online = new Set(["server-gone", "server-timer", "server-expired", "server-new"]);
  await phone.observe({ known: all, online, retryNow: false });
  const timerFailed = link.to("server-timer")[0];
  const goneCalls = link.to("server-gone").length;

  const known = new Set([...all].filter((serverId) => serverId !== "server-removed"));
  await phone.observe({ known, online, retryNow: false });

  const timerRetry = await until(
    () => link.to("server-timer")[1],
    "The timer retry of a failed remove",
    RETRY_DEADLINE_MS,
  );

  const expiredBefore = link.to("server-expired").length;
  offset += HOST_REGISTRATION_LIFETIME_MS;
  await phone.observe({ known, online: new Set([...online, "server-offline"]), retryNow: true });
  const expiredCalls = link.to("server-expired").length;
  const offlineAfterReturn = link.to("server-offline");
  const pending = phone.pending();
  phone.clear();
  const signedOut = storage.load();

  const rules: PhoneRetryRules = {
    offline: { pending: offlinePending, calls: offlineCalls },
    returnedOnline: { gone: goneCalls, timerFirst: timerFailed?.result ?? null },
    timerRetryAfterMs: timerRetry.at - (timerFailed?.at ?? timerRetry.at),
    timerRetryResult: timerRetry.result,
    expiredBefore,
    expiredCalls,
    offlineAfterExpiry: offlineAfterReturn.length,
    pendingAfterAll: pending,
    removedServerCalls: link.to("server-removed").length,
    signedOut,
  };
  measurements.phoneRetryRules = rules;
  check(
    "the phone does not send a remove while the host is offline, and sends it at once when the host is online",
    offlinePending === 5 && offlineCalls === 0 && timerFailed?.result === "connection dropped",
    rules,
  );
  check("a 404 answer stops the retries for that host", goneCalls === 1 && !pending.includes("server-gone"), rules);
  check(
    "a server that is no longer in the list of the phone is dropped without a request",
    rules.removedServerCalls === 0 && !pending.includes("server-removed"),
    rules,
  );
  check(
    "a failed remove is retried by the backoff timer while the app stays open",
    rules.timerRetryAfterMs >= 14_000 && timerRetry.result === "removed",
    rules,
  );
  check(
    "a removal stops when the host registration has expired (12 h after the last register)",
    expiredBefore >= 1 && expiredCalls === expiredBefore && rules.offlineAfterExpiry === 0 && pending.length === 0,
    rules,
  );
  check("sign-out deletes the saved removals", signedOut.hosts.length === 0, signedOut);
}

async function urgentThenEnd() {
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
}

let passed = false;
try {
  await Promise.all([
    streamedTurn(oneThread, ONE_THREAD, "oneHostOneThread").then(urgentThenEnd),
    streamedTurn(twoThreads, TWO_THREADS, "oneHostTwoThreads"),
    signedInAgain(),
    twoHostsOnePhone(),
    phoneRetryRules(),
  ]);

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
