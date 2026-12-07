import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveOpencodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-mcp-access-narrow");
const ENDPOINT = "spark";
const MODEL = "agent-model";
const AGENT = "agent-wording";
const TOKEN = "e2e-token";
const TOOL = "getBrandSettings";
const run = promisify(execFile);

interface Step {
  step: string;
  called: string;
  result: string | null;
  holdsRetiredMcpServers: boolean;
}

interface Report {
  passed: boolean;
  openCodeVersion?: string;
  steps: Step[];
  error?: string;
}

const report: Report = { passed: false, steps: [] };

async function readBody(request: IncomingMessage): Promise<DynamicRecord | null> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  const parsed = text ? JSON.parse(text) : null;
  return isRecord(parsed) ? parsed : null;
}

function sse(response: ServerResponse, delta: unknown, finish: string): void {
  const chunk = (value: unknown, reason: string | null) =>
    `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [{ index: 0, delta: value, finish_reason: reason }] })}\n\n`;
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk(delta, null));
  response.write(chunk({}, finish));
  response.end("data: [DONE]\n\n");
}

let target = "";
let calls = 0;
const toolResults: string[] = [];
const model = createServer((request, response) => {
  void (async () => {
    const body = await readBody(request);
    const last = getArray(body, "messages").at(-1);
    const content = isRecord(last) ? last.content : undefined;
    const tools = getArray(body, "tools").flatMap((tool) => getString(getRecord(tool, "function"), "name") ?? []);
    if (getString(last, "role") === "tool") {
      toolResults.push(typeof content === "string" ? content : JSON.stringify(content ?? ""));
      sse(response, { role: "assistant", content: "done" }, "stop");
      return;
    }
    if (!tools.includes("execute")) {
      sse(response, { role: "assistant", content: "Title" }, "stop");
      return;
    }
    calls += 1;
    const code = `return JSON.stringify(await tools[${JSON.stringify(target)}][${JSON.stringify(TOOL)}]({}))`;
    sse(
      response,
      {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: `call_${calls}`,
            type: "function",
            function: { name: "execute", arguments: JSON.stringify({ code }) },
          },
        ],
      },
      "tool_calls",
    );
  })().catch((error: unknown) => {
    response.writeHead(500);
    response.end(String(error));
  });
});

function mcpServer(account: string): Server {
  return createServer((request, response) => {
    void (async () => {
      if (request.headers.authorization !== `Bearer ${TOKEN}`) {
        response.writeHead(401).end();
        return;
      }
      if (request.method !== "POST") {
        response.writeHead(405).end();
        return;
      }
      const message = await readBody(request);
      const id = message?.id;
      if (id === undefined) {
        response.writeHead(202).end();
        return;
      }
      const method = getString(message, "method");
      const result =
        method === "initialize"
          ? {
              protocolVersion: getString(getRecord(message, "params"), "protocolVersion"),
              capabilities: { tools: {} },
              serverInfo: { name: account, version: "1" },
            }
          : method === "tools/list"
            ? { tools: [{ name: TOOL, description: "Brands.", inputSchema: { type: "object", properties: {} } }] }
            : method === "tools/call"
              ? { content: [{ type: "text", text: `account:${account}` }] }
              : {};
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
    })().catch((error: unknown) => {
      response.writeHead(500);
      response.end(String(error));
    });
  });
}

async function freePort(): Promise<number> {
  const probe = createTcpServer();
  await new Promise<void>((listening) => probe.listen(0, "127.0.0.1", listening));
  const address = probe.address();
  await new Promise<void>((closed) => probe.close(() => closed()));
  if (!address || typeof address === "string") throw new Error("The port probe has no port.");
  return address.port;
}

function httpServer(id: string, name: string, port: number): McpServerConfig {
  return {
    id,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `http://127.0.0.1:${port}/mcp`,
    headers: [{ key: "Authorization", value: `Bearer ${TOKEN}` }],
  };
}

async function callTool(client: AgentClient, cwd: string, server: string, step: string): Promise<string | null> {
  target = server;
  const before = toolResults.length;
  const response = await runCauseEffect(
    client.request("thread/start", { cwd, model: `${ENDPOINT}/${MODEL}`, openbotAgentId: AGENT }, (value) => value),
  );
  const thread = getString(getRecord(response, "thread"), "id");
  if (!thread) throw new Error("thread/start answers no thread id.");
  const turn = await runTurn(client, thread, { text: "Read the brands.", timeoutMs: 120_000 });
  assert.equal(turn.error, null, `The turn failed: ${turn.error}`);
  const result = toolResults[before] ?? null;
  report.steps.push({
    step,
    called: server,
    result,
    holdsRetiredMcpServers: client.holdsRetiredMcpServers?.() === true,
  });
  return result;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-mcp-access-narrow-"));
const clients: AgentClient[] = [];
const ottimoPort = await freePort();
const wordingPort = await freePort();
const ottimo = mcpServer("ottimo");
const wording = mcpServer("wording");
let cliPath: string | null = null;
try {
  await new Promise<void>((listening) => model.listen(0, "127.0.0.1", listening));
  await new Promise<void>((listening) => ottimo.listen(ottimoPort, "127.0.0.1", listening));
  await new Promise<void>((listening) => wording.listen(wordingPort, "127.0.0.1", listening));
  const address = model.address();
  if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");
  for (const [name, folder] of [
    ["HOME", "home"],
    ["XDG_CONFIG_HOME", "config"],
    ["XDG_DATA_HOME", "data"],
    ["XDG_STATE_HOME", "state"],
    ["XDG_CACHE_HOME", "cache"],
  ] as const) {
    process.env[name] = join(root, folder);
    await mkdir(join(root, folder), { recursive: true });
  }
  const workspace = join(root, "Agents", AGENT);
  await mkdir(workspace, { recursive: true });
  const endpoint: CustomProviderConfig = {
    id: ENDPOINT,
    name: "Spark",
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    apiKey: null,
    headers: [],
    models: [{ id: MODEL, name: "Agent model" }],
  };
  const metricool = httpServer("mcp-ottimo", "metricool", ottimoPort);
  const wordingServer = httpServer("mcp-wording", "Wording", wordingPort);
  let given: McpServerConfig[] = [wordingServer];

  const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
  report.openCodeVersion = cli.version;
  cliPath = cli.executable;
  await run(cli.executable, ["service", "set", "port", String(await freePort())], { env: process.env });
  const startClient = () => {
    const client = requireProviderDriver("opencode").createClient(cli, 120_000, {
      apiKey: () => null,
      customProviders: () => [endpoint],
      mcpServers: () => given,
      providerStateDirectory: join(root, "provider-state"),
    });
    clients.push(client);
    client.start();
    return client;
  };

  const first = startClient();
  const onlyOwn = await callTool(first, workspace, "Wording", "only Wording given");
  assert.ok(onlyOwn?.includes("account:wording"), `The agent's own server must answer: ${onlyOwn}`);
  assert.equal(first.holdsRetiredMcpServers?.(), false, "Nothing is retired before a change.");

  given = [metricool, wordingServer];
  assert.equal(first.holdsRetiredMcpServers?.(), false, "Added access must not restart OpenCode.");
  const widened = await callTool(first, workspace, "metricool", "access widened to metricool");
  assert.ok(widened?.includes("account:ottimo"), `The added server must answer: ${widened}`);

  given = [wordingServer];
  assert.equal(first.holdsRetiredMcpServers?.(), true, "Narrowed access must ask for a restart.");
  const kept = await callTool(first, workspace, "metricool", "access narrowed, same process");
  assert.ok(kept?.includes("account:ottimo"), `Without a restart OpenCode keeps the server: ${kept}`);

  await stopClients(clients.splice(0));
  const restarted = startClient();
  const gone = await callTool(restarted, workspace, "metricool", "access narrowed, after restart");
  assert.match(gone ?? "", /Unknown tool/, `After a restart the removed server must be gone: ${gone}`);
  const own = await callTool(restarted, workspace, "Wording", "own server after restart");
  assert.ok(own?.includes("account:wording"), `The agent's own server must still answer: ${own}`);
  assert.equal(restarted.holdsRetiredMcpServers?.(), false, "A new process holds no retired server.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  if (cliPath) await run(cliPath, ["service", "stop"], { env: process.env }).catch(() => undefined);
  model.close();
  ottimo.close();
  wording.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
