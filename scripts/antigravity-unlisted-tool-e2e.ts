import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { isDynamicToolCall } from "../src/backend/agent/thread-items";
import { resolveDeferredTool, visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { readJsonl, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-unlisted-tool-e2e");
const NL = String.fromCharCode(10);
const PAGE = { title: "Compare", html: "<h1>OTTER</h1>" };

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.28" + NL);
  process.exit(0);
}
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
function handle(message) {
  if (message.id === undefined) return;
  if (message.method === "initialize") {
    write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] } });
    return;
  }
  if (message.method === "session/new") {
    fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ mcpServers: message.params.mcpServers ?? [] }) + NL);
    return write({ id: message.id, result: { sessionId: "s-" + message.id, models } });
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
`;

interface McpServer {
  name: string;
  url: string;
  headers: Array<{ name: string; value: string }>;
}

type Forwarded = Pick<DynamicToolCallParams, "namespace" | "tool" | "arguments">;

interface Report {
  passed: boolean;
  servers?: string[];
  listed?: Record<string, string[]>;
  forwarded: Forwarded[];
  resolved: Record<string, string | null>;
  refused: Record<string, string>;
  error?: string;
}

function asTransport(inner: {
  start(): Promise<void>;
  send: Transport["send"];
  close(): Promise<void>;
  onclose?: (() => void) | undefined;
  onerror?: ((error: Error) => void) | undefined;
  onmessage?: Transport["onmessage"] | undefined;
  setProtocolVersion?: ((version: string) => void) | undefined;
}): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message, extra) => transport.onmessage?.(message, extra);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion?.(version),
  };
  return transport;
}

async function connect(server: McpServer): Promise<Client> {
  const client = new Client({ name: "e2e-antigravity", version: "1.0.0" });
  const headers = Object.fromEntries(server.headers.map((header) => [header.name, header.value]));
  await client.connect(
    asTransport(new StreamableHTTPClientTransport(new URL(server.url), { requestInit: { headers } })),
  );
  return client;
}

function resolvedName(name: string): string | null {
  const params: DynamicToolCallParams = {
    threadId: "thread",
    turnId: "turn",
    callId: "call",
    namespace: "openbot",
    tool: "tool_call",
    arguments: { name, arguments: {} },
  };
  const resolved = resolveDeferredTool(params, "antigravity");
  return resolved ? `${resolved.namespace}.${resolved.tool}` : null;
}

async function refusal(client: Client, name: string): Promise<string> {
  const outcome = await client.callTool({ name, arguments: {} }).then(
    (result) => `answered: ${JSON.stringify(result)}`,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  return outcome;
}

const report: Report = { passed: false, forwarded: [], resolved: {}, refused: {} };
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-unlisted-e2e-"));
const clients: AgentClient[] = [];
const mcpClients: Client[] = [];
process.env.GEMINI_HOME = join(root, "gemini");

try {
  const executable = join(root, "agy", "1.5.28", "bin", "antigravity");
  await mkdir(join(root, "agy", "1.5.28", "bin"), { recursive: true });
  await writeFile(executable, FAKE_AGY);
  await chmod(executable, 0o755);
  const cli: AgentCliInfo = { executable, version: "1.5.28", source: "managed" };
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const log = join(root, "sessions.jsonl");
  process.env.FAKE_AGY_LOG = log;

  const client = requireProviderDriver("antigravity").createClient(cli, 10_000, {
    ...NO_PROVIDER_CREDENTIALS,
    providerTempDirectory: join(root, "temp"),
  });
  clients.push(client);
  client.on("request", (request) => {
    if (request.method !== "item/tool/call" || !isDynamicToolCall(request.params)) return;
    const { namespace, tool, arguments: args } = request.params;
    report.forwarded.push({ namespace, tool, arguments: args });
    client.respond(request.id, {
      success: true,
      contentItems: [{ type: "inputText", text: JSON.stringify({ status: "shown" }) }],
    });
  });
  client.start();
  await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, dynamicTools: visibleDynamicTools("antigravity") },
      (value) => value,
    ),
  );

  const sessions = await readJsonl<{ mcpServers: McpServer[] }>(log);
  const session = sessions.find((candidate) => candidate.mcpServers.length > 0);
  assert.ok(session, `No session/new request has MCP servers: ${JSON.stringify(sessions)}`);
  report.servers = session.mcpServers.map((server) => server.name);
  const openbotServer = session.mcpServers.find((server) => server.name === "openbot");
  const browserServer = session.mcpServers.find((server) => server.name === "openbot_browser");
  assert.ok(openbotServer, `No openbot server: ${report.servers.join(", ")}`);
  assert.ok(browserServer, `No openbot_browser server: ${report.servers.join(", ")}`);
  const openbot = await connect(openbotServer);
  mcpClients.push(openbot);
  const browser = await connect(browserServer);
  mcpClients.push(browser);

  report.listed = {
    openbot: (await openbot.listTools()).tools.map((tool) => tool.name),
    openbot_browser: (await browser.listTools()).tools.map((tool) => tool.name),
  };
  assert.ok(!report.listed.openbot?.includes("html_render"), "The short tool list stays short.");
  assert.ok(!report.listed.openbot_browser?.includes("press"), "The short browser tool list stays short.");

  const rendered = await openbot.callTool({ name: "html_render", arguments: PAGE });
  assert.notEqual(rendered.isError, true, `html_render failed: ${JSON.stringify(rendered)}`);
  const pressed = await browser.callTool({ name: "press", arguments: { tabId: "tab-1", key: "Enter" } });
  assert.notEqual(pressed.isError, true, `press failed: ${JSON.stringify(pressed)}`);

  assert.deepEqual(report.forwarded, [
    { namespace: "openbot", tool: "tool_call", arguments: { name: "openbot.html_render", arguments: PAGE } },
    {
      namespace: "openbot",
      tool: "tool_call",
      arguments: { name: "openbot_browser.press", arguments: { tabId: "tab-1", key: "Enter" } },
    },
  ]);
  const [renderCall] = report.forwarded;
  assert.ok(renderCall);
  const resolved = resolveDeferredTool(
    { threadId: "thread", turnId: "turn", callId: "call", ...renderCall },
    "antigravity",
  );
  assert.equal(resolved && `${resolved.namespace}.${resolved.tool}`, "openbot.html_render");
  assert.deepEqual(resolved?.arguments, PAGE, "The page reaches html_render unchanged.");

  for (const name of ["web_search", "made_up_tool"]) {
    const refused = await refusal(openbot, name);
    report.refused[name] = refused;
    assert.match(refused, new RegExp(`Unknown openbot tool: ${name}`), `${name} keeps today's refusal.`);
  }
  assert.equal(report.forwarded.length, 2, "A refused name reaches no tool.");

  for (const name of ["html_render", "openbot.html_render", "snapshot", "press", "made_up_tool"])
    report.resolved[name] = resolvedName(name);
  assert.equal(report.resolved.html_render, "openbot.html_render", "tool_call takes a plain OpenBot tool name.");
  assert.equal(report.resolved["openbot.html_render"], "openbot.html_render");
  assert.equal(report.resolved.snapshot, null, "A plain browser tool name stays unresolved.");
  assert.equal(report.resolved.press, null, "A plain browser tool name stays unresolved.");
  assert.equal(report.resolved.made_up_tool, null);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Promise.all(mcpClients.map((client) => client.close().catch(() => undefined)));
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
