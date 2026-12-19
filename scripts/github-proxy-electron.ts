import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Effect, Exit } from "effect";
import { app, protocol, type Session, session } from "electron";
import { GITHUB_TOOL_SERVER_NETWORK_FAILURE } from "../src/backend/mcp-probe";
import { GitHubDeviceFlowError, requestGitHubDeviceCode } from "../src/main/github-device-flow";
import { GitHubMcpProxy } from "../src/main/github-mcp-proxy";
import { sessionFetch } from "../src/main/session-fetch";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");
const sourceSha = argument("source-sha");
const TOOL_SECRET = "github-proxy-e2e";

const cases: string[] = [];
const proxied: string[] = [];
const proxy = createServer((request, response) => {
  proxied.push(`${request.method} ${request.url}`);
  response.writeHead(502).end();
});
proxy.on("connect", (request, socket) => {
  proxied.push(`CONNECT ${request.url}`);
  socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
});

void main().catch(async (error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  await report("failed").catch(() => undefined);
  app.exit(1);
});

async function main(): Promise<void> {
  app.commandLine.appendSwitch("disable-component-update");
  app.commandLine.appendSwitch("disable-background-networking");
  app.setPath("userData", join(fixtureRoot, "profile"));
  await app.whenReady();
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const address = proxy.address();
  assert.ok(address !== null && typeof address === "object");
  const fixtureSession = session.defaultSession;
  fixtureSession.setSpellCheckerEnabled(false);
  fixtureSession.setSpellCheckerLanguages([]);
  await fixtureSession.setProxy({ proxyRules: `127.0.0.1:${address.port}` });
  await fixtureSession.forceReloadProxyConfig();
  await waitForProxyRoute(fixtureSession, "https://github.com/", `PROXY 127.0.0.1:${address.port}`);
  await waitForProxyRoute(fixtureSession, "https://api.githubcopilot.com/", `PROXY 127.0.0.1:${address.port}`);

  const refused = await requestDeviceCode();
  assert.ok(Exit.isFailure(refused), "The device code request did not fail behind the refusing proxy.");
  const failure = JSON.stringify(refused.cause);
  assert.ok(proxied.includes("CONNECT github.com:443"), `Proxy saw: ${proxied.join(", ")}. Failure: ${failure}`);
  cases.push("device-code-uses-session-proxy");

  assert.ok(failure.includes(GitHubDeviceFlowError.name), failure);
  assert.ok(failure.includes(sourceText("error.connector.githubOffline")), failure);
  cases.push("proxy-refusal-shows-offline-text");

  const tools = new GitHubMcpProxy({
    upstreamUrl: "https://api.githubcopilot.com/mcp/",
    fetch: sessionFetch,
    secret: () => TOOL_SECRET,
    userToken: () => Effect.succeed("user-token"),
    repositoryToken: () => null,
    canRead: () => Effect.succeed(null),
    refused: () => Effect.void,
    repositoryChanged: () => Effect.void,
  });
  const port = await Effect.runPromise(tools.start(null));
  const answer = await initializeTools(port);
  await Effect.runPromise(tools.stop());
  assert.equal(answer.status, 502, answer.body);
  assert.equal(JSON.parse(answer.body).error, GITHUB_TOOL_SERVER_NETWORK_FAILURE);
  assert.ok(
    proxied.includes("CONNECT api.githubcopilot.com:443"),
    `Proxy saw: ${proxied.join(", ")}. Answer: ${answer.body}`,
  );
  cases.push("tool-server-uses-session-proxy");

  const answered: string[] = [];
  protocol.handle("https", (request) => {
    answered.push(`${request.method} ${request.url}`);
    return Response.json({
      device_code: "device-code",
      user_code: "ABCD-1234",
      verification_uri: "https://github.com/login/device",
      expires_in: 900,
      interval: 5,
    });
  });
  const device = await requestDeviceCode();
  protocol.unhandle("https");
  assert.ok(Exit.isSuccess(device), JSON.stringify(device));
  assert.equal(device.value.userCode, "ABCD-1234");
  assert.deepEqual(answered, ["POST https://github.com/login/device/code"]);
  cases.push("device-code-reads-session-answer");

  await report("passed");
  proxy.close();
  app.exit(0);
}

async function waitForProxyRoute(fixtureSession: Session, url: string, expected: string): Promise<void> {
  const routes: string[] = [];
  while (routes.length < 200) {
    const route = await fixtureSession.resolveProxy(url);
    if (route === expected) return;
    routes.push(route);
  }
  assert.fail(`The session did not send ${url} through ${expected}. Routes: ${[...new Set(routes)].join(", ")}`);
}

function requestDeviceCode() {
  return Effect.runPromiseExit(
    requestGitHubDeviceCode({
      clientId: "github-proxy-e2e",
      fetch: sessionFetch,
      signal: new AbortController().signal,
    }),
  );
}

async function initializeTools(port: number): Promise<{ status: number; body: string }> {
  const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${TOOL_SECRET}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 0,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "github-proxy-e2e", version: "1" },
      },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  return { status: response.status, body: await response.text() };
}

async function report(status: "passed" | "failed"): Promise<void> {
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(
    reportPath,
    `${JSON.stringify({ status, runId, sourceSha, electron: process.versions.electron, cases, proxied }, null, 2)}\n`,
  );
}
