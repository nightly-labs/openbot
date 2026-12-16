import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GOOGLE_MCP_SCOPES } from "../src/backend/google-mcp-sign-in";
import { McpOAuth, type McpOAuthRecord, mcpOAuthAccountKey } from "../src/backend/mcp-oauth-provider";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { googleSignIn } from "../src/main/google-token-broker";

const OUTPUT = resolve(import.meta.dirname, "../.openbot-build/mcp-google-scope-refusal-e2e");
const GMAIL = "https://gmailmcp.googleapis.com/mcp/v1";
const SETTINGS_SCOPE = "https://www.googleapis.com/auth/gmail.settings.basic";
const MODIFY_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
const APP_SCOPES = new Set((GOOGLE_MCP_SCOPES[GMAIL] ?? "").split(" "));
const ROWS = {
  shared: `${GMAIL}#account-shared`,
  own: `${GMAIL}#account-own`,
  mixed: `${GMAIL}#account-mixed`,
  declined: `${GMAIL}#account-declined`,
  bare: `${GMAIL}#account-bare`,
  stuck: `${GMAIL}#account-stuck`,
  stuckMixed: `${GMAIL}#account-stuck-mixed`,
};
const UNAVAILABLE = sourceText("error.backend.mcpOAuthScopeUnavailable");
const SCOPE_NEEDED = sourceText("error.backend.mcpOAuthScopeNeeded");
const REFUSALS: Record<string, string | null> = {
  create_filter: SETTINGS_SCOPE,
  update_settings: `${MODIFY_SCOPE} ${SETTINGS_SCOPE}`,
  bare_refusal: null,
};

interface Step {
  name: string;
  evidence: string;
}

const toolCalls: string[] = [];

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function answer(message: DynamicRecord) {
  const id = typeof message.id === "string" || typeof message.id === "number" ? message.id : null;
  const params = isDynamicRecord(message.params) ? message.params : {};
  if (message.method === "initialize")
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: String(params.protocolVersion),
        capabilities: { tools: {} },
        serverInfo: { name: "fake-gmail", version: "1" },
      },
    };
  if (message.method === "tools/call")
    return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `done ${String(params.name)}` }] } };
  return { jsonrpc: "2.0", id, result: message.method === "tools/list" ? { tools: [] } : {} };
}

function refusedTool(messages: DynamicRecord[]): string | undefined {
  for (const message of messages) {
    const params = isDynamicRecord(message.params) ? message.params : {};
    const name = String(params.name);
    if (message.method === "tools/call" && Object.hasOwn(REFUSALS, name)) return name;
  }
  return undefined;
}

function refuse(response: ServerResponse, tool: string) {
  const scope = REFUSALS[tool];
  const named = scope ? `, scope="${scope}"` : "";
  response.writeHead(403, {
    "www-authenticate": `Bearer realm="https://accounts.google.com/", error="insufficient_scope"${named}`,
  });
  response.end();
}

function startFakeGmail(): Promise<Server> {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url ?? "/", "http://fake").pathname;
    if (request.method === "GET" && path === "/.well-known/oauth-protected-resource/mcp/v1") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ resource: GMAIL, authorization_servers: ["https://accounts.google.com/"] }));
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    const parsed = JSON.parse(await readBody(request));
    const messages = (Array.isArray(parsed) ? parsed : [parsed]).filter(isDynamicRecord);
    for (const message of messages)
      if (message.method === "tools/call" && isDynamicRecord(message.params))
        toolCalls.push(String(message.params.name));
    const refused = refusedTool(messages);
    if (refused) return refuse(response, refused);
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

function keyOf(url: string): string {
  const key = mcpOAuthAccountKey(url);
  assert.ok(key, `an account key for ${url}`);
  return key;
}

function signedInRecord(name: string, extra: Partial<McpOAuthRecord> = {}): McpOAuthRecord {
  return {
    tokens: {
      access_token: `ya29.e2e-${name}`,
      token_type: "Bearer",
      refresh_token: `1//e2e-${name}`,
      scope: GOOGLE_MCP_SCOPES[GMAIL] ?? "",
    },
    obtainedAt: Date.now(),
    ...extra,
  };
}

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

async function refusalText(client: Client, name: string): Promise<string> {
  try {
    const result = await client.callTool({ name, arguments: {} });
    const content = Array.isArray(result.content) ? result.content : [];
    return content.map((part) => (isDynamicRecord(part) && typeof part.text === "string" ? part.text : "")).join("");
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const fakeGmail = await startFakeGmail();
const address = fakeGmail.address();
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

const records = new Map<string, McpOAuthRecord>([
  [keyOf(ROWS.shared), signedInRecord("shared")],
  [
    keyOf(ROWS.own),
    signedInRecord("own", {
      app: { clientId: "111111111111-own.apps.googleusercontent.com", clientSecret: "own-secret" },
    }),
  ],
  [keyOf(ROWS.mixed), signedInRecord("mixed")],
  [
    keyOf(ROWS.declined),
    signedInRecord("declined", {
      tokens: {
        access_token: "ya29.e2e-declined",
        token_type: "Bearer",
        refresh_token: "1//e2e-declined",
        scope: [...APP_SCOPES].filter((name) => name !== MODIFY_SCOPE).join(" "),
      },
    }),
  ],
  [keyOf(ROWS.bare), signedInRecord("bare")],
  [keyOf(ROWS.stuck), signedInRecord("stuck", { neededScope: SETTINGS_SCOPE })],
  [keyOf(ROWS.stuckMixed), signedInRecord("stuck-mixed", { neededScope: `${MODIFY_SCOPE} ${SETTINGS_SCOPE}` })],
]);
const opened: string[] = [];
const google = googleSignIn({ prepare: () => Effect.void, ticket: async () => null });
assert.ok(google, "the OpenBot Google sign-in app is available");
const oauth = new McpOAuth({
  storage: {
    read: (key) => records.get(key) ?? null,
    write: (key, record) => Effect.sync(() => void records.set(key, record)),
    clear: (key) => Effect.sync(() => void records.delete(key)),
  },
  openExternal: async (url) => void opened.push(url),
  redirectUrl: "http://127.0.0.1:28417/mcp-auth",
  googleSignIn: google,
});

const folder = await mkdtemp(join(tmpdir(), "openbot-mcp-google-scope-"));
const database = new OpenBotDatabase(folder);
const steps: Step[] = [];
const failures: string[] = [];
const clients: Client[] = [];
let gateway: McpGateway | undefined;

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
  const created = new McpGateway({
    servers: store,
    credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth },
    computerUseMcpServer: () => null,
    logger: createOpenBotLogger("mcp-gateway", () => undefined),
    agents: () => [],
    hooks: { emitError: () => undefined, refreshAllAgentRuntimes: () => Effect.void },
  });
  gateway = created;
  for (const [name, url] of Object.entries(ROWS)) store.save(httpRow(`Gmail ${name}`, url));
  const row = (url: string) => {
    const found = store.list().find((candidate) => candidate.url === url);
    assert.ok(found, `the row for ${url} is saved`);
    return found;
  };
  const connect = async (url: string) => {
    const endpoint = await runCauseEffect(created.endpoint(row(url), null));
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

  await step("the provider path keeps the OpenBot Google sign-in when Gmail asks for a settings scope", async () => {
    const client = await connect(ROWS.shared);
    const text = await refusalText(client, "create_filter");
    assert.ok(text.includes(UNAVAILABLE), `the refusal text: ${text}`);
    assert.equal(records.get(keyOf(ROWS.shared))?.neededScope, undefined, "no scope was stored");
    assert.equal(oauth.needsSignIn(ROWS.shared), false);
    assert.equal(oauth.signedIn(ROWS.shared), true);
    const labels = await client.callTool({ name: "list_labels", arguments: {} });
    assert.notEqual(labels.isError, true, "the other Gmail tools keep working");
    return text;
  });

  await step("the OpenBot tool path gives the same text and keeps the sign-in", async () => {
    const outcome = await runCauseEffect(created.callTool(row(ROWS.shared), "create_filter", {}));
    assert.deepEqual(outcome, { error: UNAVAILABLE });
    assert.equal(records.get(keyOf(ROWS.shared))?.neededScope, undefined);
    assert.equal(oauth.needsSignIn(ROWS.shared), false);
    return JSON.stringify(outcome);
  });

  await step("an account with its own sign-in app still asks for the new access", async () => {
    const client = await connect(ROWS.own);
    const text = await refusalText(client, "create_filter");
    assert.ok(text.includes(SCOPE_NEEDED), `the refusal text: ${text}`);
    assert.equal(records.get(keyOf(ROWS.own))?.neededScope, SETTINGS_SCOPE);
    assert.equal(oauth.needsSignIn(ROWS.own), true);
    return text;
  });

  await step("a refusal that also names an app scope that the sign-in holds keeps the sign-in", async () => {
    const outcome = await runCauseEffect(created.callTool(row(ROWS.mixed), "update_settings", {}));
    assert.deepEqual(outcome, { error: UNAVAILABLE });
    assert.equal(records.get(keyOf(ROWS.mixed))?.neededScope, undefined);
    assert.equal(oauth.needsSignIn(ROWS.mixed), false);
    return JSON.stringify(outcome);
  });

  await step("a refusal that names an app scope that the user declined asks again for that scope only", async () => {
    const outcome = await runCauseEffect(created.callTool(row(ROWS.declined), "update_settings", {}));
    assert.deepEqual(outcome, { error: SCOPE_NEEDED });
    assert.equal(records.get(keyOf(ROWS.declined))?.neededScope, MODIFY_SCOPE);
    assert.equal(oauth.needsSignIn(ROWS.declined), true);
    return `stored ${records.get(keyOf(ROWS.declined))?.neededScope}`;
  });

  await step("a refusal that names no scope keeps today's new sign-in", async () => {
    const outcome = await runCauseEffect(created.callTool(row(ROWS.bare), "bare_refusal", {}));
    assert.deepEqual(outcome, { error: SCOPE_NEEDED });
    assert.equal(records.get(keyOf(ROWS.bare))?.neededScope, "");
    assert.equal(oauth.needsSignIn(ROWS.bare), true);
    return "stored an empty needed scope";
  });

  await step("an account that an older version left stuck no longer needs a sign-in", async () => {
    assert.equal(records.get(keyOf(ROWS.stuck))?.neededScope, SETTINGS_SCOPE, "the old value is still on file");
    assert.equal(oauth.needsSignIn(ROWS.stuck), false);
    assert.equal(oauth.signedIn(ROWS.stuck), true);
    const attempt = oauth.signIn(ROWS.stuck);
    assert.ok(attempt, "a sign-in can start");
    const started = await runCauseEffect(attempt.begin());
    attempt.abandon();
    assert.equal(started, false, "no Google page opens");
    assert.equal(opened.length, 0);
    const outcome = await runCauseEffect(created.callTool(row(ROWS.stuck), "list_labels", {}));
    assert.ok("result" in outcome, `the tool answers: ${JSON.stringify(outcome)}`);
    return "needsSignIn false, no page, list_labels answered";
  });

  await step("a stuck account with an app scope too asks Google only for the app scopes", async () => {
    assert.equal(oauth.needsSignIn(ROWS.stuckMixed), true);
    const attempt = oauth.signIn(ROWS.stuckMixed);
    assert.ok(attempt, "a sign-in can start");
    const before = opened.length;
    await runCauseEffect(attempt.begin());
    attempt.abandon();
    const page = opened[before];
    assert.ok(page, "a Google page opens");
    const scope = new URL(page).searchParams.get("scope")?.split(" ") ?? [];
    assert.ok(!scope.includes(SETTINGS_SCOPE), `no settings scope: ${scope.join(" ")}`);
    assert.ok(
      scope.every((name) => APP_SCOPES.has(name)),
      `only app scopes: ${scope.join(" ")}`,
    );
    return scope.join(" ");
  });
} catch (error) {
  failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  for (const client of clients) await client.close().catch(() => undefined);
  if (gateway) await runCauseEffect(gateway.close());
  database.close();
  fakeGmail.close();
  globalThis.fetch = realFetch;
  await rm(folder, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  await writeFile(
    join(OUTPUT, "report.json"),
    `${JSON.stringify({ passed: failures.length === 0, steps, failures, toolCalls }, null, 2)}\n`,
  );
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write(`PASS ${steps.length} steps. Report: ${join(OUTPUT, "report.json")}\n`);
