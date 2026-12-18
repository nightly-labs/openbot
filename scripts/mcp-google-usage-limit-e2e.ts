import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { GoogleAppsStopEvent } from "@openbot/contracts/google-apps-stop-events";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { GOOGLE_MCP_FREE_DAILY_UNITS } from "@openbot/contracts/signal-protocol/google-oauth";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type GoogleAppsRefusal, GoogleMcpUsage } from "../src/backend/google-mcp-usage";
import type { McpOAuthAuthority } from "../src/backend/mcp-oauth-provider";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUTPUT = resolve(import.meta.dirname, "../.openbot-build/mcp-google-usage-limit-e2e");
const GMAIL = "https://gmailmcp.googleapis.com/mcp/v1";
const SHARED_ROW = `${GMAIL}#account-shared`;
const OWN_ROW = `${GMAIL}#account-own`;
const REFUND_ROW = `${GMAIL}#account-refund`;
const HEADER_ROW = `${GMAIL}#account-header`;
const DROPPED_ROW = `${GMAIL}#account-dropped`;
const FAILED_ROW = `${GMAIL}#account-failed`;
const GOOGLE_QUOTA_TEXT =
  "Quota exceeded for quota metric 'Daily Free Requests' and limit 'Requests per day' of service 'gmailmcp.googleapis.com' for consumer 'project_number:100000000001'.";
const DAILY_LIMIT = sourceText("error.backend.googleMcpDailyLimit", { service: "Gmail" });
const GOOGLE_LIMITED = sourceText("error.backend.googleMcpLimited", { service: "Gmail" });

interface Step {
  name: string;
  evidence: string;
}

interface FakeGoogleState {
  toolCalls: string[];
  exhausted: boolean;
  dropsToolCalls: boolean;
  failsToolCalls: boolean;
}

type FakeResult =
  | {
      protocolVersion: string;
      capabilities: { tools: Record<string, never> };
      serverInfo: { name: string; version: string };
    }
  | { content: Array<{ type: "text"; text: string }> }
  | { tools: never[] }
  | Record<string, never>;

interface JsonRpcAnswer {
  jsonrpc: "2.0";
  id: string | number | null;
  result: FakeResult;
}

const upstream: FakeGoogleState = { toolCalls: [], exhausted: false, dropsToolCalls: false, failsToolCalls: false };

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function answer(message: DynamicRecord): JsonRpcAnswer {
  const { method } = message;
  const id = typeof message.id === "string" || typeof message.id === "number" ? message.id : null;
  const params = isDynamicRecord(message.params) ? message.params : {};
  if (method === "initialize")
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: String(params.protocolVersion),
        capabilities: { tools: {} },
        serverInfo: { name: "fake-gmail", version: "1" },
      },
    };
  if (method === "tools/call") {
    upstream.toolCalls.push(String(params.name));
    return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `done ${String(params.name)}` }] } };
  }
  return { jsonrpc: "2.0", id, result: method === "tools/list" ? { tools: [] } : {} };
}

function startFakeGoogle(): Promise<Server> {
  const server = createServer(async (request, response) => {
    if (request.method !== "POST") {
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    const parsed = JSON.parse(await readBody(request));
    const messages = (Array.isArray(parsed) ? parsed : [parsed]).filter(isDynamicRecord);
    if (upstream.failsToolCalls && messages.some((message) => message.method === "tools/call")) {
      upstream.toolCalls.push("failed");
      response.writeHead(500, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: 500, message: "Internal error", status: "INTERNAL" } }));
      return;
    }
    if (upstream.dropsToolCalls && messages.some((message) => message.method === "tools/call")) {
      request.socket.destroy();
      return;
    }
    if (upstream.exhausted && messages.some((message) => message.method === "tools/call")) {
      response.writeHead(429, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: 429, message: GOOGLE_QUOTA_TEXT, status: "RESOURCE_EXHAUSTED" } }));
      return;
    }
    const answers = messages.filter((message) => "id" in message).map(answer);
    if (answers.length === 0) {
      response.writeHead(202);
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(Array.isArray(parsed) ? answers : answers[0]));
  });
  return new Promise((resolveServer) => server.listen(0, "127.0.0.1", () => resolveServer(server)));
}

function httpRow(name: string, url: string): McpServerConfig {
  return {
    id: "",
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers: [],
  };
}

const googleUsage = new GoogleMcpUsage(() => new Date("2027-04-09T12:00:00Z"));

const tokenReads: string[] = [];
const oauth: McpOAuthAuthority = {
  googleMcpUsage: googleUsage,
  accessToken: (url) => {
    tokenReads.push(url);
    return Effect.succeed("ya29.e2e-access");
  },
  refreshAccessToken: () => Effect.succeed(null),
  endRefusedSignIn: () => Effect.succeed(false),
  recordScopeRefusal: () => Effect.void,
  signIn: () => null,
  cancelSignIn: () => false,
  signInLink: () => null,
  receiveSignInAddress: () => "ended",
  finishSignInAddress: () => Effect.succeed("ended"),
  signedIn: () => true,
  needsSignIn: () => false,
  hasSignIn: () => true,
  signInOffer: () => Effect.succeed("none"),
  signOut: () => Effect.void,
  forget: () => Effect.void,
  redirectUrl: "http://127.0.0.1:28417/mcp-auth",
  signInAppRedirectUrl: () => "http://127.0.0.1:28417/mcp-auth",
  signInApp: (url) => (url === OWN_ROW ? { clientId: "own-client", secretSaved: true, scope: "" } : null),
  saveSignInApp: () => Effect.succeed(false),
  removeSignInApp: () => Effect.succeed(false),
};

function asTransport(inner: {
  start(): Promise<void>;
  send: Transport["send"];
  close(): Promise<void>;
  onclose?: (() => void) | undefined;
  onerror?: ((error: Error) => void) | undefined;
  onmessage?: Transport["onmessage"] | undefined;
  setProtocolVersion?: ((version: string) => void) | undefined;
}): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message, extra) => transport.onmessage?.(message, extra);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion?.(version),
  };
  return transport;
}

function toolText(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const content = Array.isArray(result.content) ? result.content : [];
  return content.map((part) => (isDynamicRecord(part) && typeof part.text === "string" ? part.text : "")).join("");
}

const fakeGoogle = await startFakeGoogle();
const address = fakeGoogle.address();
assert.ok(address && typeof address === "object");
const fakeBase = `http://127.0.0.1:${address.port}`;

const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname !== "gmailmcp.googleapis.com") return realFetch(input, init);
    const moved = new URL(`${url.pathname}${url.search}`, fakeBase);
    return realFetch(input instanceof Request ? new Request(moved, input) : moved, init);
  },
  { preconnect: realFetch.preconnect },
);

const folder = await mkdtemp(join(tmpdir(), "openbot-mcp-google-usage-"));
const database = new OpenBotDatabase(folder);
const steps: Step[] = [];
const failures: string[] = [];
const clients: Client[] = [];
let gateway: McpGateway | undefined;
const E2E_AGENT_ID = "agent-google-apps-e2e";
const appsStops: Array<[string, GoogleAppsStopEvent]> = [];

async function step(name: string, run: () => Promise<string>) {
  try {
    steps.push({ name, evidence: await run() });
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  }
}

try {
  await runCauseEffect(database.initialize());
  const store = new McpServerStore(
    database,
    createOpenBotLogger("mcp-server-store", () => undefined),
  );
  const opened = new McpGateway({
    servers: store,
    credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth },
    computerUseMcpServer: () => null,
    logger: createOpenBotLogger("mcp-gateway", () => undefined),
    agents: () => [{ id: E2E_AGENT_ID, name: "Google apps e2e" }],
    hooks: {
      emitError: () => undefined,
      refreshAllAgentRuntimes: () => Effect.void,
      googleAppsStopped: (agentId, stop) => void appsStops.push([agentId, stop]),
    },
  });
  gateway = opened;
  store.save(httpRow("Gmail shared", SHARED_ROW));
  store.save(httpRow("Gmail own", OWN_ROW));
  store.save(httpRow("Gmail refund", REFUND_ROW));
  store.save(httpRow("Gmail dropped", DROPPED_ROW));
  store.save(httpRow("Gmail failed", FAILED_ROW));
  store.save({ ...httpRow("Gmail header", HEADER_ROW), headers: [{ key: "Authorization", value: "Bearer own-e2e" }] });
  const row = (url: string) => {
    const found = store.list().find((candidate) => candidate.url === url);
    assert.ok(found, `the row for ${url} is saved`);
    return found;
  };
  await step("Gmail reads tokens only for accounts the calling agent can use", async () => {
    const allowed = row(OWN_ROW);
    const accounts = await runCauseEffect(opened.accountTokens(GMAIL, (id) => id === allowed.id));
    assert.deepEqual(tokenReads, [OWN_ROW]);
    assert.deepEqual(
      accounts.map((account) => account.name),
      [allowed.name],
    );
    assert.deepEqual(await runCauseEffect(opened.accountTokens(GMAIL, () => false)), []);
    assert.deepEqual(tokenReads, [OWN_ROW]);
    return "One permitted account, then no access. Only the permitted token was read.";
  });
  const connect = async (url: string, agentId: string | null = null) => {
    const endpoint = await runCauseEffect(opened.endpoint(row(url), agentId));
    assert.ok("proxied" in endpoint && endpoint.proxied, "the Google server goes through the sign-in proxy");
    const client = new Client({ name: "provider-e2e", version: "1" }, { capabilities: {} });
    await client.connect(
      asTransport(
        new StreamableHTTPClientTransport(new URL(endpoint.url), {
          requestInit: { headers: { authorization: `Bearer ${endpoint.authorization}` } },
        }),
      ),
    );
    clients.push(client);
    return client;
  };
  const shared = await connect(SHARED_ROW);
  const own = await connect(OWN_ROW);
  const searchesInLimit = GOOGLE_MCP_FREE_DAILY_UNITS / 10;

  await step("with the OpenBot sign-in app, Gmail searches reach Google up to the daily limit", async () => {
    for (let index = 0; index < searchesInLimit; index += 1) {
      const result = await shared.callTool({ name: "search_threads", arguments: { query: `from:e2e ${index}` } });
      assert.notEqual(result.isError, true, `search ${index + 1} is not refused`);
      assert.equal(toolText(result), "done search_threads");
    }
    assert.equal(upstream.toolCalls.length, searchesInLimit);
    return `${searchesInLimit} searches of 10 units reached Google`;
  });

  await step("the next Gmail call gets the plain daily limit message and does not reach Google", async () => {
    const search = await shared.callTool({ name: "search_threads", arguments: { query: "one more" } });
    const labels = await shared.callTool({ name: "list_labels", arguments: {} });
    for (const result of [search, labels]) {
      assert.equal(result.isError, true);
      assert.equal(toolText(result), DAILY_LIMIT);
    }
    assert.equal(upstream.toolCalls.length, searchesInLimit, "Google got no call over the limit");
    return DAILY_LIMIT;
  });

  await step("the OpenBot tool path refuses the same account over the limit", async () => {
    const outcome = await runCauseEffect(opened.callTool(row(SHARED_ROW), "list_labels", {}));
    assert.deepEqual(outcome, { error: DAILY_LIMIT });
    assert.equal(upstream.toolCalls.length, searchesInLimit);
    return JSON.stringify(outcome);
  });

  await step("an account with its own sign-in app has no OpenBot limit", async () => {
    const before = upstream.toolCalls.length;
    for (let index = 0; index <= searchesInLimit; index += 1) {
      const result = await own.callTool({ name: "search_threads", arguments: { query: `own ${index}` } });
      assert.notEqual(result.isError, true, `own search ${index + 1} is not refused`);
    }
    assert.equal(upstream.toolCalls.length - before, searchesInLimit + 1);
    return `${searchesInLimit + 1} searches reached Google`;
  });

  await step("a Google quota refusal becomes the plain message for the provider", async () => {
    upstream.exhausted = true;
    const result = await own.callTool({ name: "get_thread", arguments: { threadId: "t-1" } });
    const text = toolText(result);
    assert.equal(result.isError, true);
    assert.equal(text, GOOGLE_LIMITED);
    assert.ok(!text.includes("Quota exceeded") && !text.includes("project_number"), "no Google detail is shown");
    return text;
  });

  await step("a Google quota refusal becomes the plain message on the OpenBot tool path", async () => {
    const outcome = await runCauseEffect(opened.callTool(row(OWN_ROW), "get_thread", { threadId: "t-1" }));
    assert.deepEqual(outcome, { error: GOOGLE_LIMITED });
    upstream.exhausted = false;
    return JSON.stringify(outcome);
  });

  await step(
    "a Google row with its own Authorization header has no OpenBot limit on the OpenBot tool path",
    async () => {
      const before = upstream.toolCalls.length;
      for (let index = 0; index <= searchesInLimit; index += 1) {
        const outcome = await runCauseEffect(
          opened.callTool(row(HEADER_ROW), "search_threads", { query: `header ${index}` }),
        );
        assert.ok(!("error" in outcome), `header search ${index + 1}: ${JSON.stringify(outcome)}`);
      }
      assert.equal(upstream.toolCalls.length - before, searchesInLimit + 1);
      return `${searchesInLimit + 1} searches reached Google`;
    },
  );

  await step("calls that Google refuses do not use the OpenBot limit", async () => {
    const refund = await connect(REFUND_ROW);
    upstream.exhausted = true;
    for (let index = 0; index <= searchesInLimit; index += 1) {
      const result = await refund.callTool({ name: "search_threads", arguments: { query: `refused ${index}` } });
      assert.equal(toolText(result), GOOGLE_LIMITED, `refused search ${index + 1}`);
    }
    const direct = await runCauseEffect(opened.callTool(row(REFUND_ROW), "search_threads", { query: "direct" }));
    assert.deepEqual(direct, { error: GOOGLE_LIMITED });
    upstream.exhausted = false;
    const after = await refund.callTool({ name: "search_threads", arguments: { query: "after" } });
    assert.notEqual(after.isError, true, "the search after Google's limit is not refused");
    return `${searchesInLimit + 1} searches and one OpenBot tool call refused by Google all got the Google message; the next search passed`;
  });

  await step("OpenBot tool calls that fail before Google answers do not use the OpenBot limit", async () => {
    upstream.dropsToolCalls = true;
    for (let index = 0; index <= searchesInLimit; index += 1) {
      const outcome = await runCauseEffect(
        opened.callTool(row(DROPPED_ROW), "search_threads", { query: `drop ${index}` }),
      );
      assert.ok(
        "error" in outcome && outcome.error !== DAILY_LIMIT,
        `dropped search ${index + 1}: ${JSON.stringify(outcome)}`,
      );
    }
    upstream.dropsToolCalls = false;
    const after = await runCauseEffect(opened.callTool(row(DROPPED_ROW), "search_threads", { query: "after drop" }));
    assert.ok(!("error" in after), `the search after the drops: ${JSON.stringify(after)}`);
    return `${searchesInLimit + 1} dropped calls got a connection error, not the limit; the next call passed`;
  });

  await step("OpenBot tool calls that Google answers with an error still use the OpenBot limit", async () => {
    upstream.failsToolCalls = true;
    const before = upstream.toolCalls.length;
    for (let index = 0; index < searchesInLimit; index += 1) {
      const outcome = await runCauseEffect(
        opened.callTool(row(FAILED_ROW), "search_threads", { query: `fail ${index}` }),
      );
      assert.ok(
        "error" in outcome && outcome.error !== DAILY_LIMIT,
        `failed search ${index + 1}: ${JSON.stringify(outcome)}`,
      );
    }
    const over = await runCauseEffect(opened.callTool(row(FAILED_ROW), "search_threads", { query: "fail over" }));
    upstream.failsToolCalls = false;
    assert.deepEqual(over, { error: DAILY_LIMIT });
    assert.equal(upstream.toolCalls.length - before, searchesInLimit, "the call over the limit did not reach Google");
    return `${searchesInLimit} calls answered with HTTP 500 used the limit; the next call got the limit message`;
  });

  await step("before April 2027 the daily meter also stops calls over the limit", async () => {
    const usage = new GoogleMcpUsage(() => new Date("2026-12-09T12:00:00Z"));
    const meter = usage.meter(SHARED_ROW, SHARED_ROW, true);
    assert.ok(meter);
    assert.equal(Effect.runSync(meter.take(Array(searchesInLimit).fill("search_threads"))), null);
    assert.equal(Effect.runSync(meter.take(["search_threads"]))?.message, DAILY_LIMIT);
    assert.equal(usage.report(SHARED_ROW).units, GOOGLE_MCP_FREE_DAILY_UNITS);
    return `${searchesInLimit} searches on 2026-12-09 passed, the next got the limit message, and the meter counted ${GOOGLE_MCP_FREE_DAILY_UNITS} units`;
  });

  await step("the limit starts again on the next day in Pacific time", async () => {
    let now = new Date("2027-04-09T06:59:00Z");
    const usage = new GoogleMcpUsage(() => now);
    const meter = usage.meter(SHARED_ROW, SHARED_ROW, true);
    assert.ok(meter);
    assert.equal(Effect.runSync(meter.take(Array(searchesInLimit).fill("search_threads"))), null);
    assert.equal(Effect.runSync(meter.take(["list_labels"]))?.message, DAILY_LIMIT);
    now = new Date("2027-04-09T07:00:00Z");
    assert.equal(Effect.runSync(meter.take(["search_threads"])), null);
    return "06:59 UTC refused, 07:00 UTC (midnight Pacific daylight time) accepted";
  });

  const appsCalls: Array<[string, number]> = [];
  let appsRefusal: GoogleAppsRefusal | null = null;

  await step(
    "with the monthly Google apps meter, Gmail skips the daily limit and counts a search as 10 calls",
    async () => {
      googleUsage.useAppsMeter({
        take: (app, calls) =>
          Effect.sync(() => {
            if (appsRefusal) return appsRefusal;
            appsCalls.push([app, calls]);
            return null;
          }),
        give: (app, calls) => Effect.sync(() => void appsCalls.push([app, -calls])),
        report: () => ({ month: "2026-12", calls: 0 }),
      });
      const reached = upstream.toolCalls.length;
      const search = await shared.callTool({ name: "search_threads", arguments: { query: "monthly" } });
      const labels = await shared.callTool({ name: "list_labels", arguments: {} });
      assert.notEqual(search.isError, true);
      assert.notEqual(labels.isError, true);
      assert.equal(upstream.toolCalls.length, reached + 2, "both calls reached Google over the daily limit");
      assert.deepEqual(appsCalls, [
        ["gmail", 10],
        ["gmail", 1],
      ]);
      return JSON.stringify(appsCalls);
    },
  );

  await step("each refusal of the Google apps meter becomes its plain message and does not reach Google", async () => {
    const reached = upstream.toolCalls.length;
    const messages: string[] = [];
    for (const [refusal, key] of [
      ["limit", "error.backend.googleAppsLimitReached"],
      ["credits", "error.backend.googleAppsNoCredits"],
      ["unavailable", "error.backend.googleAppsCreditsUnavailable"],
    ] as const) {
      appsRefusal = refusal;
      const expected = sourceText(key, { service: "Gmail" });
      const proxied = await shared.callTool({ name: "list_labels", arguments: {} });
      assert.equal(proxied.isError, true);
      assert.equal(toolText(proxied), expected);
      assert.deepEqual(await runCauseEffect(opened.callTool(row(SHARED_ROW), "list_labels", {})), { error: expected });
      messages.push(expected);
    }
    appsRefusal = null;
    assert.equal(upstream.toolCalls.length, reached, "Google got no refused call");
    return messages.join(" | ");
  });

  await step("an agent's limit or credits refusal reports one Google apps stop for the chat card", async () => {
    const agentClient = await connect(SHARED_ROW, E2E_AGENT_ID);
    appsStops.length = 0;
    for (const refusal of ["limit", "credits", "unavailable"] as const) {
      appsRefusal = refusal;
      const proxied = await agentClient.callTool({ name: "list_labels", arguments: {} });
      assert.equal(proxied.isError, true);
      await runCauseEffect(opened.callTool(row(SHARED_ROW), "list_labels", {}, E2E_AGENT_ID));
      await runCauseEffect(opened.callTool(row(SHARED_ROW), "list_labels", {}));
    }
    appsRefusal = null;
    const limit = { stop: "limit", app: "gmail" };
    const credits = { stop: "credits", app: "gmail" };
    assert.deepEqual(appsStops, [
      [E2E_AGENT_ID, limit],
      [E2E_AGENT_ID, limit],
      [E2E_AGENT_ID, credits],
      [E2E_AGENT_ID, credits],
    ]);
    return JSON.stringify(appsStops);
  });

  await step("an MCP server that is not from Google has no meter", async () => {
    const usage = new GoogleMcpUsage();
    assert.equal(usage.meter("https://mcp.example.com/mcp", "a", true), null);
    assert.equal(usage.meter("https://gmailmcp.googleapis.com.example.com/mcp/v1", "a", true), null);
    return "no meter for other servers";
  });
} catch (error) {
  failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  for (const client of clients) await client.close().catch(() => undefined);
  if (gateway) await runCauseEffect(gateway.close());
  database.close();
  fakeGoogle.close();
  globalThis.fetch = realFetch;
  await rm(folder, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  await writeFile(
    join(OUTPUT, "report.json"),
    `${JSON.stringify({ passed: failures.length === 0, steps, failures, googleToolCalls: upstream.toolCalls.length }, null, 2)}\n`,
  );
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write(`PASS ${steps.length} steps. Report: ${join(OUTPUT, "report.json")}\n`);
