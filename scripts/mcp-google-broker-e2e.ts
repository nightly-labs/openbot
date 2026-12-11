import { type ChildProcess, spawn } from "node:child_process";
import { createHash, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { googleAppsMonth, googleAppsTierChanged } from "@openbot/contracts/google-apps-usage";
import {
  GOOGLE_APPS_RECEIPT_AUDIENCE,
  GOOGLE_MCP_DAILY_UNITS_HEADER,
  GOOGLE_MCP_FREE_DAILY_UNITS,
  GOOGLE_MCP_UNITS_TODAY_HEADER,
  GOOGLE_OAUTH_TOKEN_PATH,
  googleMcpDay,
} from "@openbot/contracts/signal-protocol/google-oauth";
import { REMOTE_TICKET_AUDIENCE, REMOTE_TICKET_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/ticket";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { exportJWK, SignJWT } from "jose";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GOOGLE_MCP_SCOPES } from "../src/backend/google-mcp-sign-in";
import type { GoogleAppsMeter } from "../src/backend/google-mcp-usage";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { type GoogleHost, googleSignIn } from "../src/main/google-token-broker";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/mcp-google-broker-e2e");
const SERVER_URL = "https://calendarmcp.googleapis.com/mcp/v1";
const REDIRECT_URL = "http://127.0.0.1:28417/mcp-auth";
const CLIENT_ID = "123456789012-e2ebroker.apps.googleusercontent.com";
const CLIENT_SECRET = `GOCSPX-${randomBytes(18).toString("base64url")}`;
const CODE = `4/0e2e-${randomBytes(12).toString("base64url")}`;
const REFRESH_TOKEN = `1//e2e-${randomBytes(12).toString("base64url")}`;
const HOST_ID = "host-google-e2e";

interface Check {
  name: string;
  passed: boolean;
  evidence: string;
}
const checks: Check[] = [];

async function check(name: string, run: () => Promise<string>) {
  try {
    checks.push({ name, passed: true, evidence: await run() });
  } catch (error) {
    checks.push({ name, passed: false, evidence: error instanceof Error ? error.message : String(error) });
  }
}

function expect(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address ? resolvePort(address.port) : reject(new Error("No port.")),
      );
    });
  });
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString()));
    request.on("error", reject);
  });
}

const googleCalls: Array<Record<string, string>> = [];
function startGoogle(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const form = Object.fromEntries(new URLSearchParams(await readBody(request)));
    googleCalls.push(form);
    const answer = (status: number, value: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(value));
    };
    if (form.client_id !== CLIENT_ID || form.client_secret !== CLIENT_SECRET)
      return answer(401, { error: "invalid_client" });
    const tokens = {
      access_token: `ya29.e2e-${randomBytes(12).toString("base64url")}`,
      expires_in: 3599,
      token_type: "Bearer",
      scope: GOOGLE_MCP_SCOPES[SERVER_URL],
    };
    if (form.grant_type === "authorization_code" && form.code === CODE)
      return answer(200, { ...tokens, refresh_token: REFRESH_TOKEN });
    if (form.grant_type === "refresh_token" && form.refresh_token === REFRESH_TOKEN) return answer(200, tokens);
    return answer(400, { error: "invalid_grant" });
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

async function waitForReady(url: string, child: ChildProcess) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Signal exited with code ${child.exitCode}.`);
    if (
      await fetch(url).then(
        (response) => response.ok,
        () => false,
      )
    )
      return;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error("Signal did not become ready.");
}

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "e2e-1", alg: "ES256", use: "sig" };
async function hostTicket(googleMcpDailyUnits?: number): Promise<string> {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT({
    ...(googleMcpDailyUnits ? { googleMcpDailyUnits } : {}),
    jti: randomUUID(),
    sessionId: `session-${randomUUID()}`,
    hostId: HOST_ID,
    userId: "owner-e2e",
    membershipId: "host-google-e2e:host",
    role: "host",
    authEpoch: 1,
    protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
    protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
    sessionExpiresAt: now + 86_400,
  })
    .setProtectedHeader({ alg: "ES256", kid: "e2e-1" })
    .setAudience(REMOTE_TICKET_AUDIENCE)
    .setIssuedAt(now - 5)
    .setExpirationTime(now + 300)
    .sign(privateKey);
}

async function appsReceipt(
  claims: { hid?: string; month?: string; paid: number },
  options: { audience?: string; expiresIn?: number } = {},
): Promise<string> {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT({
    hid: claims.hid ?? HOST_ID,
    month: claims.month ?? googleAppsMonth(new Date()),
    paid: claims.paid,
  })
    .setProtectedHeader({ alg: "ES256", kid: "e2e-1" })
    .setAudience(options.audience ?? GOOGLE_APPS_RECEIPT_AUDIENCE)
    .setIssuedAt(now - 5)
    .setExpirationTime(now + (options.expiresIn ?? 300))
    .sign(privateKey);
}

function appsMeter(report: ReturnType<GoogleAppsMeter["report"]>): GoogleAppsMeter {
  return { take: () => Effect.succeed(null), give: () => Effect.void, report: () => report };
}

function startOldSignal(port: number, bodies: string[]): Promise<Server> {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    bodies.push(body);
    response.writeHead(body.includes('"usage"') ? 400 : 200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify(
        body.includes('"usage"')
          ? { error: "openbot_broker", code: "invalid_request" }
          : {
              access_token: `ya29.e2e-old-${randomBytes(8).toString("base64url")}`,
              expires_in: 3599,
              token_type: "Bearer",
            },
      ),
    );
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

function expireAccessToken(records: Map<string, McpOAuthRecord>) {
  const stored = records.get(SERVER_URL);
  expect(stored?.tokens !== undefined, "No tokens.");
  records.set(SERVER_URL, { ...stored, obtainedAt: Date.now() - 3_600_000 });
}

function oauthWith(
  records: Map<string, McpOAuthRecord>,
  host: GoogleHost,
  opened: string[],
  clientId = CLIENT_ID,
): McpOAuth {
  const google = googleSignIn(host, { OPENBOT_GOOGLE_CLIENT_ID: clientId });
  if (!google) throw new Error("The test client ID was refused.");
  return new McpOAuth({
    storage: {
      read: (resource) => records.get(resource) ?? null,
      write: (resource, record) => Effect.sync(() => void records.set(resource, record)),
      clear: (resource) => Effect.sync(() => void records.delete(resource)),
    },
    openExternal: async (page) => void opened.push(page),
    redirectUrl: REDIRECT_URL,
    signInTimeoutMs: 5_000,
    refreshTimeoutMs: 20_000,
    googleSignIn: google,
  });
}

async function openPage(oauth: McpOAuth, opened: string[], url = SERVER_URL) {
  const attempt = oauth.signIn(url);
  if (!attempt) throw new Error(`No sign-in for ${url}.`);
  const pageOpened = await runCauseEffect(attempt.begin());
  const page = opened.at(-1);
  expect(pageOpened && page !== undefined, "No authorization page opened.");
  return { attempt, page: new URL(page) };
}

const [signalPort, healthPort, googlePort, oldSignalPort] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const google = await startGoogle(googlePort);
const serviceOutput: string[] = [];
const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
  cwd: resolve(ROOT, "remote/api"),
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    REMOTE_SIGNAL_HOST: "127.0.0.1",
    REMOTE_SIGNAL_PORT: String(signalPort),
    REMOTE_HEALTH_PORT: String(healthPort),
    REMOTE_TLS_DISABLED: "true",
    REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
    REMOTE_CONTROL_PLANE_URL: "http://127.0.0.1:9",
    REMOTE_SESSION_SECRET: randomBytes(32).toString("base64url"),
    REMOTE_AUTH_WEBHOOK_SECRET: randomBytes(32).toString("base64url"),
    TURN_SHARED_SECRET: randomBytes(32).toString("base64url"),
    TURN_HOST: "127.0.0.1",
    GOOGLE_OAUTH_CLIENTS: `${CLIENT_ID}:${CLIENT_SECRET}`,
    GOOGLE_OAUTH_TOKEN_URL: `http://127.0.0.1:${googlePort}/token`,
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
child.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
const signalUrl = `ws://127.0.0.1:${signalPort}/v1/signal`;
const withTicket: GoogleHost = {
  prepare: () => Effect.void,
  ticket: async () => ({ ticket: await hostTicket(), signalUrl }),
};

try {
  await waitForReady(`http://127.0.0.1:${signalPort}/health/ready`, child);
  const records = new Map<string, McpOAuthRecord>();
  const opened: string[] = [];
  const oauth = oauthWith(records, withTicket, opened);
  let challenge = "";
  try {
    await check("A Google server with no sign-in app opens Google's page for the OpenBot app", async () => {
      const { attempt, page } = await openPage(oauth, opened);
      const query = Object.fromEntries(page.searchParams);
      challenge = query.code_challenge ?? "";
      expect(page.origin === "https://accounts.google.com", `page origin: ${page.origin}`);
      expect(query.client_id === CLIENT_ID, `client_id: ${query.client_id}`);
      expect(query.scope === GOOGLE_MCP_SCOPES[SERVER_URL], `scope: ${query.scope}`);
      expect(query.access_type === "offline" && query.prompt === "consent", "no refresh token asked");
      expect(query.redirect_uri === REDIRECT_URL, `redirect_uri: ${query.redirect_uri}`);
      expect(oauth.signInApp(SERVER_URL) === null, "The built-in app shows as a sign-in app of the user.");
      expect(records.get(SERVER_URL)?.tokens === undefined, "Tokens were written before the sign-in completed.");
      expect(oauth.receiveAuthorizationCode(query.state ?? "", CODE), "No sign-in waited for the state.");
      await runCauseEffect(attempt.complete());
      return `client_id, scope, offline and S256 on ${page.origin}`;
    });

    await check("The code exchange goes through Signal with the secret, and the tokens stay here", async () => {
      const call = googleCalls.find((entry) => entry.grant_type === "authorization_code");
      expect(call !== undefined, "Google got no code exchange.");
      expect(call.client_secret === CLIENT_SECRET, "Google did not get the secret.");
      expect(call.redirect_uri === REDIRECT_URL, `redirect_uri: ${call.redirect_uri}`);
      const verifier = call.code_verifier ?? "";
      expect(createHash("sha256").update(verifier).digest("base64url") === challenge, "The verifier does not match.");
      expect(oauth.signedIn(SERVER_URL), "The host is not signed in.");
      const stored = records.get(SERVER_URL);
      expect(stored?.tokens?.refresh_token === REFRESH_TOKEN, "No refresh token was stored.");
      expect(stored.app?.clientId === CLIENT_ID && stored.app.clientSecret === undefined, "The stored app is wrong.");
      return "Google got the secret from Signal; the host stored the tokens and the app with no secret";
    });

    await check("A refresh goes through Signal", async () => {
      const stored = records.get(SERVER_URL);
      expect(stored?.tokens !== undefined, "No tokens.");
      const before = stored.tokens.access_token;
      records.set(SERVER_URL, { ...stored, obtainedAt: Date.now() - 3_600_000 });
      const token = await runCauseEffect(oauth.accessToken(SERVER_URL));
      expect(token !== null && token !== before, "The token was not refreshed.");
      expect(
        googleCalls.some((entry) => entry.grant_type === "refresh_token"),
        "Google got no refresh.",
      );
      return "a new access token after a refresh_token request";
    });

    await check("The host gets its daily limit from Signal, and a restarted host gets today's use back", async () => {
      const usage = oauth.googleMcpUsage;
      expect(usage !== undefined, "The host has no Google use counter.");
      expect(usage.dailyUnits === GOOGLE_MCP_FREE_DAILY_UNITS, `limit: ${usage.dailyUnits}`);
      const meter = usage.meter(SERVER_URL, SERVER_URL, true);
      expect(
        meter !== null && Effect.runSync(meter.take(Array(21).fill("list_events"))) === null,
        "The meter refused 21 calls.",
      );
      expireAccessToken(records);
      expect((await runCauseEffect(oauth.accessToken(SERVER_URL))) !== null, "No token after the refresh.");
      const restartedRecords = new Map(records);
      const restarted = oauthWith(restartedRecords, withTicket, []);
      try {
        expect(restarted.googleMcpUsage?.report(SERVER_URL).units === 0, "A new host started with use.");
        expireAccessToken(restartedRecords);
        expect((await runCauseEffect(restarted.accessToken(SERVER_URL))) !== null, "No token after the refresh.");
        const units = restarted.googleMcpUsage?.report(SERVER_URL).units;
        expect(units === 21, `units after the restart: ${units}`);
        return `limit ${usage.dailyUnits}; 21 units sent with a refresh; a new host has 21 after its first refresh`;
      } finally {
        await runCauseEffect(restarted.close());
      }
    });

    await check("A plan limit in the host ticket becomes the host's limit", async () => {
      const planned = new Map(records);
      const host: GoogleHost = {
        prepare: () => Effect.void,
        ticket: async () => ({ ticket: await hostTicket(5_000), signalUrl }),
      };
      const oauthOnPlan = oauthWith(planned, host, []);
      try {
        expireAccessToken(planned);
        expect((await runCauseEffect(oauthOnPlan.accessToken(SERVER_URL))) !== null, "No token after the refresh.");
        const limit = oauthOnPlan.googleMcpUsage?.dailyUnits;
        expect(limit === 5_000, `limit: ${limit}`);
        return "the ticket said 5000 and the host limit is 5000";
      } finally {
        await runCauseEffect(oauthOnPlan.close());
      }
    });

    await check(
      "Signal refuses a token when use grows past the limit of the ticket, from April 2027 only",
      async () => {
        const calls = googleCalls.length;
        const day = googleMcpDay(new Date());
        const charged = googleAppsTierChanged(day.slice(0, 7));
        const post = async (account: string, limit: number, units: number) =>
          fetch(`http://127.0.0.1:${signalPort}${GOOGLE_OAUTH_TOKEN_PATH}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${await hostTicket(limit)}` },
            body: JSON.stringify({
              grant: "refresh_token",
              clientId: CLIENT_ID,
              refreshToken: REFRESH_TOKEN,
              usage: { account, day, units },
            }),
          });
        const grows = "0123456789abcdef0123456789abcdef";
        const atLimit = await post(grows, 20, 20);
        expect(atLimit.status === 200, `status at the limit: ${atLimit.status}`);
        const over = await post(grows, 20, 21);
        const overCode = over.ok ? null : (await over.json()).code;
        expect(
          charged ? over.status === 429 && overCode === "daily_limit" : over.status === 200,
          `over the limit on ${day}: ${over.status} ${overCode}`,
        );
        expect(over.headers.get(GOOGLE_MCP_DAILY_UNITS_HEADER) === "20", "No limit header.");
        expect(over.headers.get(GOOGLE_MCP_UNITS_TODAY_HEADER) === "21", "No units header.");
        const same = await post(grows, 20, 21);
        expect(same.status === 200, `the same count again: ${same.status}`);
        const lowered = "fedcba9876543210fedcba9876543210";
        const before = await post(lowered, 5_000, 400);
        const after = await post(lowered, 20, 400);
        expect(before.status === 200 && after.status === 200, `lowered limit: ${before.status}, ${after.status}`);
        expect(after.headers.get(GOOGLE_MCP_DAILY_UNITS_HEADER) === "20", "The lowered limit was not sent.");
        const reached = charged ? 4 : 5;
        expect(
          googleCalls.length === calls + reached,
          `Google got ${googleCalls.length - calls} requests, not ${reached}.`,
        );
        return `on ${day}: 20 of 20 passed; 21 of 20 got ${over.status}${overCode ? ` ${overCode}` : ""} with both headers; 21 again passed; 400 units passed after the limit went from 5000 to 20, with limit 20 in the answer`;
      },
    );

    await check("Signal refuses a use report with an address or an extra key", async () => {
      const calls = googleCalls.length;
      const day = googleMcpDay(new Date());
      const statuses: number[] = [];
      for (const usage of [
        { account: "someone@gmail.com", day, units: 1 },
        { account: "0123456789abcdef0123456789abcdef", day, units: 1, email: "someone@gmail.com" },
        { account: "0123456789abcdef0123456789abcdef", day, units: -1 },
      ]) {
        const answer = await fetch(`http://127.0.0.1:${signalPort}${GOOGLE_OAUTH_TOKEN_PATH}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await hostTicket()}` },
          body: JSON.stringify({ grant: "refresh_token", clientId: CLIENT_ID, refreshToken: REFRESH_TOKEN, usage }),
        });
        statuses.push(answer.status);
      }
      expect(
        statuses.every((status) => status === 400),
        `statuses: ${statuses.join(", ")}`,
      );
      expect(googleCalls.length === calls, "Google got a request.");
      return "400 for an address, an extra key and a negative count; Google got no request";
    });

    await check(
      "Signal refuses a token when the month count is past the free calls and the paid calls of the receipt, from April 2027 on its own clock",
      async () => {
        const calls = googleCalls.length;
        const month = googleAppsMonth(new Date());
        const charged = googleAppsTierChanged(month);
        const refusal = charged ? "429 monthly_limit" : "200";
        const post = async (apps: unknown) =>
          fetch(`http://127.0.0.1:${signalPort}${GOOGLE_OAUTH_TOKEN_PATH}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${await hostTicket()}` },
            body: JSON.stringify({ grant: "refresh_token", clientId: CLIENT_ID, refreshToken: REFRESH_TOKEN, apps }),
          });
        const outcome = async (apps: unknown) => {
          const answer = await post(apps);
          const body = answer.ok ? null : await answer.json();
          return `${answer.status}${body ? ` ${body.code}` : ""}`;
        };
        const paidTwo = await appsReceipt({ paid: 2 });
        const results = {
          earlierMonth: await outcome({ month: "2027-03", calls: 100_000 }),
          free: await outcome({ month, calls: 5000 }),
          overFree: await outcome({ month, calls: 5001 }),
          paid: await outcome({ month, calls: 5100, receipt: paidTwo }),
          overPaid: await outcome({ month, calls: 5101, receipt: paidTwo }),
          otherHost: await outcome({ month, calls: 5100, receipt: await appsReceipt({ hid: "host-other", paid: 2 }) }),
          otherMonth: await outcome({ month, calls: 5100, receipt: await appsReceipt({ month: "2020-01", paid: 2 }) }),
          ticketAudience: await outcome({
            month,
            calls: 5100,
            receipt: await appsReceipt({ paid: 2 }, { audience: REMOTE_TICKET_AUDIENCE }),
          }),
          expired: await outcome({ month, calls: 5100, receipt: await appsReceipt({ paid: 2 }, { expiresIn: -60 }) }),
          badMonth: await outcome({ month: "2026-13", calls: 1 }),
          extraKey: await outcome({ month, calls: 1, account: "someone@gmail.com" }),
        };
        const expected = {
          earlierMonth: refusal,
          free: "200",
          overFree: refusal,
          paid: "200",
          overPaid: refusal,
          otherHost: refusal,
          otherMonth: refusal,
          ticketAudience: refusal,
          expired: refusal,
          badMonth: "400 invalid_request",
          extraKey: "400 invalid_request",
        };
        expect(JSON.stringify(results) === JSON.stringify(expected), `results: ${JSON.stringify(results)}`);
        const reached = Object.values(expected).filter((answer) => answer === "200").length;
        expect(
          googleCalls.length === calls + reached,
          `Google got ${googleCalls.length - calls} requests, not ${reached}.`,
        );
        return `${month}: ${JSON.stringify(results)}`;
      },
    );

    await check("The host sends the month count and the receipt, and a refusal gets the monthly sentence", async () => {
      const month = googleAppsMonth(new Date());
      const charged = googleAppsTierChanged(month);
      const refresh = async (report: ReturnType<GoogleAppsMeter["report"]>) => {
        const pages: string[] = [];
        const metered = oauthWith(new Map(), withTicket, pages);
        try {
          metered.googleMcpUsage?.useAppsMeter(appsMeter(report));
          const { attempt, page } = await openPage(metered, pages);
          expect(metered.receiveAuthorizationCode(page.searchParams.get("state") ?? "", CODE), "No sign-in waited.");
          return await runCauseEffect(attempt.complete()).then(
            () => "token",
            (error: unknown) => (error instanceof Error ? error.message : String(error)),
          );
        } finally {
          await runCauseEffect(metered.close());
        }
      };
      const calls = googleCalls.length;
      const paid = await refresh({ month, calls: 5050, receipt: await appsReceipt({ paid: 1 }) });
      expect(paid === "token", `with a receipt: ${paid}`);
      expect(googleCalls.length === calls + 1, "Google got no code exchange with a receipt.");
      const refused = await refresh({ month, calls: 5001 });
      expect(
        charged ? refused.includes(sourceText("error.backend.googleAppsMonthlyLimit")) : refused === "token",
        `over the free calls in ${month}: ${refused}`,
      );
      expect(
        googleCalls.length === calls + (charged ? 1 : 2),
        "Google got a code exchange over the free calls, or none in a free month.",
      );
      return `${month}: 5050 calls with 1 paid credit: ${paid}; 5001 calls with no receipt: ${refused}`;
    });

    await check("A Signal that does not know the use report still gives tokens", async () => {
      const bodies: string[] = [];
      const old = await startOldSignal(oldSignalPort, bodies);
      const host: GoogleHost = {
        prepare: () => Effect.void,
        ticket: async () => ({ ticket: await hostTicket(), signalUrl: `ws://127.0.0.1:${oldSignalPort}/v1/signal` }),
      };
      const oldRecords = new Map(records);
      const oauthOnOld = oauthWith(oldRecords, host, []);
      try {
        expireAccessToken(oldRecords);
        expect((await runCauseEffect(oauthOnOld.accessToken(SERVER_URL))) !== null, "No token after the refresh.");
        expect(bodies.length === 2, `requests: ${bodies.length}`);
        expect(bodies[0]?.includes('"usage"') === true && bodies[1]?.includes('"usage"') === false, "Bad order.");
        expect(bodies[1]?.includes('"apps"') === false, "The retry still sent the month count.");
        return "the first request with use got 400 invalid_request; the second without it got a token";
      } finally {
        await runCauseEffect(oauthOnOld.close());
        old.close();
      }
    });

    await check("Removing the sign-in app keeps a sign-in that uses the OpenBot app", async () => {
      const removed = await runCauseEffect(oauth.removeSignInApp(SERVER_URL));
      expect(!removed, "removeSignInApp removed the OpenBot app.");
      expect(oauth.signedIn(SERVER_URL), "The sign-in was dropped.");
      return "removeSignInApp answered false and the tokens stayed";
    });

    await check("No Signal log line holds the secret, the code or a token", async () => {
      const tokens = records.get(SERVER_URL)?.tokens;
      const values = [CLIENT_SECRET, CODE, REFRESH_TOKEN, tokens?.access_token ?? CODE];
      const leaked = serviceOutput.filter((line) => values.some((value) => line.includes(value)));
      expect(leaked.length === 0, `${leaked.length} log chunks hold a value.`);
      return `${serviceOutput.length} log chunks checked`;
    });
  } finally {
    await runCauseEffect(oauth.close());
  }

  await check("An older scope on file for the OpenBot app is replaced with the current scope", async () => {
    const older = new Map<string, McpOAuthRecord>([
      [SERVER_URL, { app: { clientId: CLIENT_ID, scope: "https://www.googleapis.com/auth/calendar.events.readonly" } }],
    ]);
    const pages: string[] = [];
    const oauth = oauthWith(older, withTicket, pages);
    try {
      const { attempt, page } = await openPage(oauth, pages);
      attempt.abandon();
      const scope = page.searchParams.get("scope");
      expect(scope === GOOGLE_MCP_SCOPES[SERVER_URL], `scope: ${scope}`);
      expect(scope.split(" ").includes("https://www.googleapis.com/auth/calendar.events"), "No write scope.");
      return `the page asks for ${scope}`;
    } finally {
      await runCauseEffect(oauth.close());
    }
  });

  await check("An OpenBot app of an earlier client on file gets the current client", async () => {
    const stale = new Map<string, McpOAuthRecord>([
      [SERVER_URL, { app: { clientId: "111111111111-earlier.apps.googleusercontent.com", scope: "x" } }],
    ]);
    const pages: string[] = [];
    const oauth = oauthWith(stale, withTicket, pages);
    try {
      const { attempt, page } = await openPage(oauth, pages);
      attempt.abandon();
      expect(page.searchParams.get("client_id") === CLIENT_ID, `client_id: ${page.searchParams.get("client_id")}`);
      expect(oauth.signInApp(SERVER_URL) === null, "The earlier OpenBot app shows as a sign-in app of the user.");
      return "the page names the current client";
    } finally {
      await runCauseEffect(oauth.close());
    }
  });

  await check("A second account of a Google server signs in with the OpenBot app, on its own entry", async () => {
    const second = `${SERVER_URL}#account-e2e-second`;
    const accounts = new Map<string, McpOAuthRecord>();
    const pages: string[] = [];
    const oauth = oauthWith(accounts, withTicket, pages);
    try {
      const { attempt, page } = await openPage(oauth, pages, second);
      const query = Object.fromEntries(page.searchParams);
      expect(query.client_id === CLIENT_ID, `client_id: ${query.client_id}`);
      expect(query.scope === GOOGLE_MCP_SCOPES[SERVER_URL], `scope: ${query.scope}`);
      expect(oauth.signInApp(second) === null, "The built-in app shows as a sign-in app of the user.");
      expect(oauth.receiveAuthorizationCode(query.state ?? "", CODE), "No sign-in waited for the state.");
      await runCauseEffect(attempt.complete());
      expect(oauth.signedIn(second), "The second account is not signed in.");
      expect(!oauth.signedIn(SERVER_URL), "The sign-in of the second account signed in the first one.");
      expect(accounts.get(second)?.tokens?.refresh_token === REFRESH_TOKEN, "The second account has no tokens.");
      return "the OpenBot client and scope for the #account- row; tokens on its own entry only";
    } finally {
      await runCauseEffect(oauth.close());
    }
  });

  await check("A host with no OpenBot account gets the account sentence before any page opens", async () => {
    const pages: string[] = [];
    const needsAccount = sourceText("error.backend.googleSignInNeedsAccount");
    const oauth = oauthWith(
      new Map(),
      {
        prepare: () => Effect.fail(new Error(needsAccount)),
        ticket: async () => null,
      },
      pages,
    );
    try {
      const attempt = oauth.signIn(SERVER_URL);
      expect(attempt !== null, "No sign-in.");
      const failure = await runCauseEffect(attempt.begin()).then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
      attempt.abandon();
      expect(failure?.includes(needsAccount) === true, `error: ${failure}`);
      expect(!attempt.registrationUnsupported(), "The sign-in fell back to app registration.");
      expect(pages.length === 0, `${pages.length} pages opened.`);
      return failure;
    } finally {
      await runCauseEffect(oauth.close());
    }
  });

  await check("A host that is set up during the sign-in opens Google's page after the setup", async () => {
    const pages: string[] = [];
    let setUp = false;
    const oauth = oauthWith(
      new Map(),
      {
        prepare: () =>
          Effect.promise(() => Promise.resolve()).pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                setUp = true;
              }),
            ),
          ),
        ticket: async () => (setUp ? { ticket: await hostTicket(), signalUrl } : null),
      },
      pages,
    );
    try {
      const { attempt, page } = await openPage(oauth, pages);
      attempt.abandon();
      expect(setUp, "The page opened before the host was set up.");
      expect(page.searchParams.get("client_id") === CLIENT_ID, "The page does not name the OpenBot app.");
      return "the setup ran, then the OpenBot app page opened";
    } finally {
      await runCauseEffect(oauth.close());
    }
  });

  await check("A Signal refusal gets the unavailable sentence", async () => {
    const pages: string[] = [];
    const calls = googleCalls.length;
    const unknown = oauthWith(new Map(), withTicket, pages, "222222222222-unknown.apps.googleusercontent.com");
    try {
      const { attempt, page } = await openPage(unknown, pages);
      expect(unknown.receiveAuthorizationCode(page.searchParams.get("state") ?? "", CODE), "No sign-in waited.");
      const failure = await runCauseEffect(attempt.complete()).then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
      expect(failure?.includes(sourceText("error.backend.googleSignInUnavailable")) === true, `error: ${failure}`);
      expect(googleCalls.length === calls, "Google got a request.");
      return failure;
    } finally {
      await runCauseEffect(unknown.close());
    }
  });

  await check("A sign-in app that the user saved wins over the OpenBot app", async () => {
    const saved = new Map<string, McpOAuthRecord>([
      [SERVER_URL, { app: { clientId: "999999999999-own.apps.googleusercontent.com", clientSecret: "own-secret" } }],
    ]);
    const pages: string[] = [];
    const own = oauthWith(saved, withTicket, pages);
    try {
      const { attempt, page } = await openPage(own, pages);
      attempt.abandon();
      expect(page.searchParams.get("client_id") === "999999999999-own.apps.googleusercontent.com", "Wrong client.");
      expect(own.signInApp(SERVER_URL)?.clientId.startsWith("999999999999") === true, "The saved app is hidden.");
      return "the page names the saved client";
    } finally {
      await runCauseEffect(own.close());
    }
  });

  await check("A host with no ticket gets the account sentence", async () => {
    const pages: string[] = [];
    const calls = googleCalls.length;
    const none = oauthWith(new Map(), { prepare: () => Effect.void, ticket: async () => null }, pages);
    try {
      const { attempt, page } = await openPage(none, pages);
      expect(none.receiveAuthorizationCode(page.searchParams.get("state") ?? "", CODE), "No sign-in waited.");
      const failure = await runCauseEffect(attempt.complete()).then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
      expect(failure?.includes(sourceText("error.backend.googleSignInNeedsAccount")) === true, `error: ${failure}`);
      expect(googleCalls.length === calls, "Google got a request.");
      return failure;
    } finally {
      await runCauseEffect(none.close());
    }
  });
} catch (error) {
  checks.push({
    name: "Signal starts",
    passed: false,
    evidence: error instanceof Error ? error.message : String(error),
  });
} finally {
  child.kill("SIGTERM");
  google.close();
}

mkdirSync(OUT, { recursive: true });
const failed = checks.filter((item) => !item.passed);
const report = { checks, passed: checks.length - failed.length, failed: failed.length };
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(failed.length === 0 ? 0 : 1);
