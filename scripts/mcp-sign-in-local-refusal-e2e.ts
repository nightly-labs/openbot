import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig, McpTestResult } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { testMcpServer } from "../src/backend/mcp-probe";
import { startMcpOAuthRedirectServer } from "../src/main/mcp-oauth-redirect-server";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mcp-sign-in-local-refusal-e2e");
const REFUSED = "The sign-in page refused access. Sign in again.";
const REFUSED_PAGE = "The sign-in was refused. Go back to OpenBot and try again.";
const OTHER_STATE = "state-of-another-sign-in";

interface Return {
  state: string;
  status: number;
  page: string;
}

interface Report {
  passed: boolean;
  result: McpTestResult | null;
  pages: number;
  returns: Return[];
  relayed: string[];
  elapsedMs: number;
  failures: string[];
}

const report: Report = { passed: false, result: null, pages: 0, returns: [], relayed: [], elapsedMs: 0, failures: [] };

function json(response: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}): void {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(value));
}

async function body(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function redirectUris(value: unknown): string[] {
  assert.ok(
    typeof value === "object" && value !== null && "redirect_uris" in value,
    "the registration names addresses",
  );
  const uris = value.redirect_uris;
  assert.ok(Array.isArray(uris) && uris.every((uri) => typeof uri === "string"), "the addresses are strings");
  return uris;
}

function portOf(server: Server): number {
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "the server listens on a TCP port");
  return address.port;
}

async function fakeServer(): Promise<{ url: string; close: () => Promise<void> }> {
  let base = "";
  const server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url ?? "/", base).pathname;
      if (path === "/.well-known/oauth-protected-resource/mcp")
        return json(response, 200, { resource: `${base}/mcp`, authorization_servers: [`${base}/`] });
      if (path === "/.well-known/oauth-authorization-server")
        return json(response, 200, {
          issuer: `${base}/`,
          authorization_endpoint: "https://auth.example/authorize",
          token_endpoint: `${base}/token`,
          registration_endpoint: `${base}/register`,
          response_types_supported: ["code"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: ["none"],
          grant_types_supported: ["authorization_code", "refresh_token"],
        });
      if (path === "/register" && request.method === "POST") {
        return json(response, 201, {
          redirect_uris: redirectUris(JSON.parse(await body(request))),
          token_endpoint_auth_method: "none",
          client_id: "local-refusal-client",
          client_id_issued_at: 1,
        });
      }
      if (path === "/mcp" && request.method === "POST")
        return json(
          response,
          401,
          { jsonrpc: "2.0", error: { code: -32600, message: "Authorization required" }, id: null },
          { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"` },
        );
      return json(response, 404, { error: "not found" });
    })().catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${portOf(server)}`;
  return {
    url: `${base}/mcp`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

function httpConfig(url: string): McpServerConfig {
  return {
    id: "local-refusal",
    name: "local_refusal",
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

async function sendRefusal(redirectUri: string, state: string): Promise<void> {
  const back = new URL(redirectUri);
  back.searchParams.set("error", "access_denied");
  back.searchParams.set("error_description", "The user did not approve");
  back.searchParams.set("state", state);
  const response = await fetch(back);
  report.returns.push({ state, status: response.status, page: await response.text() });
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const server = await fakeServer();
  const records = new Map<string, McpOAuthRecord>();
  let oauth: McpOAuth | null = null;
  const listener = await startMcpOAuthRedirectServer({
    language: { locale: "en", translate: translateFor("en") },
    preferredPort: 0,
    deliver: (state, code) => oauth?.receiveAuthorizationCode(state, code) ?? false,
    refuse: (state) => oauth?.refuseAuthorization(state) ?? false,
    relayRefusal: (state) => {
      report.relayed.push(state);
    },
  });
  const signIn = new McpOAuth({
    storage: {
      read: (resource) => records.get(resource) ?? null,
      write: (resource, record) => Effect.sync(() => void records.set(resource, record)),
      clear: (resource) => Effect.sync(() => void records.delete(resource)),
    },
    openExternal: async (page) => {
      report.pages += 1;
      const url = new URL(page);
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      await sendRefusal(redirectUri, OTHER_STATE);
      await sendRefusal(redirectUri, url.searchParams.get("state") ?? "");
    },
    redirectUrl: listener.redirectUrl,
    signInTimeoutMs: 20_000,
  });
  oauth = signIn;
  const check = (condition: boolean, text: string) => condition || report.failures.push(text);
  const started = Date.now();
  try {
    const authority = {
      accessToken: (url: string) => signIn.accessToken(url),
      signIn: (url: string) => signIn.signIn(url),
    };
    report.result = await runCauseEffect(testMcpServer(httpConfig(server.url), 30_000, undefined, authority, "here"));
  } finally {
    report.elapsedMs = Date.now() - started;
    await runCauseEffect(signIn.close());
    await listener.close();
    await server.close();
  }
  check(report.pages === 1, `expected one sign-in page, got ${report.pages}`);
  check(report.returns.length === 2, `expected two returns to the listener, got ${report.returns.length}`);
  check(
    report.returns.every((answer) => answer.status === 400 && answer.page.includes(REFUSED_PAGE)),
    "the browser does not show the refused page for each return",
  );
  check(
    report.relayed.length === 1 && report.relayed[0] === OTHER_STATE,
    "only the return of another sign-in must go to the relay",
  );
  check(report.result?.error === REFUSED, `the sign-in ended with "${report.result?.error}", not the refused text`);
  check(!signIn.signedIn(server.url), "the refused sign-in must not be signed in");
  report.passed = report.failures.length === 0;
  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} local refusal ends the sign-in (${report.elapsedMs} ms)\n`);
  for (const failure of report.failures) process.stdout.write(`ERROR ${failure}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
