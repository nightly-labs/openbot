import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig, McpTestResult } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { handleMcpServerTool, mcpServersFromGateway, searchSignIns } from "../src/backend/agent/mcp-tools";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord, mcpOAuthRecordSchema } from "../src/backend/mcp-oauth-provider";
import { testMcpServer } from "../src/backend/mcp-probe";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const out = resolve(import.meta.dirname, "../.openbot-build/mcp-sign-in-client-metadata-document-e2e");
const CLIENT_METADATA_URL = "https://openbot.run/oauth/mcp-client.json";
const REDIRECT_URL = "http://127.0.0.1:28417/mcp-auth";
const OTHER_REDIRECT_URL = "http://127.0.0.1:28418/mcp-auth";
const ACCESS_TOKEN = "e2e-access-token";
const REGISTERED_CLIENT = "e2e-registered-client";
const ATLAS_URL = "https://mcp.mongodb.com/";
const ATLAS_ISSUER = "https://authorize.mongodb.com";

const rpcRequest = z.object({ id: z.union([z.number(), z.string()]).optional(), method: z.string() });

interface FakeServer {
  url: string;
  pageClientIds: (string | null)[];
  pageRedirectUris: (string | null)[];
  tokenClientIds: (string | null)[];
  tokenRequestsWithSecret: boolean[];
  registrations: number;
  toolLists: number;
  close: () => Promise<void>;
}

interface Case {
  name: string;
  attempts: { toolCount: number; error: string | null }[];
  pageClientIds: (string | null)[];
  tokenClientIds: (string | null)[];
  tokenRequestsWithSecret: boolean[];
  registrations: number;
  toolLists: number;
  storedClient: { clientId: string; redirectUris: string[] } | null;
  signedIn: boolean;
  afterRestart: { toolCount: number; error: string | null } | null;
  failures: string[];
}

interface TestConnectionCase {
  name: string;
  tests: { place: "here" | "host"; error: string | null }[];
  agentTest: { status: unknown; error: unknown; signInCards: number };
  search: { statuses: unknown[]; signInCards: number };
  pagesOpened: number;
  registrations: number;
  failures: string[];
}

const report: { passed: boolean; cases: (Case | PortChangeCase | TestConnectionCase)[]; failures: string[] } = {
  passed: false,
  cases: [],
  failures: [],
};

async function body(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function json(response: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}): void {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(value));
}

type Refusal = false | "access" | "redirect";

async function fakeServer(registration: boolean, refused: Refusal = false, document = true): Promise<FakeServer> {
  const state: Omit<FakeServer, "url" | "close"> = {
    pageClientIds: [],
    pageRedirectUris: [],
    tokenClientIds: [],
    tokenRequestsWithSecret: [],
    registrations: 0,
    toolLists: 0,
  };
  let base = "";
  const server: Server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url ?? "/", base).pathname;
      if (request.method === "GET" && path === "/.well-known/oauth-protected-resource/mcp")
        return json(response, 200, { resource: `${base}/mcp`, authorization_servers: [base] });
      if (request.method === "GET" && path === "/.well-known/oauth-authorization-server")
        return json(response, 200, {
          issuer: base,
          authorization_endpoint: `${base}/authorize`,
          token_endpoint: `${base}/token`,
          ...(registration ? { registration_endpoint: `${base}/register` } : {}),
          response_types_supported: ["code"],
          code_challenge_methods_supported: ["S256"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          token_endpoint_auth_methods_supported: ["none", "client_secret_post"],
          client_id_metadata_document_supported: document,
        });
      if (request.method === "POST" && path === "/register") {
        state.registrations++;
        if (refused === "redirect")
          return json(response, 400, {
            error: "invalid_redirect_uri",
            error_description: "Redirect URI is not an allowed MCP client",
          });
        if (refused)
          return json(response, 403, {
            error: "access_denied",
            error_description: "Dynamic client registration is disabled",
          });
        const asked = z.object({ redirect_uris: z.array(z.string()) }).parse(JSON.parse(await body(request)));
        return json(response, 201, {
          client_id: REGISTERED_CLIENT,
          token_endpoint_auth_method: "none",
          redirect_uris: asked.redirect_uris,
        });
      }
      if (request.method === "POST" && path === "/token") {
        const form = new URLSearchParams(await body(request));
        state.tokenClientIds.push(form.get("client_id"));
        state.tokenRequestsWithSecret.push(request.headers.authorization !== undefined || form.has("client_secret"));
        if (form.get("code") !== "e2e-grant") return json(response, 400, { error: "invalid_grant" });
        return json(response, 200, {
          access_token: ACCESS_TOKEN,
          refresh_token: "e2e-refresh-token",
          token_type: "Bearer",
          expires_in: 3600,
        });
      }
      if (path !== "/mcp") return json(response, 404, { error: "not found" });
      if (request.headers.authorization !== `Bearer ${ACCESS_TOKEN}`)
        return json(
          response,
          401,
          { error: "unauthorized" },
          { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"` },
        );
      const message = rpcRequest.parse(JSON.parse(await body(request)));
      if (message.id === undefined) {
        response.writeHead(202).end();
        return;
      }
      if (message.method === "initialize")
        return json(response, 200, {
          jsonrpc: "2.0",
          id: message.id,
          result: {
            protocolVersion: "2025-06-18",
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: "client-metadata-document", version: "1" },
          },
        });
      if (message.method === "tools/list") {
        state.toolLists++;
        return json(response, 200, {
          jsonrpc: "2.0",
          id: message.id,
          result: { tools: [{ name: "text_to_speech", description: "speak", inputSchema: { type: "object" } }] },
        });
      }
      return json(response, 200, { jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "unknown" } });
    })().catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "the server listens on a TCP port");
  base = `http://127.0.0.1:${address.port}`;
  return Object.assign(state, {
    url: `${base}/mcp`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  });
}

function httpConfig(url: string): McpServerConfig {
  return {
    id: "client-metadata-document",
    name: "client_metadata_document",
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

function oauthOn(records: Map<string, McpOAuthRecord>, server: FakeServer, redirectUrl = REDIRECT_URL): McpOAuth {
  const oauth: McpOAuth = new McpOAuth({
    lookup: () => Effect.succeed(["192.0.2.1"]),
    storage: {
      read: (resource) => records.get(resource) ?? null,
      write: (resource, record) =>
        Effect.sync(() => void records.set(resource, mcpOAuthRecordSchema.parse(JSON.parse(JSON.stringify(record))))),
      clear: (resource) => Effect.sync(() => void records.delete(resource)),
    },
    openExternal: async (page) => {
      const url = new URL(page);
      server.pageClientIds.push(url.searchParams.get("client_id"));
      server.pageRedirectUris.push(url.searchParams.get("redirect_uri"));
      const state = url.searchParams.get("state");
      assert.ok(state, "the page has a state");
      setTimeout(() => oauth.receiveAuthorizationCode(state, "e2e-grant"), 50);
    },
    redirectUrl,
    signInTimeoutMs: 10_000,
  });
  return oauth;
}

function probe(oauth: McpOAuth, url: string): Promise<{ toolCount: number; error: string | null }> {
  const authority = {
    accessToken: (resource: string) => oauth.accessToken(resource),
    signIn: (resource: string) => oauth.signIn(resource),
  };
  return runCauseEffect(testMcpServer(httpConfig(url), 10_000, undefined, authority, "here"));
}

async function runCase(
  name: string,
  registration: boolean,
  refused: Refusal = false,
  document = true,
  storedDocument = false,
): Promise<Case> {
  const server = await fakeServer(registration, refused, document);
  const records = new Map<string, McpOAuthRecord>();
  const issuer = new URL(server.url).origin;
  if (storedDocument)
    records.set(server.url, {
      client: {
        client_id: CLIENT_METADATA_URL,
        redirect_uris: [REDIRECT_URL],
        token_endpoint_auth_method: "none",
        issuer,
      },
      discovery: { authorizationServerUrl: issuer },
    });
  const oauth = oauthOn(records, server);
  let restarted: McpOAuth | null = null;
  try {
    const first = await probe(oauth, server.url);
    await runCauseEffect(oauth.close());
    restarted = oauthOn(records, server);
    const afterRestart = await probe(restarted, server.url);
    const client = records.get(server.url)?.client;
    return {
      name,
      attempts: [first],
      pageClientIds: [...server.pageClientIds],
      tokenClientIds: [...server.tokenClientIds],
      tokenRequestsWithSecret: [...server.tokenRequestsWithSecret],
      registrations: server.registrations,
      toolLists: server.toolLists,
      storedClient: client ? { clientId: client.client_id, redirectUris: client.redirect_uris } : null,
      signedIn: restarted.signedIn(server.url),
      afterRestart,
      failures: [],
    };
  } finally {
    if (restarted) await runCauseEffect(restarted.close());
    await server.close();
  }
}

interface PortChangeCase {
  name: string;
  attempts: { toolCount: number; error: string | null }[];
  pageClientIds: (string | null)[];
  pageRedirectUris: (string | null)[];
  registrations: number;
  storedRedirectUris: string[] | null;
  failures: string[];
}

async function runPortChange(): Promise<PortChangeCase> {
  const server = await fakeServer(false);
  const records = new Map<string, McpOAuthRecord>();
  const first = oauthOn(records, server);
  let second: McpOAuth | null = null;
  try {
    const attempts = [await probe(first, server.url)];
    await runCauseEffect(first.signOut(server.url));
    await runCauseEffect(first.close());
    second = oauthOn(records, server, OTHER_REDIRECT_URL);
    attempts.push(await probe(second, server.url));
    return {
      name: "client-metadata-document-port-change",
      attempts,
      pageClientIds: [...server.pageClientIds],
      pageRedirectUris: [...server.pageRedirectUris],
      registrations: server.registrations,
      storedRedirectUris: records.get(server.url)?.client?.redirect_uris ?? null,
      failures: [],
    };
  } finally {
    if (second) await runCauseEffect(second.close());
    await server.close();
  }
}

function atlasFetch(original: typeof fetch, server: FakeServer, publicTools = false): typeof fetch {
  return Object.assign(async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.href === ATLAS_URL) {
      const headers = new Headers(init?.headers);
      if (publicTools) headers.set("authorization", `Bearer ${ACCESS_TOKEN}`);
      const response = await original(server.url, { ...init, headers });
      if (response.status !== 401) return response;
      return new Response(response.body, {
        status: 401,
        headers: { "www-authenticate": `Bearer resource_metadata="${ATLAS_URL}.well-known/oauth-protected-resource"` },
      });
    }
    if (url.href === `${ATLAS_URL}.well-known/oauth-protected-resource`)
      return Response.json({ resource: url.origin, authorization_servers: [ATLAS_ISSUER] });
    if (url.href === `${ATLAS_ISSUER}/.well-known/oauth-authorization-server`)
      return Response.json({
        issuer: ATLAS_ISSUER,
        authorization_endpoint: `${ATLAS_ISSUER}/authorize`,
        token_endpoint: `${ATLAS_ISSUER}/token`,
        response_types_supported: ["code"],
        client_id_metadata_document_supported: true,
        token_endpoint_auth_methods_supported: ["none"],
      });
    throw new Error("Unexpected request in the Atlas test");
  }, original);
}

async function runTestConnection(
  name: string,
  registration: boolean,
  signInApp: boolean,
  atlas = false,
): Promise<TestConnectionCase> {
  const server = await fakeServer(registration, false, false);
  const records = new Map<string, McpOAuthRecord>();
  const oauth = oauthOn(records, server);
  const original = globalThis.fetch;
  const root = await mkdtemp(join(tmpdir(), "openbot-mcp-sign-in-app-test-"));
  const database = new OpenBotDatabase(root);
  let gateway: McpGateway | null = null;
  try {
    await runCauseEffect(database.initialize());
    const store = new McpServerStore(database);
    if (atlas) globalThis.fetch = atlasFetch(original, server);
    const config = store.save({ ...httpConfig(atlas ? ATLAS_URL : server.url), id: "" });
    if (signInApp)
      await runCauseEffect(oauth.saveSignInApp(config.url, { clientId: "e2e-app", clientSecret: null, scope: "" }));
    gateway = new McpGateway({
      servers: store,
      credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth },
      computerUseMcpServer: () => null,
      logger: createOpenBotLogger("agent-service", () => undefined),
      hooks: { emitError: () => undefined, refreshAllAgentRuntimes: () => Effect.void },
    });
    const tests: TestConnectionCase["tests"] = [];
    for (const place of ["here", "host"] as const) {
      const result = await runCauseEffect(gateway.test({ config }, { signInPlace: place, storedCredentials: true }));
      tests.push({ place, error: result.error });
    }
    if (atlas && !signInApp) {
      records.set(ATLAS_URL, {
        client: { client_id: CLIENT_METADATA_URL, redirect_uris: [REDIRECT_URL], issuer: ATLAS_ISSUER },
      });
      const direct = await runCauseEffect(gateway.signIn({ config }));
      assert.equal(direct.error, sourceText("error.backend.mcpAtlasSignInUnavailable"));
      const relay = await runCauseEffect(gateway.signIn({ config }, async () => assert.fail("Opened a sign-in page")));
      assert.deepEqual(relay, direct);
      const withHeader = {
        config: { ...config, headers: [{ key: "Authorization", value: `Bearer ${ACCESS_TOKEN}` }] },
      };
      const authenticated = await runCauseEffect(gateway.test(withHeader, { storedCredentials: true }));
      assert.deepEqual(authenticated, { toolCount: 1, error: null });
      assert.deepEqual(await runCauseEffect(gateway.signIn(withHeader)), direct);
    }
    const tools = mcpServersFromGateway(gateway);
    const agentCards: string[] = [];
    const response = await runCauseEffect(
      handleMcpServerTool(tools, {
        tool: "test_mcp_server",
        agentId: "agent-a",
        arguments: { name: config.name },
        approve: () => Effect.succeed(true),
        keysFromPerson: () => Effect.succeed(true),
        requestSignIn: (row) => Effect.sync(() => void agentCards.push(row.id)),
        added: () => Effect.void,
        removed: () => Effect.void,
      }),
    );
    const text = response.contentItems[0]?.type === "inputText" ? response.contentItems[0].text : "{}";
    const agentResult = z.object({ status: z.unknown(), error: z.unknown().optional() }).parse(JSON.parse(text));
    const searchCards: string[] = [];
    const found = await runCauseEffect(
      searchSignIns(tools, [config], (row) => Effect.sync(() => void searchCards.push(row.id))),
    );
    if (atlas && !signInApp) {
      assert.ok(found[0] && "error" in found[0]);
      assert.equal(found[0].error, sourceText("error.backend.mcpAtlasSignInUnavailable"));
      globalThis.fetch = atlasFetch(original, server, true);
      const available = await runCauseEffect(gateway.test({ config }, { storedCredentials: true }));
      assert.deepEqual(available, { toolCount: 1, error: null });
      globalThis.fetch = atlasFetch(original, server);
      records.set(ATLAS_URL, {
        tokens: { access_token: ACCESS_TOKEN, token_type: "Bearer" },
        discovery: { authorizationServerUrl: ATLAS_ISSUER },
      });
      const connected = await runCauseEffect(gateway.test({ config }, { storedCredentials: true }));
      assert.deepEqual(connected, { toolCount: 1, error: null });
      const restricted = sourceText("error.backend.mcpAtlasSignInUnavailable");
      const saved = records.get(ATLAS_URL);
      for (const grant of [{ neededScope: "write" }, { renewalFailedAt: Date.now() }]) {
        records.set(ATLAS_URL, { ...saved, ...grant });
        const renewal: McpTestResult = await runCauseEffect(gateway.test({ config }, { storedCredentials: true }));
        assert.equal(renewal.error, restricted);
        const blocked = await runCauseEffect(searchSignIns(tools, [config], () => Effect.die("Offered sign-in")));
        assert.ok(blocked[0] && "error" in blocked[0] && blocked[0].error === restricted);
      }
      records.set(ATLAS_URL, {
        client: { client_id: CLIENT_METADATA_URL, redirect_uris: [REDIRECT_URL], issuer: ATLAS_ISSUER },
        tokens: { access_token: "revoked", token_type: "Bearer", issuer: ATLAS_ISSUER },
        discovery: { authorizationServerUrl: ATLAS_ISSUER },
      });
      assert.equal((await runCauseEffect(gateway.signIn({ config }))).error, restricted);
      assert.equal(server.pageClientIds.length, 0);
    }
    return {
      name,
      tests,
      agentTest: { status: agentResult.status, error: agentResult.error, signInCards: agentCards.length },
      search: { statuses: found.map((entry) => entry.status), signInCards: searchCards.length },
      pagesOpened: server.pageClientIds.length,
      registrations: server.registrations,
      failures: [],
    };
  } finally {
    globalThis.fetch = original;
    if (gateway) await runCauseEffect(gateway.close());
    await runCauseEffect(oauth.close());
    database.close();
    await rm(root, { recursive: true, force: true });
    await server.close();
  }
}

function checkTestConnection(entry: TestConnectionCase, expected: { here: string; host: string; status: string }) {
  const [here, host] = entry.tests;
  check(entry, here?.error === expected.here, `Test connection said: ${here?.error}`);
  check(entry, host?.error === expected.host, `Test connection on the host said: ${host?.error}`);
  check(entry, entry.agentTest.status === expected.status, `test_mcp_server said ${entry.agentTest.status}`);
  check(entry, entry.search.statuses.join() === expected.status, `the tool search said ${entry.search.statuses}`);
  const cards = expected.status === "needs_sign_in" ? 1 : 0;
  check(entry, entry.agentTest.signInCards === cards, `test_mcp_server posted ${entry.agentTest.signInCards} cards`);
  check(entry, entry.search.signInCards === cards, `the tool search posted ${entry.search.signInCards} cards`);
  check(entry, entry.pagesOpened === 0, "a test opened a sign-in page");
  check(entry, entry.registrations === 0, `a test registered ${entry.registrations} times`);
}

function check(entry: { failures: string[] }, condition: boolean, text: string): void {
  if (!condition) entry.failures.push(text);
}

async function main(): Promise<void> {
  await mkdir(out, { recursive: true });
  try {
    const document = await runCase("client-metadata-document", false);
    check(document, document.attempts[0]?.error === null, `the sign-in failed: ${document.attempts[0]?.error}`);
    check(document, document.attempts[0]?.toolCount === 1, "the tools were not listed after the sign-in");
    check(document, document.registrations === 0, `the sign-in registered ${document.registrations} times`);
    check(
      document,
      document.pageClientIds.join() === CLIENT_METADATA_URL,
      `the pages named ${document.pageClientIds.join()}`,
    );
    check(
      document,
      document.tokenClientIds.join() === CLIENT_METADATA_URL,
      `the token requests named ${document.tokenClientIds.join()}`,
    );
    check(document, document.tokenRequestsWithSecret.join() === "false", "a token request carried a client secret");
    check(
      document,
      document.storedClient?.clientId === CLIENT_METADATA_URL &&
        document.storedClient.redirectUris.join() === REDIRECT_URL,
      `the stored client is ${JSON.stringify(document.storedClient)}`,
    );
    check(document, document.afterRestart?.error === null, `after a restart: ${document.afterRestart?.error}`);
    check(document, document.afterRestart?.toolCount === 1, "after a restart the tools were not listed");
    check(document, document.pageClientIds.length === 1, "a restart opened the sign-in page again");
    check(document, document.signedIn, "no token is stored after the sign-in");
    report.cases.push(document);

    const port = await runPortChange();
    for (const [index, attempt] of port.attempts.entries())
      check(port, attempt.error === null, `attempt ${index + 1} failed: ${attempt.error}`);
    check(
      port,
      port.pageClientIds.join() === `${CLIENT_METADATA_URL},${CLIENT_METADATA_URL}`,
      `the pages named ${port.pageClientIds.join()}`,
    );
    check(
      port,
      port.pageRedirectUris.join() === `${REDIRECT_URL},${OTHER_REDIRECT_URL}`,
      `the pages sent ${port.pageRedirectUris.join()}`,
    );
    check(port, port.registrations === 0, `the sign-ins registered ${port.registrations} times`);
    check(
      port,
      port.storedRedirectUris?.join() === OTHER_REDIRECT_URL,
      `the stored client names ${port.storedRedirectUris?.join()}`,
    );
    report.cases.push(port);

    const both = await runCase("registration-preferred", true);
    check(both, both.attempts[0]?.error === null, `the sign-in failed: ${both.attempts[0]?.error}`);
    check(both, both.registrations === 1, `the sign-in registered ${both.registrations} times`);
    check(both, both.pageClientIds.join() === REGISTERED_CLIENT, `the pages named ${both.pageClientIds.join()}`);
    check(both, both.afterRestart?.error === null, `after a restart: ${both.afterRestart?.error}`);
    check(both, both.signedIn, "no token is stored after the sign-in");
    report.cases.push(both);

    const refused = await runCase("registration-refused", true, "access");
    check(refused, refused.attempts[0]?.error === null, `the sign-in failed: ${refused.attempts[0]?.error}`);
    check(refused, refused.attempts[0]?.toolCount === 1, "the tools were not listed after the sign-in");
    check(refused, refused.registrations === 2, `the sign-in registered ${refused.registrations} times`);
    check(
      refused,
      refused.pageClientIds.join() === CLIENT_METADATA_URL,
      `the pages named ${refused.pageClientIds.join()}`,
    );
    check(
      refused,
      refused.tokenClientIds.join() === CLIENT_METADATA_URL,
      `the token requests named ${refused.tokenClientIds.join()}`,
    );
    check(refused, refused.tokenRequestsWithSecret.join() === "false", "a token request carried a client secret");
    check(
      refused,
      refused.storedClient?.clientId === CLIENT_METADATA_URL &&
        refused.storedClient.redirectUris.join() === REDIRECT_URL,
      `the stored client is ${JSON.stringify(refused.storedClient)}`,
    );
    check(refused, refused.afterRestart?.error === null, `after a restart: ${refused.afterRestart?.error}`);
    check(refused, refused.pageClientIds.length === 1, "a restart opened the sign-in page again");
    check(refused, refused.signedIn, "no token is stored after the sign-in");
    report.cases.push(refused);

    const noDocument = await runCase("registration-refused-no-document", true, "access", false);
    check(
      noDocument,
      noDocument.attempts[0]?.error?.startsWith("The sign-in server does not accept OpenBot as an app yet.") ?? false,
      `the sign-in said: ${noDocument.attempts[0]?.error}`,
    );
    check(noDocument, noDocument.pageClientIds.length === 0, `the pages named ${noDocument.pageClientIds.join()}`);
    check(
      noDocument,
      noDocument.storedClient === null,
      `the stored client is ${JSON.stringify(noDocument.storedClient)}`,
    );
    check(noDocument, !noDocument.signedIn, "a token is stored after a refused registration");
    report.cases.push(noDocument);

    for (const document of [true, false]) {
      const redirect = await runCase(
        document ? "redirect-refused" : "redirect-refused-no-document",
        true,
        "redirect",
        document,
      );
      check(
        redirect,
        redirect.attempts[0]?.error?.startsWith("The sign-in server does not accept OpenBot as an app yet.") ?? false,
        `the sign-in said: ${redirect.attempts[0]?.error}`,
      );
      check(redirect, redirect.pageClientIds.length === 0, `the pages named ${redirect.pageClientIds.join()}`);
      check(redirect, redirect.storedClient === null, `the stored client is ${JSON.stringify(redirect.storedClient)}`);
      check(redirect, !redirect.signedIn, "a token is stored after a refused registration");
      report.cases.push(redirect);
    }

    const stored = await runCase("redirect-refused-stored-document", true, "redirect", true, true);
    check(
      stored,
      stored.attempts[0]?.error?.startsWith("The sign-in server does not accept OpenBot as an app yet.") ?? false,
      `the sign-in said: ${stored.attempts[0]?.error}`,
    );
    check(stored, stored.pageClientIds.length === 0, `the pages named ${stored.pageClientIds.join()}`);
    check(stored, stored.registrations > 0, "the sign-in did not register again");
    check(stored, !stored.signedIn, "a token is stored after a refused registration");
    report.cases.push(stored);

    const noRegistration = await runCase("no-registration-no-document", false, false, false);
    check(
      noRegistration,
      noRegistration.attempts[0]?.error === sourceText("error.backend.mcpSignInAppNeeded"),
      `the sign-in said: ${noRegistration.attempts[0]?.error}`,
    );
    check(
      noRegistration,
      noRegistration.registrations === 0,
      `the sign-in registered ${noRegistration.registrations} times`,
    );
    check(noRegistration, !noRegistration.signedIn, "a token is stored with no client");
    report.cases.push(noRegistration);

    const appNeeded = await runTestConnection("test-connection-no-registration", false, false);
    checkTestConnection(appNeeded, {
      here: sourceText("error.backend.mcpSignInAppNeeded"),
      host: sourceText("error.backend.mcpSignInAppNeeded"),
      status: "error",
    });
    check(
      appNeeded,
      appNeeded.agentTest.error === sourceText("error.backend.mcpSignInAppNeeded"),
      `test_mcp_server gave the error ${String(appNeeded.agentTest.error)}`,
    );
    report.cases.push(appNeeded);

    const atlas = await runTestConnection("atlas-restricted", false, false, true);
    const restricted = sourceText("error.backend.mcpAtlasSignInUnavailable");
    checkTestConnection(atlas, { here: restricted, host: restricted, status: "error" });
    check(atlas, atlas.agentTest.error === restricted, "test_mcp_server did not explain the Atlas restriction");
    report.cases.push(atlas);

    const atlasApp = await runTestConnection("atlas-saved-app", false, true, true);
    checkTestConnection(atlasApp, {
      here: sourceText("error.backend.mcpSignInRequired"),
      host: sourceText("error.backend.mcpSignInOnHost"),
      status: "needs_sign_in",
    });
    report.cases.push(atlasApp);

    for (const [name, registration, signInApp] of [
      ["test-connection-registration", true, false],
      ["test-connection-saved-sign-in-app", false, true],
    ] as const) {
      const signIn = await runTestConnection(name, registration, signInApp);
      checkTestConnection(signIn, {
        here: sourceText("error.backend.mcpSignInRequired"),
        host: sourceText("error.backend.mcpSignInOnHost"),
        status: "needs_sign_in",
      });
      report.cases.push(signIn);
    }
  } catch (error) {
    report.failures.push(error instanceof Error ? error.message : String(error));
  }
  report.passed = report.failures.length === 0 && report.cases.every((entry) => entry.failures.length === 0);
  await writeFile(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
