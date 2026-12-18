import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig, McpTestResult, SignInRelayStatus } from "@openbot/contracts/ipc";
import {
  MCP_SIGN_IN_RETURN_PATHS,
  MCP_SIGN_IN_RETURN_URLS,
  type McpSignInReturnClient,
  MOBILE_MCP_SIGN_IN_RETURN,
  mcpSignInReturnQuery,
  WEB_MCP_SIGN_IN_CHANNEL,
} from "@openbot/contracts/mcp-sign-in-return";
import { translateFor } from "@openbot/i18n";
import { Effect, Fiber } from "effect";
import { chromium } from "playwright-core";
import { AgentLifecycleFailed } from "../src/backend/agent-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { testMcpServer } from "../src/backend/mcp-probe";
import { McpHostSignIns } from "../src/main/mcp-host-sign-ins";
import { SignInRelayHost } from "../src/main/sign-in-relay-host";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/mcp-sign-in-hosted-return-e2e");
const MEMBER = "member-1";
const LOOPBACK = "http://127.0.0.1:28417/mcp-auth";
const TOOLS = ["search_profiles", "read_posts"];
const POLL_MS = 50;
const PAGE_TIMEOUT_MS = 60_000;
const browserExecutable = process.env.OPENBOT_E2E_BROWSER;

interface FakeServer {
  url: string;
  registrations: string[][];
  approve: (page: string) => { code: string; state: string; redirectUri: string };
  refusals: string[];
  tokenRedirects: string[];
  close: () => Promise<void>;
}

interface CaseDetail {
  pageStatus?: number;
  cacheControl?: string | null;
  referrerPolicy?: string | null;
  pageIsHtml?: boolean;
  callback?: SignInRelayStatus["callback"];
  status?: number;
  location?: string;
  otherState?: string;
  finished?: string;
  after?: string;
  result?: McpTestResult;
  received?: string;
  shownAddress?: string;
  fallbackShowsAddress?: boolean;
}

interface CaseResult {
  name: string;
  registrations: string[][];
  pageRedirect: string | null;
  tokenRedirects: string[];
  signedIn: boolean;
  detail: CaseDetail;
  failures: string[];
}

const report: { passed: boolean; cases: CaseResult[]; failures: string[] } = {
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

function portOf(server: Server): number {
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "the server listens on a TCP port");
  return address.port;
}

function redirectUris(value: unknown): string[] {
  assert.ok(typeof value === "object" && value !== null && "redirect_uris" in value, "the registration has addresses");
  const uris = value.redirect_uris;
  assert.ok(Array.isArray(uris) && uris.every((uri) => typeof uri === "string"), "the addresses are strings");
  return uris;
}

function rpcId(value: unknown): { id?: number | string; method: string } {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value), "the request is a JSON object");
  const id = "id" in value ? value.id : undefined;
  const method = "method" in value ? value.method : undefined;
  assert.ok(typeof method === "string", "the request has a method");
  assert.ok(id === undefined || typeof id === "number" || typeof id === "string", "the request id is valid");
  return id === undefined ? { method } : { id, method };
}

async function fakeServer(refuseHosted: 400 | 403 | null): Promise<FakeServer> {
  let base = "";
  const registrations: string[][] = [];
  const codes = new Map<string, { clientId: string; redirectUri: string; challenge: string }>();
  const tokens = new Set<string>();
  const refusals: string[] = [];
  const tokenRedirects: string[] = [];
  const server: Server = createServer((request, response) => {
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
      if (path.startsWith("/.well-known/")) return json(response, 404, { error: "not found" });
      if (path === "/register" && request.method === "POST") {
        const uris = redirectUris(JSON.parse(await body(request)));
        registrations.push(uris);
        if (refuseHosted !== null && uris.some((uri) => uri.startsWith("https://")))
          return json(response, refuseHosted, { error: "invalid_redirect_uri", error_description: "Only loopback." });
        return json(response, 201, {
          redirect_uris: uris,
          token_endpoint_auth_method: "none",
          client_id: `client-${registrations.length}`,
          client_id_issued_at: 1,
        });
      }
      if (path === "/token" && request.method === "POST") {
        const form = new URLSearchParams(await body(request));
        const code = codes.get(form.get("code") ?? "");
        codes.delete(form.get("code") ?? "");
        tokenRedirects.push(form.get("redirect_uri") ?? "");
        const verifier = createHash("sha256")
          .update(form.get("code_verifier") ?? "")
          .digest("base64url");
        if (!code || code.redirectUri !== form.get("redirect_uri") || code.challenge !== verifier) {
          refusals.push(`token for ${code?.redirectUri} sent with ${form.get("redirect_uri")}`);
          return json(response, 400, { error: "invalid_grant" });
        }
        const access = `access-${randomUUID()}`;
        tokens.add(access);
        return json(response, 200, {
          access_token: access,
          refresh_token: `refresh-${randomUUID()}`,
          token_type: "bearer",
          expires_in: 3600,
        });
      }
      if (path !== "/mcp") return json(response, 404, { error: "not found" });
      if (request.method !== "POST") {
        response.writeHead(405).end();
        return;
      }
      const message = rpcId(JSON.parse(await body(request)));
      if (!tokens.has((request.headers.authorization ?? "").replace(/^Bearer /i, "")))
        return json(
          response,
          401,
          { jsonrpc: "2.0", error: { code: -32600, message: "Authorization required" }, id: null },
          { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"` },
        );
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
            capabilities: { tools: {} },
            serverInfo: { name: "fake", version: "1" },
          },
        });
      if (message.method === "tools/list")
        return json(response, 200, {
          jsonrpc: "2.0",
          id: message.id,
          result: { tools: TOOLS.map((name) => ({ name, inputSchema: { type: "object", properties: {} } })) },
        });
      return json(response, 200, { jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "unknown" } });
    })().catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${portOf(server)}`;
  return {
    url: `${base}/mcp`,
    registrations,
    refusals,
    tokenRedirects,
    approve: (page) => {
      const url = new URL(page);
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      const code = `code-${randomUUID()}`;
      codes.set(code, {
        clientId: url.searchParams.get("client_id") ?? "",
        redirectUri,
        challenge: url.searchParams.get("code_challenge") ?? "",
      });
      return { code, state: url.searchParams.get("state") ?? "", redirectUri };
    },
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

function httpConfig(url: string): McpServerConfig {
  return {
    id: "hosted-return",
    name: "hosted_return",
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

function newOAuth(opened: (page: string) => void) {
  const records = new Map<string, McpOAuthRecord>();
  const oauth = new McpOAuth({
    storage: {
      read: (key) => records.get(key) ?? null,
      write: (key, record) => Effect.sync(() => void records.set(key, record)),
      clear: (key) => Effect.sync(() => void records.delete(key)),
    },
    openExternal: async (page) => opened(page),
    redirectUrl: LOOPBACK,
    signInTimeoutMs: 20_000,
  });
  return { oauth, records };
}

function relayHost(oauth: McpOAuth) {
  const unused = () => Effect.die(new Error("This case does not use it."));
  const signIns = new McpHostSignIns({
    service: {
      signInMcpServer: (input, open, returnUrl) =>
        testMcpServer(
          input.config,
          20_000,
          undefined,
          { accessToken: (url) => oauth.accessToken(url), signIn: (url) => oauth.signIn(url, open, returnUrl) },
          "here",
        ).pipe(Effect.mapError((cause) => new AgentLifecycleFailed({ operation: "signInMcpServer", cause }))),
      cancelMcpSignIn: (input) => void oauth.cancelSignIn(input.url),
      signOutMcpServer: unused,
      listMcpSignIns: () => [],
      mcpSignInApp: () => {
        throw new Error("This case does not use it.");
      },
      saveMcpSignInApp: unused,
      removeMcpSignInApp: unused,
    },
    browser: { openPrivate: unused, privateTab: () => null, close: () => Effect.void },
  });
  const host = new SignInRelayHost({
    mcp: signIns,
    providers: { startRelay: unused, relayStatus: () => ({ pageUrl: null, result: null }), cancel: unused },
    accounts: { startRelay: unused, relayStatus: () => ({ pageUrl: null, result: null }), cancelSignIn: unused },
    receiveMcpGrant: (state, code) => oauth.receiveAuthorizationCode(state, code),
    receiveMcpRefusal: (state) => oauth.refuseAuthorization(state),
    cancelMcpSignInPage: (state) => oauth.cancelSignInPage(state),
    printedLink: () => false,
  });
  return { host, signIns };
}

async function until(read: () => SignInRelayStatus, done: (status: SignInRelayStatus) => boolean) {
  for (let tries = 0; tries < 400; tries += 1) {
    const status = read();
    if (done(status)) return status;
    await new Promise((wake) => setTimeout(wake, POLL_MS));
  }
  throw new Error("The relay did not reach the expected state.");
}

function check(entry: CaseResult, condition: boolean, text: string): void {
  if (!condition) entry.failures.push(text);
}

async function relayCase(
  name: string,
  client: McpSignInReturnClient,
  refuseHosted: 400 | 403 | null,
  deliver: (returned: { redirectUri: string; query: string }) => Promise<{ query: string | null; detail: CaseDetail }>,
): Promise<CaseResult> {
  const server = await fakeServer(refuseHosted);
  const setup = newOAuth(() => undefined);
  const { host, signIns } = relayHost(setup.oauth);
  const entry: CaseResult = {
    name,
    registrations: server.registrations,
    pageRedirect: null,
    tokenRedirects: server.tokenRedirects,
    signedIn: false,
    detail: {},
    failures: [],
  };
  try {
    const input = { config: httpConfig(server.url) };
    const { flowId } = await runCauseEffect(host.startMcpReturn(MEMBER, input, client));
    const opened = await until(
      () => host.status(MEMBER, flowId),
      (status) => status.authorizeUrl !== null || status.result !== null,
    );
    assert.ok(opened.authorizeUrl, `the relay ended before its page opened: ${JSON.stringify(opened.result)}`);
    const approved = server.approve(opened.authorizeUrl);
    entry.pageRedirect = approved.redirectUri;
    const query = `code=${approved.code}&state=${encodeURIComponent(approved.state)}`;
    const delivered = await deliver({ redirectUri: approved.redirectUri, query });
    entry.detail = { ...delivered.detail, callback: opened.callback };
    check(entry, delivered.query !== null, "the return address gave no sign-in query");
    if (delivered.query !== null) await runCauseEffect(host.complete(MEMBER, flowId, delivered.query));
    const finished = await until(
      () => host.status(MEMBER, flowId),
      (status) => status.result !== null,
    );
    const result: McpTestResult | null = finished.result;
    entry.signedIn = setup.oauth.signedIn(server.url);
    check(
      entry,
      result?.error === null && result.toolCount === TOOLS.length,
      `the relay ended ${JSON.stringify(result)}`,
    );
    check(entry, entry.signedIn, "the sign-in was not saved");
    check(entry, server.refusals.length === 0, `the server refused: ${server.refusals.join("; ")}`);
    return entry;
  } finally {
    await runCauseEffect(signIns.close());
    await runCauseEffect(setup.oauth.close());
    await server.close();
  }
}

async function chatPasteCase(): Promise<CaseResult> {
  const server = await fakeServer(null);
  let openPage: (page: string) => void = () => undefined;
  const pageOpened = new Promise<string>((done) => {
    openPage = done;
  });
  const setup = newOAuth((page) => openPage(page));
  const entry: CaseResult = {
    name: "an address pasted in the chat finishes the waiting sign-in",
    registrations: server.registrations,
    pageRedirect: null,
    tokenRedirects: server.tokenRedirects,
    signedIn: false,
    detail: {},
    failures: [],
  };
  try {
    const authority = {
      accessToken: (url: string) => setup.oauth.accessToken(url),
      signIn: (url: string) => setup.oauth.signIn(url),
    };
    const press = Effect.runFork(testMcpServer(httpConfig(server.url), 20_000, undefined, authority, "here"));
    const approved = server.approve(await pageOpened);
    entry.pageRedirect = approved.redirectUri;
    const otherState = await runCauseEffect(
      setup.oauth.finishSignInAddress(server.url, `${approved.redirectUri}?code=${approved.code}&state=other`),
    );
    const finished = await runCauseEffect(
      setup.oauth.finishSignInAddress(
        server.url,
        `${approved.redirectUri}?code=${approved.code}&state=${encodeURIComponent(approved.state)}`,
      ),
    );
    const result = await Effect.runPromise(Fiber.join(press));
    const after = await runCauseEffect(
      setup.oauth.finishSignInAddress(
        server.url,
        `${approved.redirectUri}?code=${approved.code}&state=${encodeURIComponent(approved.state)}`,
      ),
    );
    entry.signedIn = setup.oauth.signedIn(server.url);
    entry.detail = { otherState, finished, after, result };
    check(entry, otherState === "invalid", `an address of another sign-in gave ${otherState}`);
    check(entry, finished === "received", `the pasted address gave ${finished}`);
    check(entry, entry.signedIn, "the pasted address did not save the sign-in");
    check(entry, after === "ended", `an address after the sign-in ended gave ${after}`);
    check(entry, server.refusals.length === 0, `the server refused: ${server.refusals.join("; ")}`);
    return entry;
  } finally {
    await runCauseEffect(setup.oauth.close());
    await server.close();
  }
}

async function browserCase(origin: string): Promise<CaseResult> {
  const t = translateFor("en");
  const entry: CaseResult = {
    name: "browser: the web return page gives the sign-in to an open OpenBot tab, or shows the address to copy",
    registrations: [],
    pageRedirect: null,
    tokenRedirects: [],
    signedIn: false,
    detail: {},
    failures: [],
  };
  const browser = await chromium.launch(
    browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
  );
  try {
    const context = await browser.newContext();
    const tab = await context.newPage();
    await tab.goto(`${origin}${MCP_SIGN_IN_RETURN_PATHS.web}`, { timeout: PAGE_TIMEOUT_MS });
    await tab.evaluate((channelName) => {
      const received: unknown[] = [];
      const channel = new BroadcastChannel(channelName);
      channel.onmessage = ({ data }: MessageEvent<{ state?: string }>) => {
        received.push(data);
        document.body.dataset.received = JSON.stringify(received);
        channel.postMessage({ received: data.state });
      };
    }, WEB_MCP_SIGN_IN_CHANNEL);
    const handed = await context.newPage();
    const query = "code=browser-code&state=browser-state";
    await handed.goto(`${origin}${MCP_SIGN_IN_RETURN_PATHS.web}?${query}`, { timeout: PAGE_TIMEOUT_MS });
    await handed.getByText(t("sitePage.mcpReturn.sent")).waitFor({ timeout: PAGE_TIMEOUT_MS });
    await handed.screenshot({ path: resolve(OUT, "web-return-handed.png") });
    const received = await tab.evaluate(() => document.body.dataset.received ?? "[]");
    const shownAddress = handed.url();
    const alone = await (await browser.newContext()).newPage();
    await alone.goto(`${origin}${MCP_SIGN_IN_RETURN_PATHS.web}?code=alone-code&state=alone-state`, {
      timeout: PAGE_TIMEOUT_MS,
    });
    await alone.getByText(t("sitePage.mcpReturn.pasteTitle")).waitFor({ timeout: PAGE_TIMEOUT_MS });
    const fallbackText = await alone.locator("main").innerText();
    await alone.screenshot({ path: resolve(OUT, "web-return-copy.png") });
    const noSignIn = await (await browser.newContext()).newPage();
    await noSignIn.goto(`${origin}${MCP_SIGN_IN_RETURN_PATHS.web}?state=nothing`, { timeout: PAGE_TIMEOUT_MS });
    await noSignIn.getByText(t("error.mcp.redirectNotSignIn")).waitFor({ timeout: PAGE_TIMEOUT_MS });
    entry.detail = { received, shownAddress, fallbackShowsAddress: fallbackText.includes("state=alone-state") };
    check(entry, received === JSON.stringify([{ state: "browser-state", query }]), `the OpenBot tab got ${received}`);
    check(entry, !shownAddress.includes("code="), "the page kept the code in its address bar");
    check(entry, entry.detail.fallbackShowsAddress === true, "the fallback does not show the address to copy");
    return entry;
  } finally {
    await browser.close();
  }
}

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, "127.0.0.1", done));
  const port = portOf(probe);
  await new Promise<void>((done) => probe.close(() => done()));
  return port;
}

function waitForSite(child: ChildProcess, address: string): Promise<void> {
  return new Promise((done, fail) => {
    let output = "";
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes(address)) done();
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.once("exit", () => fail(new Error(`The site stopped before it listened:\n${output}`)));
  });
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const site = spawn(
    process.execPath,
    [resolve(ROOT, "scripts/run-development.ts"), "api", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] },
  );
  try {
    await waitForSite(site, origin);
    const web = await relayCase(
      "web client: the hosted page hands the sign-in to the tab",
      "web",
      null,
      async (returned) => {
        const page = await fetch(`${origin}${MCP_SIGN_IN_RETURN_PATHS.web}?${returned.query}`, { redirect: "manual" });
        const html = await page.text();
        return {
          query: mcpSignInReturnQuery(`${returned.redirectUri}?${returned.query}`),
          detail: {
            pageStatus: page.status,
            cacheControl: page.headers.get("cache-control"),
            referrerPolicy: page.headers.get("referrer-policy"),
            pageIsHtml: html.includes("<html"),
          },
        };
      },
    );
    check(web, web.pageRedirect === MCP_SIGN_IN_RETURN_URLS.web, `the page returns to ${web.pageRedirect}`);
    check(
      web,
      web.registrations[0]?.[0] === MCP_SIGN_IN_RETURN_URLS.web,
      "the first registration was not the web page",
    );
    check(web, web.tokenRedirects.at(-1) === MCP_SIGN_IN_RETURN_URLS.web, "the code exchange used another address");
    check(web, web.detail.pageStatus === 200 && web.detail.pageIsHtml === true, "the web return page did not render");
    check(web, web.detail.cacheControl === "no-store", `the web page has Cache-Control ${web.detail.cacheControl}`);
    check(web, web.detail.referrerPolicy === "no-referrer", "the web page sends a referrer");
    check(web, web.detail.callback === null, "the host offered a loopback callback for a hosted return");
    report.cases.push(web);

    const app = await relayCase(
      "phone app: the hosted address sends the phone to the app",
      "app",
      null,
      async (returned) => {
        const answer = await fetch(`${origin}${MCP_SIGN_IN_RETURN_PATHS.app}?${returned.query}`, {
          redirect: "manual",
        });
        const location = answer.headers.get("location") ?? "";
        return {
          query: location.startsWith(MOBILE_MCP_SIGN_IN_RETURN) ? mcpSignInReturnQuery(location) : null,
          detail: {
            status: answer.status,
            location: location.replace(/code=[^&]+/, "code=…"),
            cacheControl: answer.headers.get("cache-control"),
          },
        };
      },
    );
    check(app, app.pageRedirect === MCP_SIGN_IN_RETURN_URLS.app, `the page returns to ${app.pageRedirect}`);
    check(app, app.detail.status === 303, `the app address answered ${app.detail.status}`);
    check(app, app.detail.cacheControl === "no-store", `the app address has Cache-Control ${app.detail.cacheControl}`);
    report.cases.push(app);

    for (const status of [400, 403] as const) {
      const refused = await relayCase(
        `a server that refuses the hosted address with ${status} gets the loopback address`,
        "web",
        status,
        async (returned) => ({ query: mcpSignInReturnQuery(`${returned.redirectUri}?${returned.query}`), detail: {} }),
      );
      check(refused, refused.pageRedirect === LOOPBACK, `the page returns to ${refused.pageRedirect}`);
      check(
        refused,
        refused.registrations[0]?.[0] === MCP_SIGN_IN_RETURN_URLS.web && refused.registrations.length >= 2,
        `the registrations were ${JSON.stringify(refused.registrations)}`,
      );
      report.cases.push(refused);
    }

    report.cases.push(await chatPasteCase());
    report.cases.push(await browserCase(origin));
  } catch (error) {
    report.failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
  } finally {
    const exited = new Promise<void>((done) => (site.exitCode === null ? site.once("exit", () => done()) : done()));
    site.kill("SIGTERM");
    await exited;
  }
  report.passed = report.failures.length === 0 && report.cases.every((entry) => entry.failures.length === 0);
  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of report.cases)
    process.stdout.write(
      `${entry.failures.length === 0 ? "pass" : "FAIL"}  ${entry.name}\n${entry.failures.map((f) => `      ${f}\n`).join("")}`,
    );
  for (const failure of report.failures) process.stdout.write(`ERROR ${failure}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
