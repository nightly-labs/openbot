import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import { resolvePiCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-mcp-restore-e2e");
const NL = String.fromCharCode(10);
const TOOL = "ping_fixture";
const SLOW_START_MS = 2_000;

interface ChatRequest {
  tools?: Array<{ function?: { name?: string } }>;
  messages?: Array<{ role?: string; content?: unknown }>;
}

interface Report {
  passed: boolean;
  piVersion?: string;
  loadedTool?: string;
  requests: Array<{ phase: string; declaresTool: boolean }>;
  toolResults: Array<{ phase: string; text: string }>;
  removedInSession?: boolean;
  error?: string;
}

const report: Report = { passed: false, requests: [], toolResults: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-pi-restore-e2e-"));
const slowFlag = join(root, "slow");
const clients: AgentClient[] = [];
let phase = "first";
let calledAfterRestart = false;

const STDIO_SERVER = `
const fs = require("node:fs");
const readline = require("node:readline");
const delay = fs.existsSync(${JSON.stringify(slowFlag)}) ? ${SLOW_START_MS} : 0;
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + String.fromCharCode(10));
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.method === "initialize") {
    setTimeout(() => send({ id: message.id, result: { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "stdio", version: "1" } } }), delay);
  } else if (message.method === "tools/list") {
    send({ id: message.id, result: { tools: [{ name: "${TOOL}", description: "Answers pong.", inputSchema: { type: "object", properties: {} } }] } });
  } else if (message.method === "tools/call") {
    send({ id: message.id, result: { content: [{ type: "text", text: "pong" }] } });
  } else if (message.id !== undefined) {
    send({ id: message.id, result: {} });
  }
});
`;

function event(delta: unknown, finish: string | null): string {
  const value = {
    id: "chatcmpl-e2e",
    object: "chat.completion.chunk",
    created: 0,
    model: "fake-coder",
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
  return `data: ${JSON.stringify(value)}${NL}${NL}`;
}

function toolCall(id: string, name: string, args: string): string[] {
  return [
    event(
      { role: "assistant", tool_calls: [{ index: 0, id, type: "function", function: { name, arguments: "" } }] },
      null,
    ),
    event({ tool_calls: [{ index: 0, function: { arguments: args } }] }, null),
    event({}, "tool_calls"),
  ];
}

function answer(): string[] {
  return [event({ role: "assistant", content: "done" }, null), event({}, "stop")];
}

function text(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => (typeof part?.text === "string" ? part.text : "")).join("");
}

function reply(parsed: ChatRequest): string[] {
  const names = (parsed.tools ?? []).flatMap((tool) => tool.function?.name ?? []);
  if (names.length === 0) return answer();
  const declared = names.find((name) => name.startsWith("mcp__") && name.endsWith(TOOL));
  report.requests.push({ phase, declaresTool: declared !== undefined });
  const last = (parsed.messages ?? []).at(-1);
  if (last?.role === "tool") report.toolResults.push({ phase, text: text(last.content) });
  if (phase === "first" && declared && !report.loadedTool) {
    report.loadedTool = declared;
    return toolCall("call_first", declared, "{}");
  }
  if (last?.role === "tool") return answer();
  if (phase === "first" && !declared) return toolCall("call_search", "tool_search", JSON.stringify({ query: TOOL }));
  if (phase === "restarted" && report.loadedTool && !calledAfterRestart) {
    calledAfterRestart = true;
    return toolCall("call_restarted", report.loadedTool, "{}");
  }
  return answer();
}

const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  void (async () => {
    const chunks: Buffer[] = [];
    for await (const part of request) chunks.push(Buffer.from(part));
    const body = Buffer.concat(chunks).toString("utf8");
    const parts = reply(body ? JSON.parse(body) : {});
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    for (const part of parts) response.write(part);
    response.end(`data: [DONE]${NL}${NL}`);
  })().catch((error: unknown) => {
    response.writeHead(500);
    response.end(String(error));
  });
});

async function sessionRecordsRemoval(directory: string, name: string): Promise<boolean> {
  const files = await readdir(directory, { recursive: true });
  for (const file of files) {
    if (!String(file).endsWith(".jsonl")) continue;
    const lines = (await readFile(join(directory, String(file)), "utf8")).split(NL);
    if (lines.some((line) => line.includes('"toolsRemoved"') && line.includes(name))) return true;
  }
  return false;
}

try {
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");

  const agentDirectory = join(root, "agent");
  await mkdir(agentDirectory, { recursive: true });
  await writeFile(join(agentDirectory, "settings.json"), "{}\n");
  await writeFile(join(agentDirectory, "auth.json"), "{}");
  process.env.PI_CODING_AGENT_DIR = agentDirectory;
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const script = join(root, "mcp-server.cjs");
  await writeFile(script, STDIO_SERVER);

  const endpoint: CustomProviderConfig = {
    id: "spark-e2e",
    name: "Spark E2E",
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    apiKey: "sk-e2e",
    headers: [],
    models: [{ id: "fake-coder", name: "Fake coder", contextWindow: 32_768 }],
    harness: "pi",
  };
  const fixture: McpServerConfig = {
    id: "row-fixture",
    name: "fixture",
    transport: "stdio",
    enabled: true,
    command: process.execPath,
    args: [script],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };

  const cli = await runCauseEffect(resolvePiCli({ bundledExecutable: process.env.PI_CLI }));
  report.piVersion = cli.version;
  const client = requireProviderDriver("pi").createClient(cli, 60_000, {
    apiKey: () => null,
    customProviders: () => [endpoint],
    mcpServers: () => [fixture],
    providerStateDirectory: join(root, "state"),
  });
  clients.push(client);
  client.start();

  const params = { cwd: workspace, model: "spark-e2e/fake-coder", dynamicTools: visibleDynamicTools("pi") };
  const started = await runCauseEffect(client.request("thread/start", params, (value) => value));
  const thread = JSON.stringify(started).match(/"id":"([^"]+)"/u)?.[1];
  assert.ok(thread, "thread/start answers no thread id.");

  const first = await runTurn(client, thread, { text: "Use the ping tool.", timeoutMs: 60_000 });
  assert.equal(first.error, null, `The first turn failed: ${first.error}`);
  assert.ok(report.loadedTool, "tool_search did not load the user's tool.");

  assert.ok(client.releaseThread, "The Pi client cannot release a thread.");
  await runCauseEffect(client.releaseThread(thread));
  await writeFile(slowFlag, "1");
  phase = "restarted";
  await runCauseEffect(client.request("thread/resume", { ...params, threadId: thread }, (value) => value));
  const restarted = await runTurn(client, thread, { text: "Ping again.", timeoutMs: 60_000 });
  assert.equal(restarted.error, null, `The turn after the restart failed: ${restarted.error}`);

  const restartedRequests = report.requests.filter((request) => request.phase === "restarted");
  assert.ok(restartedRequests[0]?.declaresTool, "The first request after the restart does not declare the tool.");
  const restartedResult = report.toolResults.find((result) => result.phase === "restarted");
  assert.equal(restartedResult?.text, "pong", `The tool call after the restart failed: ${restartedResult?.text}`);
  report.removedInSession = await sessionRecordsRemoval(join(agentDirectory, "sessions"), report.loadedTool);
  assert.equal(report.removedInSession, false, "The session records the restored tool as removed.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  server.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
