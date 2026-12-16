import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import { TeamStore } from "../src/main/team-store";
import { TeamWebRtcBridge } from "../src/main/team-webrtc-bridge";
import { TeamWebRtcHostGateway } from "../src/main/team-webrtc-host-gateway";

const OUT = resolve(import.meta.dirname, "../.openbot-build/host-signal-home-follow-e2e");
const HOST_ID = "host-signal-home-follow-e2e";
const SIGNAL_URLS = { a: "wss://signal-a.e2e.invalid", b: "wss://signal-b.e2e.invalid" };
const MOVE_WAIT_MS = 30_000;
const FIRST_MOVE_WAIT_MS = 60_000;
const POLL_MS = 50;
const HEALTH_CHECK_MS = 100;

type SignalHome = keyof typeof SIGNAL_URLS;

const logger = createOpenBotLogger("host-signal-home-follow-e2e");

interface Check {
  name: string;
  passed: boolean;
  evidence: string;
}

interface TicketRequest {
  at: string;
  failedSignalUrl: string | null;
  storedHome: SignalHome;
  answerReachedHost: boolean;
}

const checks: Check[] = [];

function record(name: string, passed: boolean, evidence: string): void {
  checks.push({ name, passed, evidence });
  if (passed) logger.info(`PASS ${name}`);
  else logger.error(`FAIL ${name}: ${evidence}`);
}

async function until(predicate: () => boolean, label: string, limit = MOVE_WAIT_MS): Promise<void> {
  const deadline = Date.now() + limit;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`${label} did not happen in ${limit / 1000} s.`);
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
}

let ticketSerial = 0;

function hostTicket(home: SignalHome): string {
  const claims = Buffer.from(JSON.stringify({ hostId: HOST_ID, role: "host", signal: home })).toString("base64url");
  return `e2e.${claims}.${ticketSerial++}`;
}

function otherHome(home: SignalHome): SignalHome {
  return home === "a" ? "b" : "a";
}

class AccountService {
  storedHome: SignalHome = "a";
  lostAnswers = 0;
  keepsHome = false;
  beforeAnswer: (() => void) | null = null;
  readonly requests: TicketRequest[] = [];

  readonly renewSignal = (_hostId: string, failedSignalUrl?: string) =>
    Effect.suspend(() => {
      this.beforeAnswer?.();
      if (!this.keepsHome && failedSignalUrl === SIGNAL_URLS[this.storedHome])
        this.storedHome = otherHome(this.storedHome);
      const answerReachedHost = this.lostAnswers === 0;
      if (!answerReachedHost) this.lostAnswers -= 1;
      this.requests.push({
        at: new Date().toISOString(),
        failedSignalUrl: failedSignalUrl ?? null,
        storedHome: this.storedHome,
        answerReachedHost,
      });
      if (!answerReachedHost)
        return Effect.fail(new RemoteWorkflowError({ cause: new Error("The ticket answer did not reach the host.") }));
      return Effect.succeed({ signalUrl: SIGNAL_URLS[this.storedHome], ticket: hostTicket(this.storedHome) });
    });
}

class ScriptedBridge extends TeamWebRtcBridge {
  signalUrl: string | null = null;
  ticket: string | null = null;
  refusesSavedTicket = false;
  readonly commands: string[] = [];

  override readonly start = () => Effect.void;
  override readonly setPrivateNetwork = () => Effect.void;
  override readonly connect = (input: { peerId: string; signalUrl: string; token: string }) =>
    Effect.sync(() => this.#open("connect", input.peerId, input.signalUrl, input.token));
  override readonly moveSignal = (input: { peerId: string; signalUrl: string; token: string }) =>
    Effect.sync(() => this.#open("move", input.peerId, input.signalUrl, input.token));
  override readonly disconnect = (peerId: string) =>
    Effect.sync(() => {
      this.commands.push(`disconnect ${peerId}`);
      this.signalUrl = null;
    });

  #open(command: string, peerId: string, signalUrl: string, ticket: string): void {
    this.commands.push(`${command} ${signalUrl}`);
    const fresh = ticket !== this.ticket;
    this.signalUrl = signalUrl;
    this.ticket = ticket;
    if (this.refusesSavedTicket && !fresh) {
      queueMicrotask(() => this.closeSignal(peerId));
      return;
    }
    queueMicrotask(() => this.emit("signalReady", peerId));
  }

  closeSignal(peerId: string): void {
    this.commands.push(`close 1013 ${this.signalUrl ?? "none"}`);
    this.emit("signalClosed", peerId, "1013", false);
  }

  reconnectWithSavedTicketAndClose(peerId: string): void {
    this.commands.push(`saved ticket refused ${this.signalUrl ?? "none"}`);
    this.closeSignal(peerId);
  }

  reconnectWithSavedTicket(peerId: string): void {
    this.commands.push(`ready again ${this.signalUrl ?? "none"}`);
    this.emit("signalReady", peerId);
  }
}

interface ScenarioTrace {
  ticketRequests: TicketRequest[];
  bridgeCommands: string[];
  healthChecks?: string[];
}

async function followScenario(): Promise<ScenarioTrace> {
  const work = mkdtempSync(join(tmpdir(), "openbot-host-signal-home-"));
  const account = new AccountService();
  const bridge = new ScriptedBridge();
  const gateway = new TeamWebRtcHostGateway({
    bridge,
    store: new TeamStore(join(work, "team.json")),
    appVersion: "0.0.0-e2e",
    transferDirectory: join(work, "transfers"),
    renewSignal: account.renewSignal,
  });
  try {
    await Effect.runPromise(
      gateway.start({ hostId: HOST_ID, signalUrl: SIGNAL_URLS.a, ticket: hostTicket("a"), localApiPort: 1 }),
    );
    record(
      "host starts on home a",
      bridge.signalUrl === SIGNAL_URLS.a && gateway.signalHome() === "a",
      `bridge ${bridge.signalUrl}, gateway home ${gateway.signalHome()}`,
    );

    account.lostAnswers = 2;
    bridge.closeSignal(HOST_ID);
    await until(() => account.requests.length === 1, "The move request after the close");
    await new Promise((done) => setImmediate(done));
    const move = account.requests[0];
    record(
      "the account service stores home b, but the answer is lost",
      move?.storedHome === "b" && move.answerReachedHost === false && move.failedSignalUrl === SIGNAL_URLS.a,
      JSON.stringify(move),
    );

    bridge.reconnectWithSavedTicket(HOST_ID);
    record(
      "the bridge is ready again on the old home a",
      bridge.signalUrl === SIGNAL_URLS.a,
      `bridge ${bridge.signalUrl}, stored home ${account.storedHome}`,
    );

    await until(() => account.requests.length === 2, "The home check after the ready");
    const firstCheck = account.requests[1];
    record(
      "the host checks its home after it is ready, and that answer is lost too",
      firstCheck?.failedSignalUrl === null && firstCheck.answerReachedHost === false,
      JSON.stringify(firstCheck),
    );

    await until(() => bridge.signalUrl === SIGNAL_URLS.b, "The move to home b");
    const secondCheck = account.requests[2];
    record(
      "the host checks again later and moves to the stored home b",
      secondCheck?.answerReachedHost === true &&
        secondCheck.storedHome === "b" &&
        gateway.signalHome() === "b" &&
        bridge.commands.includes(`move ${SIGNAL_URLS.b}`),
      `bridge ${bridge.signalUrl}, gateway home ${gateway.signalHome()}, request ${JSON.stringify(secondCheck)}`,
    );
    record(
      "the host home and the stored home agree",
      gateway.signalHome() === account.storedHome,
      `gateway ${gateway.signalHome()}, stored ${account.storedHome}`,
    );
  } catch (error) {
    record("scenario", false, error instanceof Error ? error.message : String(error));
  } finally {
    await Effect.runPromise(gateway.dispose().pipe(Effect.catch(() => Effect.void)));
    rmSync(work, { recursive: true, force: true });
  }
  return { ticketRequests: account.requests, bridgeCommands: bridge.commands };
}

async function sameHomeScenario(): Promise<ScenarioTrace> {
  const work = mkdtempSync(join(tmpdir(), "openbot-host-signal-same-home-"));
  const account = new AccountService();
  account.keepsHome = true;
  const bridge = new ScriptedBridge();
  const gateway = new TeamWebRtcHostGateway({
    bridge,
    store: new TeamStore(join(work, "team.json")),
    appVersion: "0.0.0-e2e",
    transferDirectory: join(work, "transfers"),
    renewSignal: account.renewSignal,
  });
  let readies = 0;
  const onReady = () => {
    readies += 1;
  };
  bridge.on("signalReady", onReady);
  try {
    await Effect.runPromise(
      gateway.start({ hostId: HOST_ID, signalUrl: SIGNAL_URLS.a, ticket: hostTicket("a"), localApiPort: 1 }),
    );
    const startTicket = bridge.ticket;
    const readiesBefore = readies;
    bridge.refusesSavedTicket = true;
    bridge.closeSignal(HOST_ID);
    const closeTimer = setInterval(() => {
      if (bridge.ticket === startTicket) bridge.reconnectWithSavedTicketAndClose(HOST_ID);
    }, 2_000);
    try {
      await until(
        () => account.requests.length >= 1,
        "The request for a new home after the closes",
        FIRST_MOVE_WAIT_MS,
      );
      await until(() => readies > readiesBefore, "A ready Signal socket after the request for a new home");
    } finally {
      clearInterval(closeTimer);
    }
    const request = account.requests[0];
    record(
      "when the account service gives the same home again, the host takes its fresh ticket and is ready again",
      request?.failedSignalUrl === SIGNAL_URLS.a &&
        request.storedHome === "a" &&
        bridge.signalUrl === SIGNAL_URLS.a &&
        bridge.ticket !== startTicket &&
        gateway.signalHome() === "a" &&
        bridge.commands.includes(`move ${SIGNAL_URLS.a}`) &&
        !bridge.commands.some((command) => command.startsWith("disconnect")),
      `requests ${JSON.stringify(account.requests)}, commands ${bridge.commands.join(" | ")}`,
    );
  } catch (error) {
    record("same home scenario", false, error instanceof Error ? error.message : String(error));
  } finally {
    bridge.off("signalReady", onReady);
    await Effect.runPromise(gateway.dispose().pipe(Effect.catch(() => Effect.void)));
    rmSync(work, { recursive: true, force: true });
  }
  return { ticketRequests: account.requests, bridgeCommands: bridge.commands };
}

async function readyDuringRequestScenario(): Promise<ScenarioTrace> {
  const work = mkdtempSync(join(tmpdir(), "openbot-host-signal-ready-during-request-"));
  const account = new AccountService();
  account.keepsHome = true;
  const bridge = new ScriptedBridge();
  const gateway = new TeamWebRtcHostGateway({
    bridge,
    store: new TeamStore(join(work, "team.json")),
    appVersion: "0.0.0-e2e",
    transferDirectory: join(work, "transfers"),
    renewSignal: account.renewSignal,
  });
  let readies = 0;
  const onReady = () => {
    readies += 1;
  };
  bridge.on("signalReady", onReady);
  account.beforeAnswer = () => {
    bridge.commands.push(`ticket request ${account.requests.length + 1}`);
    if (account.requests.length === 0) bridge.reconnectWithSavedTicket(HOST_ID);
  };
  try {
    await Effect.runPromise(
      gateway.start({ hostId: HOST_ID, signalUrl: SIGNAL_URLS.a, ticket: hostTicket("a"), localApiPort: 1 }),
    );
    const startTicket = bridge.ticket;
    bridge.closeSignal(HOST_ID);
    await until(() => account.requests.length >= 1, "The first request for a new home", FIRST_MOVE_WAIT_MS);
    const readiesAfterFirst = readies;
    bridge.closeSignal(HOST_ID);
    await until(() => account.requests.length >= 2, "The second request for a new home", FIRST_MOVE_WAIT_MS);
    await until(() => readies > readiesAfterFirst, "A ready Signal socket after the second request");
    const firstRequest = bridge.commands.indexOf("ticket request 1");
    const secondRequest = bridge.commands.indexOf("ticket request 2");
    const movesBetween = bridge.commands
      .slice(firstRequest, secondRequest)
      .filter((command) => command.startsWith("move"));
    record(
      "when the socket is ready again during the request for a new home, the host keeps that socket",
      firstRequest >= 0 &&
        secondRequest > firstRequest &&
        movesBetween.length === 0 &&
        bridge.commands.slice(secondRequest).includes(`move ${SIGNAL_URLS.a}`) &&
        bridge.ticket !== startTicket &&
        !bridge.commands.some((command) => command.startsWith("disconnect")),
      `requests ${JSON.stringify(account.requests)}, commands ${bridge.commands.join(" | ")}`,
    );
  } catch (error) {
    record("ready during request scenario", false, error instanceof Error ? error.message : String(error));
  } finally {
    bridge.off("signalReady", onReady);
    await Effect.runPromise(gateway.dispose().pipe(Effect.catch(() => Effect.void)));
    rmSync(work, { recursive: true, force: true });
  }
  return { ticketRequests: account.requests, bridgeCommands: bridge.commands };
}

async function healthScenario(): Promise<ScenarioTrace> {
  const work = mkdtempSync(join(tmpdir(), "openbot-host-signal-health-"));
  const account = new AccountService();
  const bridge = new ScriptedBridge();
  const answering = new Map<string, boolean>([
    [SIGNAL_URLS.a, true],
    [SIGNAL_URLS.b, false],
  ]);
  const healthChecks: string[] = [];
  const checksOf = (url: string) => healthChecks.filter((checked) => checked === url).length;
  const gateway = new TeamWebRtcHostGateway({
    bridge,
    store: new TeamStore(join(work, "team.json")),
    appVersion: "0.0.0-e2e",
    transferDirectory: join(work, "transfers"),
    renewSignal: account.renewSignal,
    signalUrlAnswers: (signalUrl) =>
      Effect.sync(() => {
        healthChecks.push(signalUrl);
        return answering.get(signalUrl) === true;
      }),
    signalHealthCheckMs: HEALTH_CHECK_MS,
  });
  try {
    await Effect.runPromise(
      gateway.start({ hostId: HOST_ID, signalUrl: SIGNAL_URLS.a, ticket: hostTicket("a"), localApiPort: 1 }),
    );
    await until(() => checksOf(SIGNAL_URLS.a) >= 3, "Three health checks of home a");
    record(
      "a host whose home answers its health checks keeps its home",
      account.requests.length === 0 && bridge.signalUrl === SIGNAL_URLS.a,
      `requests ${account.requests.length}, bridge ${bridge.signalUrl}`,
    );

    answering.set(SIGNAL_URLS.a, false);
    const answeredChecks = checksOf(SIGNAL_URLS.a);
    await until(() => bridge.signalUrl === SIGNAL_URLS.b, "The move away from home a");
    const move = account.requests[0];
    record(
      "while its Signal socket stays ready, the host leaves a home that fails 3 health checks",
      account.requests.length === 1 &&
        move?.failedSignalUrl === SIGNAL_URLS.a &&
        checksOf(SIGNAL_URLS.a) - answeredChecks === 3 &&
        gateway.signalHome() === "b" &&
        bridge.commands.includes(`move ${SIGNAL_URLS.b}`) &&
        !bridge.commands.some((command) => command.startsWith("disconnect")),
      `requests ${JSON.stringify(account.requests)}, failed checks ${checksOf(SIGNAL_URLS.a) - answeredChecks}, commands ${bridge.commands.join(" | ")}`,
    );

    await until(() => checksOf(SIGNAL_URLS.b) >= 5, "Five health checks of home b");
    record(
      "on a new home that never answered a health check, the host does not move again",
      account.requests.length === 1 && gateway.signalHome() === "b",
      `requests ${account.requests.length}, gateway home ${gateway.signalHome()}`,
    );
  } catch (error) {
    record("health scenario", false, error instanceof Error ? error.message : String(error));
  } finally {
    await Effect.runPromise(gateway.dispose().pipe(Effect.catch(() => Effect.void)));
    rmSync(work, { recursive: true, force: true });
  }
  return { ticketRequests: account.requests, bridgeCommands: bridge.commands, healthChecks };
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const follow = await followScenario();
  const sameHome = await sameHomeScenario();
  const readyDuringRequest = await readyDuringRequestScenario();
  const health = await healthScenario();
  const passed = checks.every((check) => check.passed);
  const report = {
    generatedAt: new Date().toISOString(),
    passed,
    checks,
    follow,
    sameHome,
    readyDuringRequest,
    health,
  };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Report: ${join(OUT, "report.json")}`);
  if (!passed) process.exit(1);
}

await main();
