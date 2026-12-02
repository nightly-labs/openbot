import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, session } from "electron";
import { routeOnePasswordFetchThroughSession } from "../src/main/onepassword-fetch";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");
const sourceSha = argument("source-sha");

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
  app.setPath("userData", join(fixtureRoot, "profile"));
  await app.whenReady();
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const address = proxy.address();
  assert.ok(address !== null && typeof address === "object");
  await session.defaultSession.setProxy({ proxyRules: `127.0.0.1:${address.port}` });
  const original = globalThis.fetch;
  const restore = routeOnePasswordFetchThroughSession();
  const sdkCore = createRequire(join(process.cwd(), "package.json"))("@1password/sdk-core");
  assert.ok(typeof sdkCore === "object" && sdkCore !== null);
  const sdkFetch = Object.entries(sdkCore).find(
    ([name, binding]) => name.startsWith("__wbg_fetch_") && typeof binding === "function" && binding.length === 1,
  )?.[1];
  assert.ok(typeof sdkFetch === "function", "The 1Password SDK fetch binding was not found.");

  const sdkRequest = new Request("https://my.1password.com/api/v3/auth/start", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new TextEncoder().encode("{}"),
  });
  await assert.rejects(Promise.resolve(sdkFetch(sdkRequest)));
  assert.ok(proxied.includes("CONNECT my.1password.com:443"), `Proxy saw: ${proxied.join(", ")}`);
  cases.push("sdk-request-uses-session-proxy");

  await assert.rejects(globalThis.fetch(new URL("https://b5n.1password.eu/api/v1/ping")));
  assert.ok(proxied.includes("CONNECT b5n.1password.eu:443"), `Proxy saw: ${proxied.join(", ")}`);
  cases.push("regional-host-uses-session-proxy");

  await assert.rejects(globalThis.fetch("https://my.1password.com.openbot-check.invalid/"));
  await assert.rejects(globalThis.fetch("https://openbot-check.invalid/1password.com"));
  assert.ok(!proxied.some((line) => line.includes("openbot-check")), `Proxy saw: ${proxied.join(", ")}`);
  cases.push("other-hosts-keep-direct-fetch");

  restore();
  assert.equal(globalThis.fetch, original);
  cases.push("restore-keeps-original-fetch");

  await report("passed");
  proxy.close();
  app.exit(0);
}

async function report(status: "passed" | "failed"): Promise<void> {
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(
    reportPath,
    `${JSON.stringify({ status, runId, sourceSha, electron: process.versions.electron, cases, proxied }, null, 2)}\n`,
  );
}
