import { runTeamEffect } from "@openbot/team-client";
import {
  ACCOUNT_LIVE_TICKET_LIMIT_MS,
  ACCOUNT_LIVE_TICKETS_IN_FLIGHT,
  type AccountLiveClient,
  type AccountLiveSocket,
  startAccountLiveClient,
} from "@openbot/team-client/account-live";
import { RemoteTeamDirectoryClient } from "@openbot/team-client/remote-directory";
import { Effect } from "effect";
import WebSocket from "ws";

export interface ClientProbeInput {
  readonly origin: string;
  readonly liveUrl: string;
  readonly bearer: string;
  readonly hostId: string;
  readonly signalUrl: string;
  readonly clientPublicKey: string;
  readonly session: string;
  readonly endedSession: string;
  readonly userId: string;
}

export interface ClientProbeStep {
  readonly name: string;
  readonly passed: boolean;
  readonly detail?: unknown;
}

const HTTP_TICKET = "http-ticket";
const FAR_FUTURE = 4_102_444_800_000;
const NOTICE_LIMIT_MS = 10_000;

class ProbeLiveSocket implements AccountLiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: { readonly code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  readonly #socket: WebSocket;

  constructor(url: string, headers: Record<string, string>) {
    const socket = new WebSocket(url, { headers });
    this.#socket = socket;
    socket.on("open", () => this.onopen?.());
    socket.on("message", (data) => this.onmessage?.({ data: data.toString() }));
    socket.on("close", (code) => this.onclose?.({ code }));
    socket.on("error", () => this.onerror?.());
  }

  send(text: string): void {
    this.#socket.send(text);
  }

  close(): void {
    this.#socket.terminate();
  }
}

function startLive(
  input: ClientProbeInput,
  headers: Record<string, string>,
  signInRequests?: () => void,
): Promise<AccountLiveClient> {
  return new Promise((resolveLive) => {
    const client: AccountLiveClient = startAccountLiveClient({
      open: () => new ProbeLiveSocket(input.liveUrl, { Authorization: `Bearer ${input.bearer}`, ...headers }),
      changed: () => undefined,
      ...(signInRequests ? { signInRequests } : {}),
      liveChanged: (live) => {
        if (live) resolveLive(client);
      },
    });
  });
}

function directory(input: ClientProbeInput, client: AccountLiveClient, httpTickets: string[]) {
  const answer = async (request: string | URL | Request) => {
    const path = new URL(request instanceof Request ? request.url : request).pathname;
    if (!path.endsWith("/ticket")) return new Response(null, { status: 404 });
    httpTickets.push(path);
    return Response.json({ ticket: HTTP_TICKET, expiresAt: FAR_FUTURE, signalUrl: input.signalUrl });
  };
  const fetchTicket = Object.assign(answer, { preconnect: fetch.preconnect });
  return new RemoteTeamDirectoryClient({
    apiUrl: input.origin,
    token: input.bearer,
    fetch: fetchTicket,
    verifyHostKeySignature: () => Effect.succeed(false),
    liveTicket: (sessionId, clientPublicKey) => client.requestTicket(sessionId, clientPublicKey),
  });
}

function isJwt(value: string): boolean {
  return value.split(".").length === 3;
}

async function sendSignInNotice(input: ClientProbeInput): Promise<void> {
  const response = await fetch(`${input.origin}/__probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ op: "sign-in-requests", userId: input.userId, objects: "sign-in-state" }),
  });
  if (!response.ok) throw new Error(`Sign-in notice probe failed with ${response.status}.`);
}

function withinLimit(promise: Promise<void>): Promise<boolean> {
  return Promise.race([
    promise.then(() => true),
    new Promise<boolean>((resolveLimit) => setTimeout(() => resolveLimit(false), NOTICE_LIMIT_MS)),
  ]);
}

async function signInReadSteps(
  input: ClientProbeInput,
  check: (name: string, passed: boolean, detail?: unknown) => void,
) {
  const reads = { withoutFeature: 0, withFeature: 0 };
  let noticed: () => void = () => undefined;
  const notice = new Promise<void>((resolveNotice) => {
    noticed = resolveNotice;
  });
  const withoutFeature = await startLive(input, {}, () => {
    reads.withoutFeature += 1;
  });
  const withFeature = await startLive(input, { "x-probe-live": "sign-in-state" }, () => {
    reads.withFeature += 1;
    noticed();
  });
  try {
    check(
      "a Worker without the sign-in-requests feature makes the client read the list at state",
      reads.withoutFeature === 1,
      reads,
    );
    check(
      "a Worker with the sign-in-requests feature makes the client skip the list at state",
      reads.withFeature === 0,
      reads,
    );
    await sendSignInNotice(input);
    const arrived = await withinLimit(notice);
    check("the client reads the list when a notice arrives", arrived && reads.withFeature === 1, reads);
  } finally {
    withoutFeature.stop();
    withFeature.stop();
  }
}

export async function runClientProbe(input: ClientProbeInput): Promise<ClientProbeStep[]> {
  const steps: ClientProbeStep[] = [];
  const check = (name: string, passed: boolean, detail?: unknown) => {
    steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  };
  await signInReadSteps(input, check);
  const live = await startLive(input, {});
  const offLive = await startLive(input, { "x-probe-live": "tickets-off" });
  try {
    const liveHttp: string[] = [];
    const liveDirectory = directory(input, live, liveHttp);
    const issued = await runTeamEffect(
      liveDirectory.createBootstrap(input.hostId, input.clientPublicKey, input.session),
    );
    check(
      "client gets the session ticket over the live socket and sends no HTTP request",
      isJwt(issued.ticket) &&
        issued.signalUrl === input.signalUrl &&
        issued.sessionId === input.session &&
        liveHttp.length === 0,
      { signalUrl: issued.signalUrl, sessionId: issued.sessionId, jwt: isJwt(issued.ticket), httpRequests: liveHttp },
    );

    const refusedStart = Date.now();
    const refused = await live.requestTicket(input.endedSession, input.clientPublicKey);
    const refusedMs = Date.now() - refusedStart;
    check(
      "a ticket error gives null before the time limit",
      refused === null && refusedMs < ACCOUNT_LIVE_TICKET_LIMIT_MS,
      {
        refused,
        refusedMs,
      },
    );

    const fallback = await runTeamEffect(
      liveDirectory.createBootstrap(input.hostId, input.clientPublicKey, input.endedSession),
    );
    check(
      "a ticket error falls back to the HTTP ticket route",
      fallback.ticket === HTTP_TICKET &&
        liveHttp.length === 1 &&
        liveHttp[0] === `/v2/remote/sessions/${input.endedSession}/ticket`,
      { ticket: fallback.ticket === HTTP_TICKET ? HTTP_TICKET : "<live>", httpRequests: liveHttp },
    );

    const offHttp: string[] = [];
    const offTicket = await runTeamEffect(
      directory(input, offLive, offHttp).createBootstrap(input.hostId, input.clientPublicKey, input.session),
    );
    check(
      "a Worker without the tickets feature gets the HTTP ticket request",
      offTicket.ticket === HTTP_TICKET && offHttp.length === 1,
      { ticket: offTicket.ticket === HTTP_TICKET ? HTTP_TICKET : "<live>", httpRequests: offHttp },
    );

    const burst = await Promise.all(
      Array.from({ length: ACCOUNT_LIVE_TICKETS_IN_FLIGHT + 1 }, () =>
        live.requestTicket(input.session, input.clientPublicKey),
      ),
    );
    const burstIssued = burst.filter((ticket) => ticket !== null && isJwt(ticket.ticket)).length;
    check(
      "the client sends at most the in-flight limit and gives null to the next request",
      burstIssued === ACCOUNT_LIVE_TICKETS_IN_FLIGHT && burst.at(-1) === null,
      { issued: burstIssued, last: burst.at(-1) === null ? null : "ticket" },
    );

    const pending = live.requestTicket(input.session, input.clientPublicKey);
    live.stop();
    check("stop gives null to a pending request", (await pending) === null);
    check(
      "a stopped client gives null with no socket",
      (await live.requestTicket(input.session, input.clientPublicKey)) === null,
    );
  } finally {
    live.stop();
    offLive.stop();
  }
  return steps;
}

if (import.meta.main) {
  const input: ClientProbeInput = JSON.parse(await Bun.stdin.text());
  process.stdout.write(JSON.stringify(await runClientProbe(input)));
}
