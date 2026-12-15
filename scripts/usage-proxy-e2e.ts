import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import { join, resolve } from "node:path";
import { Cause, Effect, Exit } from "effect";
import { readOpenCodeGoUsage } from "../src/backend/opencode-usage";
import { withUsageFetch } from "../src/backend/usage-fetch";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-go-usage-e2e");
const TUNNELED_HOST = "usage.test:80";
const PROXY_SECRET = "proxy-secret-value";

interface FetchCase {
  readonly status: number | null;
  readonly proxied: readonly string[];
  readonly targetHits: number;
}

interface Report {
  passed: boolean;
  runtime: string;
  proxied?: FetchCase;
  lowercaseVariable?: FetchCase;
  allProxyFallback?: FetchCase;
  noProxyMatch?: FetchCase;
  noProxyEverything?: FetchCase;
  addressWithoutScheme?: FetchCase;
  httpsWithOnlyHttpProxy?: FetchCase;
  httpsWithSocksProxy?: FetchCase;
  loopbackDirect?: FetchCase;
  socksIgnored?: FetchCase;
  noProxyVariables?: FetchCase;
  openCodeReader?: { proxied: readonly string[]; proxyAuthorization: boolean; failureHidesSecret: boolean };
}

const report: Report = { passed: false, runtime: `node ${process.versions.node}` };

let targetHits = 0;
const target = http.createServer((_request, response) => {
  targetHits += 1;
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ ok: true }));
});

let proxied: string[] = [];
let proxyAuthorizations: string[] = [];
const proxy = http.createServer((_request, response) => {
  response.writeHead(405);
  response.end();
});
proxy.on("connect", (request: http.IncomingMessage, client: net.Socket, head: Buffer) => {
  proxied.push(request.url ?? "");
  proxyAuthorizations.push(request.headers["proxy-authorization"] ?? "");
  if (request.url !== TUNNELED_HOST) {
    client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    return;
  }
  const upstream = net.connect(port(target), "127.0.0.1", () => {
    client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    upstream.write(head);
    upstream.pipe(client);
    client.pipe(upstream);
  });
  upstream.on("error", () => client.destroy());
  client.on("error", () => upstream.destroy());
});

function port(server: http.Server): number {
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return address.port;
}

function listen(server: http.Server): Promise<void> {
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done()));
}

async function fetchCase(env: NodeJS.ProcessEnv, url: string): Promise<FetchCase> {
  proxied = [];
  proxyAuthorizations = [];
  targetHits = 0;
  const status = await Effect.runPromise(
    withUsageFetch(env, (fetch) =>
      Effect.tryPromise(() => fetch(url, { headers: {}, signal: AbortSignal.timeout(10_000) })).pipe(
        Effect.map((response) => response.status),
        Effect.orElseSucceed(() => null),
      ),
    ),
  );
  return { status, proxied, targetHits };
}

try {
  await listen(target);
  await listen(proxy);
  const proxyUrl = `http://127.0.0.1:${port(proxy)}`;
  const tunneledUrl = `http://${TUNNELED_HOST.replace(/:80$/u, "")}/usage`;
  const loopbackUrl = `http://127.0.0.1:${port(target)}/usage`;

  report.proxied = await fetchCase({ HTTP_PROXY: proxyUrl }, tunneledUrl);
  assert.equal(report.proxied.status, 200, "a usage request goes through HTTP_PROXY");
  assert.deepEqual(report.proxied.proxied, [TUNNELED_HOST]);
  assert.equal(report.proxied.targetHits, 1);

  report.lowercaseVariable = await fetchCase({ http_proxy: proxyUrl }, tunneledUrl);
  assert.deepEqual(report.lowercaseVariable.proxied, [TUNNELED_HOST], "the lowercase variable is read");

  report.allProxyFallback = await fetchCase({ ALL_PROXY: proxyUrl }, tunneledUrl);
  assert.deepEqual(report.allProxyFallback.proxied, [TUNNELED_HOST], "ALL_PROXY is the fallback");

  report.noProxyMatch = await fetchCase({ HTTP_PROXY: proxyUrl, NO_PROXY: "usage.test" }, tunneledUrl);
  assert.deepEqual(report.noProxyMatch.proxied, [], "NO_PROXY keeps the request off the proxy");

  report.noProxyEverything = await fetchCase({ HTTP_PROXY: proxyUrl, NO_PROXY: "*" }, tunneledUrl);
  assert.deepEqual(report.noProxyEverything.proxied, [], "NO_PROXY=* keeps every request off the proxy");

  report.addressWithoutScheme = await fetchCase({ HTTP_PROXY: proxyUrl.replace("http://", "") }, tunneledUrl);
  assert.equal(report.addressWithoutScheme.status, 200, "a proxy address with no scheme is an http proxy");
  assert.deepEqual(report.addressWithoutScheme.proxied, [TUNNELED_HOST]);

  const httpsUrl = "https://usage.test/usage";
  report.httpsWithOnlyHttpProxy = await fetchCase({ HTTP_PROXY: proxyUrl }, httpsUrl);
  assert.deepEqual(report.httpsWithOnlyHttpProxy.proxied, [], "HTTP_PROXY does not carry an https request");

  report.httpsWithSocksProxy = await fetchCase({ HTTPS_PROXY: "socks5://127.0.0.1:1", HTTP_PROXY: proxyUrl }, httpsUrl);
  assert.deepEqual(report.httpsWithSocksProxy.proxied, [], "a SOCKS HTTPS_PROXY keeps an https request direct");

  report.loopbackDirect = await fetchCase({ HTTP_PROXY: proxyUrl }, loopbackUrl);
  assert.equal(report.loopbackDirect.status, 200, "a loopback request goes direct");
  assert.deepEqual(report.loopbackDirect.proxied, []);

  report.socksIgnored = await fetchCase({ ALL_PROXY: "socks5://127.0.0.1:1" }, loopbackUrl);
  assert.equal(report.socksIgnored.status, 200, "a SOCKS proxy is ignored, as before");

  report.noProxyVariables = await fetchCase({}, loopbackUrl);
  assert.equal(report.noProxyVariables.status, 200);
  assert.deepEqual(report.noProxyVariables.proxied, []);

  proxied = [];
  proxyAuthorizations = [];
  const exit = await Effect.runPromiseExit(
    readOpenCodeGoUsage("fake-key", { HTTPS_PROXY: `http://user:${PROXY_SECRET}@127.0.0.1:${port(proxy)}` }),
  );
  assert.ok(Exit.isFailure(exit), "a refused proxy tunnel fails the OpenCode usage read");
  const failure = Cause.pretty(exit.cause);
  report.openCodeReader = {
    proxied,
    proxyAuthorization: proxyAuthorizations[0] === `Basic ${Buffer.from(`user:${PROXY_SECRET}`).toString("base64")}`,
    failureHidesSecret: !failure.includes(PROXY_SECRET),
  };
  assert.deepEqual(proxied, ["opencode.ai:443"], "the OpenCode usage read goes through HTTPS_PROXY");
  assert.ok(report.openCodeReader.proxyAuthorization, "the proxy gets the credentials of its address");
  assert.ok(report.openCodeReader.failureHidesSecret, "the failure text does not show the proxy password");

  report.passed = true;
} finally {
  target.close();
  proxy.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "proxy-report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
