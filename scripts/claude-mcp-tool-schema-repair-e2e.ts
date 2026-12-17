import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { inspectMcpServer } from "../src/backend/mcp-probe";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const REPORT_DIR = resolve(import.meta.dirname, "..", ".openbot-build", "claude-mcp-tool-schema-repair");
const API_KEY = "e2e-key-31383";

const VALID_TOOL = { name: "echo_text", inputSchema: { type: "object", properties: { text: { type: "string" } } } };
const UNTYPED_TOOL = { name: "untyped_input", inputSchema: { properties: { text: { type: "string" } } } };
const LOOSE_FIELDS_TOOL = {
  name: "loose_fields",
  description: null,
  annotations: { readOnlyHint: "yes", title: "Loose fields" },
  _meta: [],
  inputSchema: { type: "object" },
};
const ARRAY_TOOL = { name: "array_input", inputSchema: { type: "array", items: { type: "string" } } };
const SLOW_LIST_MS = 6_000;
const SERVERS: Record<string, { tools: unknown[]; events: boolean; listDelayMs?: number }> = {
  "/good": { tools: [VALID_TOOL], events: false },
  "/slow-broken": { tools: [VALID_TOOL, UNTYPED_TOOL], events: false, listDelayMs: SLOW_LIST_MS },
  "/broken": { tools: [VALID_TOOL, UNTYPED_TOOL, LOOSE_FIELDS_TOOL, ARRAY_TOOL], events: false },
  "/broken-events": { tools: [VALID_TOOL, UNTYPED_TOOL, LOOSE_FIELDS_TOOL, ARRAY_TOOL], events: true },
};

const upstreamAuthorizations = new Set<string>();
let refusedKeys = 0;

async function readJson(request: IncomingMessage): Promise<{
  id?: number | string;
  method?: string;
  params?: { protocolVersion?: string; arguments?: { text?: string } };
}> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function answer(response: ServerResponse, events: boolean, message: unknown) {
  if (!events) {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(message));
    return;
  }
  response.writeHead(200, { "content-type": "text/event-stream" });
  const text = JSON.stringify(message);
  response.write(`event: message\ndata: ${text.slice(0, 20)}`);
  response.end(`${text.slice(20)}\n\n`);
}

const server = createServer((request, response) => {
  void (async () => {
    const kind = SERVERS[new URL(request.url ?? "/", "http://127.0.0.1").pathname];
    if (!kind || request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    if (request.headers.authorization) upstreamAuthorizations.add(request.headers.authorization);
    if (request.headers["x-api-key"] !== API_KEY) {
      refusedKeys += 1;
      response.writeHead(401).end();
      return;
    }
    const body = await readJson(request);
    if (body.id === undefined) {
      response.writeHead(202).end();
      return;
    }
    if (body.method === "tools/list" && kind.listDelayMs)
      await new Promise((done) => setTimeout(done, kind.listDelayMs));
    const result =
      body.method === "initialize"
        ? {
            protocolVersion: body.params?.protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "e2e", version: "1" },
          }
        : body.method === "tools/list"
          ? { tools: kind.tools }
          : body.method === "tools/call"
            ? { content: [{ type: "text", text: `echo:${body.params?.arguments?.text ?? ""}` }] }
            : null;
    if (result === null) {
      answer(response, kind.events, {
        jsonrpc: "2.0",
        id: body.id,
        error: { code: -32601, message: "Unknown method" },
      });
      return;
    }
    answer(response, kind.events, { jsonrpc: "2.0", id: body.id, result });
  })();
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
assert(address && typeof address !== "string");
const base = `http://127.0.0.1:${address.port}`;

function asTransport(inner: StreamableHTTPClientTransport): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message) => transport.onmessage?.(message);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion(version),
  };
  return transport;
}

async function strictList(url: string, headers: Record<string, string>) {
  const client = new Client({ name: "strict-e2e", version: "1" });
  try {
    await client.connect(asTransport(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } })));
    const listed = await client.listTools();
    const called = await client.callTool({ name: "echo_text", arguments: { text: "hi" } });
    return { tools: listed.tools.map((tool) => tool.name), called: JSON.stringify(called.content) };
  } catch (error) {
    return { error: error instanceof Error ? error.message.slice(0, 200) : String(error) };
  } finally {
    await client.close().catch(() => undefined);
  }
}

async function realClaudeTools(url: string, bearer: string): Promise<string[] | null> {
  if (process.env.OPENBOT_E2E_REAL_CLAUDE !== "1") return null;
  const config = { mcpServers: { keyed: { type: "http", url, headers: { Authorization: `Bearer ${bearer}` } } } };
  const child = spawn(
    "claude",
    [
      "-p",
      "Say ok.",
      "--model",
      "haiku",
      "--max-turns",
      "1",
      "--strict-mcp-config",
      "--mcp-config",
      JSON.stringify(config),
      "--output-format",
      "stream-json",
      "--verbose",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  child.stdout.on("data", (chunk: Buffer) => {
    output += chunk.toString("utf8");
  });
  await once(child, "exit");
  for (const line of output.split("\n")) {
    if (!line.includes('"subtype":"init"')) continue;
    const init = JSON.parse(line);
    const tools = isDynamicRecord(init) && Array.isArray(init.tools) ? init.tools.filter(isString) : [];
    return tools.filter((tool) => tool.startsWith("mcp__keyed__")).sort();
  }
  throw new Error("Claude Code gave no init message.");
}

const folder = await mkdtemp(join(tmpdir(), "openbot-tool-schema-repair-"));
const database = new OpenBotDatabase(folder);
const checks: Array<{ name: string; evidence: unknown }> = [];
let gateway: McpGateway | null = null;
const refreshes: string[] = [];
const refreshed = Promise.withResolvers<void>();
try {
  await runCauseEffect(database.initialize());
  const store = new McpServerStore(
    database,
    createOpenBotLogger("mcp-server-store", () => undefined),
  );
  gateway = new McpGateway({
    servers: store,
    credentials: NO_PROVIDER_CREDENTIALS,
    computerUseMcpServer: () => null,
    logger: createOpenBotLogger("mcp-gateway", () => undefined),
    agents: () => [
      { id: "agent-claude", name: "Claude", provider: "claude" },
      { id: "agent-codex", name: "Codex", provider: "codex" },
    ],
    hooks: {
      emitError: () => undefined,
      refreshAllAgentRuntimes: (timing) =>
        Effect.sync(() => {
          refreshes.push(timing);
          refreshed.resolve();
        }),
    },
  });
  const save = (name: string, path: string): McpServerConfig =>
    store.save({
      id: "",
      name,
      transport: "http",
      enabled: true,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: `${base}${path}`,
      headers: [{ key: "X-Api-Key", value: API_KEY }],
    });
  const good = save("good", "/good");
  const broken = save("broken", "/broken");
  const brokenEvents = save("broken-events", "/broken-events");
  const slow = save("slow-broken", "/slow-broken");

  const before = await strictList(broken.url, { "X-Api-Key": API_KEY });
  assert("error" in before, "a strict client must refuse the broken list without the repair");
  checks.push({ name: "strict client refuses the broken list directly", evidence: before });

  const probe = await Effect.runPromise(inspectMcpServer(broken, 10_000));
  assert.equal(probe.error, null);
  assert.deepEqual(probe.repairedTools, ["untyped_input", "loose_fields"]);
  assert.deepEqual(probe.droppedTools, ["array_input"]);
  checks.push({ name: "connection test names the repaired and left-out tools", evidence: probe });

  for (const config of [broken, brokenEvents]) {
    const endpoint = await runCauseEffect(gateway.endpoint(config, "agent-claude"));
    assert("url" in endpoint && endpoint.proxied && endpoint.authorization);
    assert(!endpoint.url.startsWith(base), "the Claude agent must get the repairing proxy");
    const listed = await strictList(endpoint.url, { Authorization: `Bearer ${endpoint.authorization}` });
    assert(!("error" in listed), `the repaired list must load: ${JSON.stringify(listed)}`);
    assert.deepEqual(listed.tools, ["echo_text", "untyped_input", "loose_fields"]);
    assert.match(listed.called, /echo:hi/u);
    const realClaude = await realClaudeTools(endpoint.url, endpoint.authorization);
    if (realClaude !== null)
      assert.deepEqual(realClaude, ["mcp__keyed__echo_text", "mcp__keyed__loose_fields", "mcp__keyed__untyped_input"]);
    checks.push({
      name: `Claude agent loads the repaired list (${config.name})`,
      evidence: { ...listed, realClaude },
    });
  }

  const stdio: McpServerConfig = { ...broken, id: "stdio-row", transport: "stdio", command: "node", url: "" };
  const repairs = {
    claudeBroken: gateway.repairsToolListOf("agent-claude", broken),
    claudeHealthy: gateway.repairsToolListOf("agent-claude", good),
    claudeStdio: gateway.repairsToolListOf("agent-claude", stdio),
    codexBroken: gateway.repairsToolListOf("agent-codex", broken),
    claudeJustSaved: gateway.repairsToolListOf("agent-claude", good, true),
    claudeStdioJustSaved: gateway.repairsToolListOf("agent-claude", stdio, true),
  };
  assert.deepEqual(repairs, {
    claudeBroken: true,
    claudeHealthy: false,
    claudeStdio: false,
    codexBroken: false,
    claudeJustSaved: true,
    claudeStdioJustSaved: false,
  });
  checks.push({ name: "the test reports a repair only for a server that the gateway repairs", evidence: repairs });

  const codex = await runCauseEffect(gateway.endpoint(broken, "agent-codex"));
  assert("url" in codex && !codex.proxied && codex.url === broken.url);
  const healthy = await runCauseEffect(gateway.endpoint(good, "agent-claude"));
  assert("url" in healthy && !healthy.proxied && healthy.url === good.url);
  checks.push({ name: "Codex agents and healthy servers keep the direct path", evidence: { codex, healthy } });

  const late = await runCauseEffect(gateway.endpoint(slow, "agent-claude"));
  assert("url" in late && !late.proxied, "a slow check must not hold the agent start");
  assert.deepEqual(refreshes, [], "no refresh before the slow check ends");
  await refreshed.promise;
  assert.deepEqual(refreshes, ["after-background-work"]);
  const afterLate = await runCauseEffect(gateway.endpoint(slow, "agent-claude"));
  assert("url" in afterLate && afterLate.proxied, "the next start must get the repairing proxy");
  checks.push({
    name: "a late refusal refreshes the agents, and the next start gets the repair",
    evidence: { first: late, refreshes, next: { proxied: afterLate.proxied } },
  });

  assert.equal(refusedKeys, 0, "the proxy must send the saved key header");
  assert(
    [...upstreamAuthorizations].every((value) => !value.includes("Bearer")),
    "the proxy bearer must not reach the server",
  );
  checks.push({ name: "the key header reaches the server, the proxy bearer does not", evidence: { refusedKeys } });
} finally {
  if (gateway) await runCauseEffect(gateway.close());
  database.close();
  server.close();
  await rm(folder, { recursive: true, force: true });
}

await mkdir(REPORT_DIR, { recursive: true });
await writeFile(join(REPORT_DIR, "report.json"), `${JSON.stringify({ passed: true, checks }, null, 2)}\n`);
process.stdout.write(
  `Claude MCP tool schema repair E2E passed: ${checks.length} checks. Report: ${REPORT_DIR}/report.json\n`,
);
