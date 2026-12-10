import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { MuseAgentClient } from "../src/backend/muse-client";
import { readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-signed-in-recursive-schema-e2e");

const PROXY_TOKEN = "local-proxy-token";
const UPSTREAM_TOKEN = "upstream-access-token";

const museFixture = `#!${process.execPath}
const fs = require("node:fs");
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "signed-in-schema-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    fs.appendFileSync(process.env.FIXTURE_LOG, JSON.stringify({ method: message.method,
      servers: Object.keys((p.config || {}).mcpServers || {}) }) + "\\n");
    return result({ session: { sessionId: p.sessionId } });
  }
  send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
});
`;

const RECURSIVE_SCHEMA = {
  type: "object",
  properties: { tool_config: { $ref: "#/$defs/Node" } },
  $defs: { Node: { type: "object", properties: { children: { type: "array", items: { $ref: "#/$defs/Node" } } } } },
};

interface Report {
  passed: boolean;
  sessions: { method: string; servers: string[] }[];
  drops: McpServerDrop[][];
  requests: string[];
}

const report: Report = { passed: false, sessions: [], drops: [], requests: [] };

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function answer(response: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
  response.writeHead(status, body === undefined ? headers : { "content-type": "application/json", ...headers });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

const server = createServer((request, response) => {
  void (async () => {
    const path = request.url ?? "";
    const authorization = request.headers.authorization ?? "none";
    report.requests.push(`${request.method} ${path} ${authorization}`);
    const expected = path === "/proxy" ? `Bearer ${PROXY_TOKEN}` : `Bearer ${UPSTREAM_TOKEN}`;
    if (authorization !== expected)
      return answer(response, 401, { error: "invalid_token" }, { "www-authenticate": 'Bearer error="invalid_token"' });
    if (request.method !== "POST") return answer(response, 405);
    const message = JSON.parse(await readBody(request));
    if (!("id" in message)) return answer(response, 202);
    const result =
      message.method === "initialize"
        ? {
            protocolVersion: message.params.protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "signed-in-app", version: "1" },
          }
        : {
            tools: [
              { name: "list_voices", inputSchema: { type: "object" } },
              { name: "agents_create_tool", inputSchema: RECURSIVE_SCHEMA },
            ],
          };
    answer(response, 200, { jsonrpc: "2.0", id: message.id, result });
  })();
});

const root = await mkdtemp(join(tmpdir(), "openbot-muse-signed-in-schema-e2e-"));
const clients: AgentClient[] = [];

try {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("The fake MCP server has no port.");
  const base = `http://127.0.0.1:${address.port}`;
  const executable = join(root, "muse-fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  const sessionLog = join(root, "sessions.jsonl");
  await mkdir(workspace);
  await mkdir(home);
  await writeFile(executable, museFixture);
  await chmod(executable, 0o700);
  const app: McpServerConfig = {
    id: "elevenlabs",
    name: "elevenlabs",
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `${base}/upstream`,
    headers: [],
  };
  const client = new MuseAgentClient(
    { executable, version: "fixture" },
    {
      apiKey: () => null,
      requestTimeoutMs: 30_000,
      env: {
        ...process.env,
        HOME: home,
        TMPDIR: root,
        FIXTURE_LOG: sessionLog,
        FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT,
      },
      mcpServers: () => [app],
      mcpEndpoint: () => Effect.succeed({ url: `${base}/proxy`, authorization: PROXY_TOKEN, proxied: true }),
      reportMcpDrops: (_provider, drops) => {
        report.drops.push([...drops]);
      },
    },
  );
  clients.push(client);
  client.start();
  await startThread(client, { cwd: workspace, runtimeWorkspaceRoots: [workspace], developerInstructions: "Test." });
  await runCauseEffect(client.stop());

  report.sessions = await readJsonl<{ method: string; servers: string[] }>(sessionLog);
  assert.equal(report.sessions.length, 1, "The session starts.");
  assert.deepEqual(report.sessions[0]?.servers, [], "A signed-in app with a schema loop stays away from Muse.");
  assert.deepEqual(
    report.drops.flat().map((drop) => [drop.name, drop.reason, drop.detail]),
    [["elevenlabs", "unsupported_schema", "agents_create_tool"]],
    "The left-out app is named with the tool that has the loop.",
  );
  assert.ok(
    report.requests.some((line) => line.startsWith("POST /proxy ")),
    "The check reads the tools through the sign-in proxy, as Muse does.",
  );
  assert.ok(
    report.requests.every((line) => !line.includes(PROXY_TOKEN) || line.includes(" /proxy ")),
    "The local proxy token never goes to the app's own address.",
  );
  report.passed = true;
} finally {
  await stopClients(clients);
  server.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify({ passed: report.passed, out: join(OUT, "report.json") })}\n`);
