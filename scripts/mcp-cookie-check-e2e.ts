import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { testMcpServer } from "../src/backend/mcp-probe";

const COOKIE = "__arcsjs=e2e-challenge-value";

const MODES = ["cookie-check", "plain-redirect", "other-address", "elsewhere"] as const;

type Mode = (typeof MODES)[number];

function isMode(value: string): value is Mode {
  return MODES.some((mode) => mode === value);
}

const hits: Record<Mode, number> = { "cookie-check": 0, "plain-redirect": 0, "other-address": 0, elsewhere: 0 };

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    const url = new URL(request.url);
    const mode = url.pathname.slice(1);
    if (!isMode(mode)) return new Response(null, { status: 404 });
    hits[mode] += 1;
    if (mode === "cookie-check" && !(request.headers.get("cookie") ?? "").includes(COOKIE))
      return new Response(null, { status: 307, headers: { location: request.url, "set-cookie": `${COOKIE}; Path=/` } });
    if (mode === "plain-redirect") return new Response(null, { status: 307, headers: { location: request.url } });
    if (mode === "other-address")
      return new Response(null, {
        status: 307,
        headers: { location: `${url.origin}/elsewhere`, "set-cookie": `${COOKIE}; Path=/` },
      });
    return new Response(null, { status: 404 });
  },
});

function httpConfig(mode: Mode): McpServerConfig {
  return {
    id: `cookie-${mode}`,
    name: `cookie_${mode}`,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `http://127.0.0.1:${server.port}/${mode}`,
    headers: [],
  };
}

try {
  const test = (mode: Mode) => runCauseEffect(testMcpServer(httpConfig(mode), 10_000, undefined, undefined, "here"));
  const cookieCheck = await test("cookie-check");
  const plainRedirect = await test("plain-redirect");
  const otherAddress = await test("other-address");

  const message = sourceText("error.backend.mcpServerCookieCheck");
  assert.deepEqual(cookieCheck, { toolCount: 0, error: message });
  assert.ok(!message.includes(COOKIE));
  assert.notEqual(plainRedirect.error, message, "a redirect with no cookie keeps its own message");
  assert.notEqual(otherAddress.error, message, "a redirect to another address keeps its own message");
  assert.ok(plainRedirect.error && otherAddress.error);

  const report = { cookieCheck, plainRedirect, otherAddress, hits };
  const out = resolve(".openbot-build/mcp-cookie-check-e2e.json");
  await mkdir(resolve(".openbot-build"), { recursive: true });
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\nPASS - ${out}\n`);
} finally {
  server.stop(true);
}
