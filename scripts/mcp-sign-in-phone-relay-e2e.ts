import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig, McpTestResult, SignInRelayStatus } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AgentLifecycleFailed } from "../src/backend/agent-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { McpHostSignIns } from "../src/main/mcp-host-sign-ins";
import { SignInRelayHost } from "../src/main/sign-in-relay-host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mcp-sign-in-phone-relay-e2e");
const LOOPBACK_REDIRECT_URL = "http://127.0.0.1:28417/mcp-auth";
const MEMBER = "member-e2e";
const DEADLINE_MS = 15_000;

interface Step {
  name: string;
  ok: boolean;
  detail: string;
}

const steps: Step[] = [];
const check = (name: string, ok: boolean, detail: string) => steps.push({ name, ok, detail });

const hits: string[] = [];
const authorizations: string[] = [];

async function startAuthorizationServer() {
  let base = "";
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", base);
    let body = "";
    for await (const chunk of request) body += chunk;
    hits.push(`${request.method} ${url.pathname}`);
    const json = (status: number, payload: unknown) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(payload));
    };
    if (url.pathname === "/.well-known/oauth-protected-resource/mcp")
      return json(200, { resource: `${base}/mcp`, authorization_servers: [base] });
    if (url.pathname === "/.well-known/oauth-authorization-server")
      return json(200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        registration_endpoint: `${base}/register`,
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
      });
    if (url.pathname === "/register") {
      const parsed = JSON.parse(body);
      const redirectUris = Array.isArray(parsed?.redirect_uris)
        ? parsed.redirect_uris.filter((uri: unknown): uri is string => typeof uri === "string")
        : [];
      authorizations.push(...redirectUris);
      return json(201, { client_id: "phone-relay-client", redirect_uris: redirectUris });
    }
    if (url.pathname === "/token") {
      const form = new URLSearchParams(body);
      if (form.get("grant_type") !== "authorization_code") return json(400, { error: "invalid_request" });
      if (!form.get("code")) return json(400, { error: "invalid_grant" });
      return json(200, {
        access_token: `access-${form.get("code")}`,
        token_type: "Bearer",
        expires_in: 3600,
        refresh_token: "phone-relay-refresh",
      });
    }
    return json(404, {});
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  base = `http://127.0.0.1:${address.port}`;
  return { server, resource: `${base}/mcp` };
}

const { server, resource } = await startAuthorizationServer();
const records = new Map<string, McpOAuthRecord>();
const oauth = new McpOAuth({
  storage: {
    read: (key) => records.get(key) ?? null,
    write: (key, record) => Effect.sync(() => void records.set(key, JSON.parse(JSON.stringify(record)))),
    clear: (key) => Effect.sync(() => void records.delete(key)),
  },
  openExternal: async () => undefined,
  redirectUrl: LOOPBACK_REDIRECT_URL,
  signInTimeoutMs: 60_000,
});

const config: McpServerConfig = {
  id: "phone-relay-server",
  name: "Phone relay server",
  transport: "http",
  enabled: true,
  command: "",
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: resource,
  headers: [],
};

const unused = () => Effect.die(new Error("This case does not use it."));
const noPage = () => ({ pageUrl: null, result: null });

const hostSignIns = new McpHostSignIns({
  service: {
    signInMcpServer: (input, openPage) =>
      Effect.gen(function* () {
        const signIn = oauth.signIn(input.config.url, openPage);
        if (!signIn) throw new Error("The sign-in did not start.");
        if (!(yield* signIn.begin())) throw new Error("The server did not ask for a sign-in.");
        yield* signIn.complete();
        return { toolCount: 1, error: null } satisfies McpTestResult;
      }).pipe(Effect.mapError((cause) => new AgentLifecycleFailed({ operation: "signInMcpServer", cause }))),
    cancelMcpSignIn: (input) => void oauth.cancelSignIn(input.url),
    signOutMcpServer: () => Effect.die("unused"),
    listMcpSignIns: () => [],
    mcpSignInApp: () => ({ redirectUrl: null, app: null }),
    saveMcpSignInApp: () => Effect.die("unused"),
    removeMcpSignInApp: () => Effect.die("unused"),
  },
  browser: {
    openPrivate: unused,
    privateTab: () => null,
    close: unused,
  },
});

const relay = new SignInRelayHost({
  mcp: hostSignIns,
  providers: { startRelay: unused, relayStatus: noPage, cancel: unused },
  accounts: { startRelay: unused, relayStatus: noPage, cancelSignIn: unused },
  receiveMcpGrant: (state, code) => oauth.receiveAuthorizationCode(state, code),
  receiveMcpRefusal: (state) => oauth.refuseAuthorization(state),
  printedLink: () => false,
});

const signInStart = () => runCauseEffect(relay.startMcp(MEMBER, { config }));
const signInStatus = (flowId: string): SignInRelayStatus => relay.status(MEMBER, flowId);

async function resultOf(flowId: string): Promise<SignInRelayStatus> {
  const deadline = Date.now() + DEADLINE_MS;
  while (Date.now() < deadline) {
    const status = signInStatus(flowId);
    if (status.result) return status;
    await new Promise((done) => setTimeout(done, 25));
  }
  return signInStatus(flowId);
}

async function pageOf(flowId: string): Promise<{ url: URL; state: string }> {
  const deadline = Date.now() + DEADLINE_MS;
  while (Date.now() < deadline) {
    const status = signInStatus(flowId);
    if (status.authorizeUrl) {
      const url = new URL(status.authorizeUrl);
      return { url, state: url.searchParams.get("state") ?? "" };
    }
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error("The relay never produced an authorization page.");
}

interface Report {
  steps: Step[];
  passed: boolean;
  first?: { redirectUri: string | null; state: string; authorizeUrl: string };
  second?: { flowId: string; sameFlow: boolean; redirectUri: string | null; state: string; authorizeUrl: string };
  complete?: { authorizeUrl: string | null; result: McpTestResult | null };
  tokens?: string | null;
  hits?: string[];
  authorizations?: string[];
}

const report: Report = { steps, passed: false };

try {
  const first = await signInStart();
  const firstPage = await pageOf(first.flowId);
  report.first = {
    redirectUri: firstPage.url.searchParams.get("redirect_uri"),
    state: firstPage.state,
    authorizeUrl: firstPage.url.toString(),
  };
  check(
    "the phone sign-in asks for the host loopback, as shipped",
    firstPage.url.searchParams.get("redirect_uri") === LOOPBACK_REDIRECT_URL,
    `redirect_uri ${firstPage.url.searchParams.get("redirect_uri")}`,
  );

  const cancels = await runCauseEffect(relay.cancel(MEMBER, first.flowId));
  check("the flow was cancelled", cancels === undefined || cancels === null, "cancel returned");

  const second = await signInStart();
  const secondPage = await pageOf(second.flowId);
  report.second = {
    flowId: second.flowId,
    sameFlow: second.flowId === first.flowId,
    redirectUri: secondPage.url.searchParams.get("redirect_uri"),
    state: secondPage.state,
    authorizeUrl: secondPage.url.toString(),
  };
  check(
    "the restarted flow is a new sign-in, as two pages on one server are allowed",
    secondPage.state !== firstPage.state,
    `first state ${firstPage.state}, second state ${secondPage.state}`,
  );

  const pasted = `code=phone-grant&state=${firstPage.state}`;
  const completed = await runCauseEffect(relay.complete(MEMBER, second.flowId, pasted));
  const settled = await resultOf(second.flowId);
  report.complete = { authorizeUrl: completed.authorizeUrl, result: settled.result };
  check(
    "the pasted address of the page the browser holds finished the sign-in",
    settled.result?.error === null,
    `result ${JSON.stringify(settled.result)}`,
  );

  const stored = records.get(resource);
  report.tokens = stored?.tokens?.access_token ?? null;
  check("the grant was exchanged and saved", stored?.tokens?.access_token === "access-phone-grant", `${report.tokens}`);
} catch (error) {
  steps.push({ name: "the script ran", ok: false, detail: error instanceof Error ? error.message : String(error) });
} finally {
  await runCauseEffect(hostSignIns.close());
  await runCauseEffect(oauth.close());
  await new Promise<void>((done) => server.close(() => done()));
}

report.hits = hits;
report.authorizations = authorizations;
report.passed = steps.every((step) => step.ok);
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
